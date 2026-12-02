// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiException, asSimulator, createRealApi } from '../../lib/client/api';
import { getIdentity, saveIdentity } from '../../lib/client/identity';
import { createMockApi } from '../../lib/client/api';
import { MockBackend } from '../../lib/client/mock/backend';

type Call = { url: string; init: RequestInit };

/** Một DealView tối thiểu đúng hợp đồng, đủ để qua zod. */
const view = (extra: Record<string, unknown> = {}) => ({
  dealId: 'd1', state: 'DRAFT', termsVersion: 1, preset: null, product: 'iPhone 15 Pro 256GB', price: 15_000_000, deposit: null, deadline: null,
  terms: [], confirmed: { buyer: false, seller: false }, warnings: [], canXemKy: [], missingInfo: [], refusedEscrow: false,
  balances: { buyer: 50_000_000, escrow: 0, seller: 0 },
  deadlines: { ship: null, delivery: null, inspection: null, dispute: null, offer: null, return: null, returnReceive: null },
  shippedIds: null, goodsWith: null, discountOffer: null, gate: null, shipments: [], events: [], clockNow: 1, ...extra,
});
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

let calls: Call[];
beforeEach(() => { calls = []; sessionStorage.clear(); localStorage.clear(); });
afterEach(() => vi.unstubAllGlobals());

function stub(reply: (c: Call) => Response) {
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => { const c = { url, init }; calls.push(c); return reply(c); });
}
const header = (c: Call, name: string) => (c.init.headers as Record<string, string> | undefined)?.[name];

describe('giao diện nói chuyện với máy chủ thật theo hợp đồng link riêng', () => {
  it('tạo giao dịch: gửi vai, đọc hai link ở phản hồi tạo, lưu mã của mình và mã mời', async () => {
    stub(() => json({ ...view({ viewerRole: 'seller', parties: { buyer: false, seller: true } }),
      accessLinks: { self: '/d/d1#t=ma-cua-toi-12345678', invite: '/d/d1#t=ma-moi-nguoi-kia-12345' } }, 201));
    const made = await createRealApi().createDealAs({ chat: 'x' }, 'seller');
    expect(JSON.parse(String(calls[0].init.body))).toMatchObject({ chat: 'x', role: 'seller' });
    expect(made?.token).toBe('ma-cua-toi-12345678');
    expect(made?.inviteToken).toBe('ma-moi-nguoi-kia-12345');
    expect(getIdentity('d1')).toMatchObject({ token: 'ma-cua-toi-12345678', role: 'seller', invite: 'ma-moi-nguoi-kia-12345' });
  });

  it('mọi lời gọi giao dịch mang Authorization: Bearer và không gửi trường role', async () => {
    saveIdentity('d1', { token: 'ma-cua-toi-12345678' });
    stub(() => json(view({ viewerRole: 'buyer' })));
    const api = createRealApi();
    await api.getDeal('d1');
    await api.confirm('d1', { role: 'buyer', termsVersion: 1 });
    await api.fund('d1', { role: 'buyer' });
    for (const c of calls) expect(header(c, 'authorization')).toBe('Bearer ma-cua-toi-12345678');
    expect(calls[0].init.method).toBe('GET');
    for (const c of calls.slice(1)) expect(JSON.parse(String(c.init.body))).not.toHaveProperty('role');
    expect(JSON.parse(String(calls[1].init.body))).toEqual({ termsVersion: 1 });
  });

  it('tải ảnh: multipart không có trường role, vẫn mang Bearer', async () => {
    saveIdentity('d1', { token: 'ma-cua-toi-12345678' });
    stub(() => json(view()));
    const f = new File([new Uint8Array(5)], 'a.jpg', { type: 'image/jpeg' });
    await createRealApi().shipUpload('d1', { image: f });
    const form = calls[0].init.body as FormData;
    expect(form.has('role')).toBe(false);
    expect(form.get('image')).toBeInstanceOf(File);
    expect(header(calls[0], 'authorization')).toBe('Bearer ma-cua-toi-12345678');
    expect(header(calls[0], 'content-type')).toBeUndefined();
  });

  it('chụp lại ảnh: multipart có tệp và mục cần chụp lại, có Bearer, không có role', async () => {
    saveIdentity('d1', { token: 'ma-cua-toi-12345678' });
    stub(() => json(view({ viewerRole: 'buyer' })));
    const f = new File([new Uint8Array(5)], 'imei.jpg', { type: 'image/jpeg' });
    await createRealApi().evidenceRetake('d1', { key: 'imei_4_so_cuoi', image: f });
    expect(calls[0].url).toBe('/api/deals/d1/evidence/retake');
    const form = calls[0].init.body as FormData;
    expect(form.get('key')).toBe('imei_4_so_cuoi');
    expect(form.get('image')).toBeInstanceOf(File);
    expect(form.has('role')).toBe(false);
    expect(header(calls[0], 'authorization')).toBe('Bearer ma-cua-toi-12345678');
  });

  it('mở trang gọi join; đổi link mời lưu mã mới và nhận 409 khi bên kia đã vào', async () => {
    saveIdentity('d1', { token: 'ma-cua-toi-12345678', invite: 'ma-cu-12345678' });
    stub(c => c.url.endsWith('/join') ? json(view({ viewerRole: 'buyer', parties: { buyer: true, seller: false } }))
      : json({ invite: '/d/d1#t=ma-moi-87654321' }));
    const api = createRealApi();
    expect((await api.join('d1')).parties).toEqual({ buyer: true, seller: false });
    expect(calls[0].url).toBe('/api/deals/d1/join');
    expect((await api.rotateInvite('d1')).inviteToken).toBe('ma-moi-87654321');
    expect(getIdentity('d1')?.invite).toBe('ma-moi-87654321');
    stub(() => json({ error: 'InviteAlreadyUsed', message: 'Người kia đã vào.' }, 409));
    await expect(api.rotateInvite('d1')).rejects.toMatchObject({ status: 409, code: 'InviteAlreadyUsed' });
  });

  it('bên mua đọc view không có mã chụp ảnh vẫn qua kiểm tra hợp đồng', async () => {
    saveIdentity('d1', { token: 'ma-cua-toi-12345678' });
    stub(() => json(view({ viewerRole: 'buyer' })));
    const v = await createRealApi().getDeal('d1');
    expect(v.secretCode).toBeUndefined();
  });

  it('bảng mô phỏng: mã nhân viên chỉ đi trong header, đọc hồ sơ nhân viên, tua giờ và đặt lại theo phiên đích', async () => {
    stub(c => c.url.includes('?role=arbiter') ? json(view({ sessionId: 'sess-1' })) : json(view()));
    const api = createRealApi();
    await asSimulator(async () => {
      await api.getDeal('d1');
      await api.carrierWebhook({ waybill: 'VD-1', status: 'picked' });
      await api.decide('d1', { role: 'arbiter', reason: 'ok', outcome: 'refund' });
      await api.advance(24);
      await api.reset();
    }, 'khoa-nhan-vien');
    expect(calls[0].url).toBe('/api/deals/d1?role=arbiter');
    for (const c of calls) expect(header(c, 'x-staff-key')).toBe('khoa-nhan-vien');
    expect(JSON.parse(String(calls[3].init.body))).toEqual({ sessionId: 'sess-1', hours: 24 });
    expect(JSON.parse(String(calls[4].init.body))).toEqual({ sessionId: 'sess-1', reset: true });
    expect(JSON.parse(String(calls[2].init.body))).not.toHaveProperty('role');
  });

  it('tua giờ nhắm đúng phiên của giao dịch đang xem, không phải giao dịch đọc gần nhất', async () => {
    stub(c => c.url.includes('/d1?role=arbiter') ? json(view({ sessionId: 'sess-1' }))
      : c.url.includes('?role=arbiter') ? json(view({ dealId: 'd2', sessionId: 'sess-2' })) : json(view()));
    const api = createRealApi();
    await asSimulator(async () => { await api.getDeal('d1'); await api.getDeal('d2'); await api.advance(24, ['sess-1']); }, undefined, true);
    expect(JSON.parse(String(calls[2].init.body))).toEqual({ sessionId: 'sess-1', hours: 24 });
    expect(calls).toHaveLength(3);
  });

  it('tài khoản: xem mình là ai, đăng nhập, đăng xuất, danh sách giao dịch của tôi và hàng đợi vận hành', async () => {
    const account = { id: 'a1', email: 'mua@dealmate.demo', name: 'Người mua mẫu', role: 'user' };
    stub(c => c.url === '/api/auth/me' ? json({ account }) : c.url === '/api/my/deals' ? json({ deals: [{ dealId: 'd1', role: 'buyer', state: 'DRAFT', product: 'x', price: 1 }] })
      : c.url === '/api/staff/deals' ? json({ role: 'staff', deals: [] }) : json({ account }));
    const api = createRealApi();
    expect(api.accounts).toBe(true);
    expect(await api.me()).toEqual(account);
    expect(await api.login({ email: 'mua@dealmate.demo', password: 'dealmate2026' })).toEqual(account);
    expect(JSON.parse(String(calls[1].init.body))).toEqual({ email: 'mua@dealmate.demo', password: 'dealmate2026' });
    expect((await api.myDeals())[0].dealId).toBe('d1');
    expect((await api.staffQueue()).role).toBe('staff');
    await api.logout();
    expect(calls.at(-1)!.url).toBe('/api/auth/logout');
    stub(() => json({ error: 'BadLogin', message: 'Email hoặc mật khẩu chưa đúng.' }, 401));
    await expect(createRealApi().login({ email: 'a@b.c', password: 'x' })).rejects.toMatchObject({ status: 401, code: 'BadLogin' });
  });

  it('nhân viên đăng nhập bằng tài khoản thì bảng mô phỏng không cần mã vận hành', async () => {
    stub(c => c.url.includes('?role=arbiter') ? json(view({ sessionId: 'sess-1' })) : json(view()));
    const api = createRealApi();
    await asSimulator(async () => { await api.getDeal('d1'); await api.advance(24); }, undefined, true);
    expect(calls[0].url).toBe('/api/deals/d1?role=arbiter');
    for (const c of calls) expect(header(c, 'x-staff-key')).toBeUndefined();
    expect(JSON.parse(String(calls[1].init.body))).toEqual({ sessionId: 'sess-1', hours: 24 });
  });

  it('không có mã nhân viên thì bảng mô phỏng báo rõ, không gọi máy chủ', async () => {
    stub(() => json(view()));
    await expect(createRealApi().carrierWebhook({ waybill: 'VD-1', status: 'picked' })).rejects.toBeInstanceOf(ApiException);
    expect(calls).toHaveLength(0);
  });
});

describe('mock và máy chủ thật dùng chung một hình dạng', () => {
  it('mock cũng không đưa mã mời vào view và có join, rotateInvite', async () => {
    const api = createMockApi(new MockBackend(false));
    const made = await api.createDealAs({ chat: '', preset: 'p1' }, 'buyer');
    expect(made?.inviteToken.length).toBeGreaterThan(16);
    expect(JSON.stringify(made?.view)).not.toContain(made!.inviteToken);
  });
});
