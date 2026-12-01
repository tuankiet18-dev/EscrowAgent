// Giao diện (lib/client/api.ts) nói chuyện thật với route của máy chủ trên PGlite, qua một lớp fetch giả.
// Kiểm hợp đồng ở hai đầu cùng lúc: hai danh tính riêng, Bearer, bỏ role, join, đổi link, mã vận hành. Chạy trọn P1 tới RELEASED.
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { asSimulator, createRealApi } from '../../lib/client/api';
import { saveIdentity } from '../../lib/client/identity';
import * as database from '../../lib/db';

const origin = 'https://example.test';
const db = new PGlite();
const routes = import.meta.glob('../../app/api/**/route.ts');

class Mem implements Storage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); }
  getItem(k: string) { return this.m.get(k) ?? null; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  removeItem(k: string) { this.m.delete(k); }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
}

async function serve(url: string, init: RequestInit): Promise<Response> {
  const path = new URL(url, origin).pathname;
  const params: Record<string, string> = {};
  const key = Object.keys(routes).find(file => {
    const pattern = file.replace('../../app', '').replace('/route.ts', '');
    const names: string[] = [];
    const rx = new RegExp('^' + pattern.replace(/\[(\w+)\]/g, (_m, n: string) => { names.push(n); return '([^/]+)'; }) + '$');
    const hit = rx.exec(path);
    if (hit) names.forEach((n, i) => { params[n] = decodeURIComponent(hit[i + 1]); });
    return !!hit;
  });
  if (!key) return Response.json({ error: 'NotFound', message: 'no route ' + path }, { status: 404 });
  const mod = await routes[key]() as Record<string, (r: Request, c: { params: Promise<Record<string, string>> }) => Promise<Response>>;
  return mod[(init.method ?? 'GET').toUpperCase()](new Request(origin + url, init), { params: Promise.resolve(params) });
}

beforeAll(async () => {
  vi.stubGlobal('sessionStorage', new Mem());
  vi.stubGlobal('localStorage', new Mem());
  vi.stubGlobal('fetch', (url: string, init: RequestInit) => serve(url, init ?? {}));
  vi.stubEnv('STAFF_KEY', 'khoa-nhan-vien-thu');
  vi.stubEnv('IP_SALT', 'fixture-only');
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  vi.spyOn(database, 'openDb').mockReturnValue(db);
});
afterAll(async () => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); await db.close(); });

/** Chuyển trình duyệt sang người khác: mỗi tab (sessionStorage) giữ mã của riêng nó. */
const actAs = (id: string, token: string) => { sessionStorage.clear(); saveIdentity(id, { token }); };

describe('giao diện thật với máy chủ thật: hai người, P1 tới RELEASED', () => {
  it('người mua tạo, người bán vào bằng link mời, hai bên đồng ý, đặt tiền, gửi hàng, vận chuyển, kiểm hàng, nhận tiền', async () => {
    const api = createRealApi();
    const made = await api.createDealAs({ chat: '', preset: 'p1' }, 'buyer');
    expect(made).not.toBeNull();
    const { view, token: buyer, inviteToken: seller } = made!;
    const id = view.dealId;
    expect(view.viewerRole).toBe('buyer');
    expect(view.secretCode).toBeUndefined(); // bên mua không thấy mã chụp ảnh

    // Người bán mở link: join ghi lần đầu mở, cờ đã vào của hai bên đúng
    actAs(id, seller);
    const joined = await api.join(id);
    expect(joined.viewerRole).toBe('seller');
    expect(joined.secretCode).toMatch(/^\d{4}$/);
    expect(joined.parties).toEqual({ buyer: true, seller: true });
    await expect(api.rotateInvite(id)).rejects.toMatchObject({ status: 403 }); // chỉ người tạo đổi được link
    let v = await api.confirm(id, { role: 'seller', termsVersion: joined.termsVersion });
    expect(v.confirmed).toEqual({ buyer: false, seller: true });

    actAs(id, buyer);
    expect((await api.join(id)).viewerRole).toBe('buyer');
    await expect(api.rotateInvite(id)).rejects.toMatchObject({ status: 409, code: 'InviteAlreadyUsed' });
    v = await api.confirm(id, { role: 'buyer', termsVersion: joined.termsVersion });
    expect(v.state).toBe('AWAITING_FUNDS');
    v = await api.fund(id, { role: 'buyer' });
    expect(v.state).toBe('LOCKED');
    expect(v.balances).toMatchObject({ escrow: 15_000_000 });

    // Người mua không gửi hàng được dù gửi role=seller: vai lấy từ mã
    await expect(api.ship(id, { role: 'seller', usePreset: true })).rejects.toMatchObject({ status: 403 });
    actAs(id, seller);
    v = await api.ship(id, { role: 'seller', usePreset: true });
    expect(v.state).toBe('SHIPPED');
    const waybill = v.shipments[0].waybill;

    // Bảng mô phỏng thay đơn vị vận chuyển bằng mã nhân viên; không có mã thì bị từ chối
    await expect(asSimulator(() => api.carrierWebhook({ waybill, status: 'picked' }), 'sai-khoa')).rejects.toMatchObject({ status: 403 });
    for (const status of ['picked', 'delivering', 'delivered'] as const) {
      v = await asSimulator(() => api.carrierWebhook({ waybill, status }), 'khoa-nhan-vien-thu');
    }
    expect(v.state).toBe('INSPECTION');

    actAs(id, buyer);
    v = await api.evidence(id, { role: 'buyer', usePreset: true });
    for (const key of v.needsBuyer ?? []) v = await api.answer(id, { role: 'buyer', key, verdict: 'pass' });
    v = await api.inspect(id, { role: 'buyer', buyerAccepts: false });
    expect(v.state).toBe('RELEASED');
    expect(v.balances).toMatchObject({ buyer: 35_000_000, escrow: 0, seller: 15_000_000 });

    // Người xem hồ sơ nhân viên đọc được phiên đích để tua giờ; người mua và người bán thì không
    const staff = await asSimulator(() => api.getDeal(id), 'khoa-nhan-vien-thu');
    expect(staff.sessionId).toBeTruthy();
  });

  it('chạy tự động không cần mã nhân viên: cổng công khai đưa vận đơn tới giao xong, người mua thấy kiểm hàng', async () => {
    const api = createRealApi();
    const made = await api.createDealAs({ chat: '', preset: 'p1' }, 'buyer');
    const id = made!.view.dealId;
    actAs(id, made!.inviteToken); await api.join(id);
    actAs(id, made!.token!); // người tạo
    await api.confirm(id, { role: 'buyer', termsVersion: made!.view.termsVersion });
    actAs(id, made!.inviteToken);
    await api.confirm(id, { role: 'seller', termsVersion: made!.view.termsVersion });
    actAs(id, made!.token!);
    await api.fund(id, { role: 'buyer' });
    actAs(id, made!.inviteToken);
    const shipped = await api.ship(id, { role: 'seller', usePreset: true });
    const waybill = shipped.shipments[0].waybill;
    for (const status of ['picked', 'delivering', 'delivered'] as const) await api.carrierPing({ waybill, status });
    actAs(id, made!.token!);
    expect((await api.getDeal(id)).state).toBe('INSPECTION');
  });

  it('người tạo là người bán: link mời cho người mua, ví người mua vẫn 50 triệu', async () => {
    const api = createRealApi();
    const made = await api.createDealAs({ chat: '', preset: 'p1' }, 'seller');
    const id = made!.view.dealId;
    expect(made!.view.viewerRole).toBe('seller');
    expect(made!.view.secretCode).toMatch(/^\d{4}$/);
    const rotated = await api.rotateInvite(id);
    expect(rotated.inviteToken).not.toBe(made!.inviteToken);
    actAs(id, made!.inviteToken);
    await expect(api.join(id)).rejects.toMatchObject({ status: 404 }); // link cũ đã mất hiệu lực
    actAs(id, rotated.inviteToken);
    const buyerView = await api.join(id);
    expect(buyerView.viewerRole).toBe('buyer');
    expect(buyerView.balances).toEqual({ buyer: 50_000_000, escrow: 0, seller: 0 });
  });
});
