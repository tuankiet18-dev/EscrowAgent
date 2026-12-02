// Tài khoản: đăng ký, đăng nhập, phiên, gắn vai trong giao dịch với tài khoản, mở lại ở thiết bị khác, nhân viên bằng tài khoản.
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { POST as register } from '../../app/api/auth/register/route';
import { POST as login } from '../../app/api/auth/login/route';
import { POST as logout } from '../../app/api/auth/logout/route';
import { GET as me } from '../../app/api/auth/me/route';
import { GET as myDeals } from '../../app/api/my/deals/route';
import { GET as notifications } from '../../app/api/my/notifications/route';
import { GET as getDeal } from '../../app/api/deals/[id]/route';
import { POST as join } from '../../app/api/deals/[id]/join/route';
import { POST as create } from '../../app/api/deals/route';
import { POST as advance } from '../../app/api/session/advance/route';
import { GET as queue } from '../../app/api/staff/deals/route';
import { POST as setMode } from '../../app/api/carrier/mode/route';
import { createAccount } from '../../lib/auth';
import * as database from '../../lib/db';
import { tokenFrom } from './party-client';

const db = new PGlite();
const origin = 'https://example.test';
beforeAll(async () => {
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  vi.spyOn(database, 'openDb').mockReturnValue(db);
});
afterAll(async () => { vi.restoreAllMocks(); await db.close(); });

const json = (body: unknown, headers: Record<string, string> = {}) => new Request(origin, {
  method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
const cookieOf = (res: Response) => res.headers.get('set-cookie')!.split(';')[0];
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const withCookie = (cookie: string) => ({ headers: { cookie } });

async function signUp(email: string, name = 'Người dùng') {
  const res = await register(json({ email, name, password: 'matkhau-dai-1' }));
  expect(res.status).toBe(201);
  return cookieOf(res);
}

describe('tài khoản', () => {
  it('đăng ký, xem mình là ai, đăng xuất thì hết phiên', async () => {
    const cookie = await signUp('Lan@Example.com', 'Lan');
    const who = await (await me(new Request(origin, withCookie(cookie)))).json();
    expect(who.account).toMatchObject({ email: 'lan@example.com', name: 'Lan', role: 'user' });
    expect(JSON.stringify(who)).not.toMatch(/pw_|hash|salt/);
    expect((await logout(new Request(origin, { method: 'POST', ...withCookie(cookie) }))).status).toBe(200);
    expect((await (await me(new Request(origin, withCookie(cookie)))).json()).account).toBeNull();
  });

  it('email trùng bị từ chối, mật khẩu ngắn bị từ chối, sai mật khẩu và sai email cùng một lỗi', async () => {
    await signUp('trung@example.com');
    expect((await register(json({ email: 'TRUNG@example.com', name: 'x', password: 'matkhau-dai-1' }))).status).toBe(409);
    expect((await register(json({ email: 'ngan@example.com', name: 'x', password: '123' }))).status).toBe(400);
    const wrong = await login(json({ email: 'trung@example.com', password: 'sai-mat-khau' }));
    const unknown = await login(json({ email: 'khongco@example.com', password: 'sai-mat-khau' }));
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(await wrong.json()).toEqual(await unknown.json());
    const ok = await login(json({ email: 'trung@example.com', password: 'matkhau-dai-1' }));
    expect(ok.status).toBe(200);
    expect(ok.headers.get('set-cookie')).toMatch(/acct=.*HttpOnly/);
  });

  it('người tạo giao dịch khi đã đăng nhập: mở lại từ thiết bị khác chỉ bằng đăng nhập, không cần link', async () => {
    const buyer = await signUp('mua@example.com', 'Mua');
    const created = await create(json({ preset: 'p1', chat: '', role: 'buyer' }, { cookie: buyer }));
    expect(created.status).toBe(201);
    const draft = await created.json();
    const id = draft.dealId as string;
    const relogin = cookieOf(await login(json({ email: 'mua@example.com', password: 'matkhau-dai-1' })));
    const view = await getDeal(new Request(`${origin}/api/deals/${id}`, withCookie(relogin)), ctx(id));
    expect(view.status).toBe(200);
    expect((await view.json()).viewerRole).toBe('buyer');
    const list = await (await myDeals(new Request(origin, withCookie(relogin)))).json();
    expect(list.deals).toMatchObject([{ dealId: id, role: 'buyer', state: 'DRAFT', held: 0 }]);
    expect((await getDeal(new Request(`${origin}/api/deals/${id}`), ctx(id))).status).toBe(404);
    const other = await signUp('la@example.com');
    expect((await getDeal(new Request(`${origin}/api/deals/${id}`, withCookie(other)), ctx(id))).status).toBe(404);
    expect((await (await myDeals(new Request(origin, withCookie(other)))).json()).deals).toEqual([]);
  });

  it('người mở link mời khi đã đăng nhập thì vai của họ gắn với tài khoản; người thứ ba không cướp được', async () => {
    const buyer = await signUp('mua2@example.com');
    const draft = await (await create(json({ preset: 'p1', chat: '', role: 'buyer' }, { cookie: buyer }))).json();
    const id = draft.dealId as string;
    const invite = tokenFrom(draft.accessLinks.invite);
    const seller = await signUp('ban2@example.com');
    const joined = await join(json({}, { authorization: 'Bearer ' + invite, cookie: seller }), ctx(id));
    expect(joined.status).toBe(200);
    const again = await getDeal(new Request(`${origin}/api/deals/${id}`, withCookie(seller)), ctx(id));
    expect((await again.json()).viewerRole).toBe('seller');
    const list = await (await myDeals(new Request(origin, withCookie(seller)))).json();
    expect(list.deals[0]).toMatchObject({ dealId: id, role: 'seller' });
    const third = await signUp('ba2@example.com');
    await join(json({}, { authorization: 'Bearer ' + invite, cookie: third }), ctx(id));
    expect((await (await myDeals(new Request(origin, withCookie(third)))).json()).deals).toEqual([]);
  });

  it('chưa đăng nhập thì danh sách giao dịch của tôi bị từ chối', async () => {
    expect((await myDeals(new Request(origin))).status).toBe(401);
  });
});

describe('một tài khoản giữ cả hai vai', () => {
  it('danh sách giao dịch và thông báo chỉ hiện giao dịch đó một lần', async () => {
    const both = await signUp('caihai@example.com');
    const draft = await (await create(json({ preset: 'p1', chat: '', role: 'buyer' }, { cookie: both }))).json();
    const id = draft.dealId as string;
    const joined = await join(json({}, { authorization: 'Bearer ' + tokenFrom(draft.accessLinks.invite), cookie: both }), ctx(id));
    expect(joined.status).toBe(200);
    const list = (await (await myDeals(new Request(origin, withCookie(both)))).json()).deals;
    expect(list.filter((d: { dealId: string }) => d.dealId === id)).toHaveLength(1);
    const notes = (await (await notifications(new Request(origin, withCookie(both)))).json()).notifications;
    expect(notes.filter((n: { dealId: string }) => n.dealId === id)).toHaveLength(1);
  });
});

describe('nhân viên bằng tài khoản', () => {
  it('tài khoản nhân viên dùng được quyền vận hành; người dùng thường và người lạ thì không', async () => {
    vi.stubEnv('STAFF_KEY', 'khoa-van-hanh-thu');
    await createAccount(db, { email: 'nv@dealmate.test', name: 'Nhân viên', password: 'nhanvien-matkhau-1', role: 'staff' });
    const staff = cookieOf(await login(json({ email: 'nv@dealmate.test', password: 'nhanvien-matkhau-1' })));
    const user = await signUp('thuong@example.com');
    const created = await create(json({ preset: 'p1', chat: '', role: 'buyer' }));
    const sid = created.headers.get('set-cookie')!.split(';')[0].split('=')[1];
    const body = { hours: 1, sessionId: sid };
    expect((await advance(json(body, { cookie: staff }))).status).toBe(200);
    expect((await advance(json(body, { cookie: user }))).status).toBe(403);
    expect((await advance(json(body))).status).toBe(403);
    expect((await advance(json(body, { 'x-staff-key': 'khoa-van-hanh-thu' }))).status).toBe(200);
    expect((await advance(json(body, { 'x-staff-key': 'sai' }))).status).toBe(403);
    vi.unstubAllEnvs();
  });
});

describe('hàng đợi vận hành', () => {
  it('nhân viên và đơn vị vận chuyển xem được vận đơn đang chạy; người dùng thường và người lạ thì không', async () => {
    await createAccount(db, { email: 'nv2@dealmate.test', name: 'NV', password: 'nhanvien-matkhau-1', role: 'staff' });
    await createAccount(db, { email: 'vc@dealmate.test', name: 'VC', password: 'vanchuyen-matkhau-1', role: 'carrier' });
    const staff = cookieOf(await login(json({ email: 'nv2@dealmate.test', password: 'nhanvien-matkhau-1' })));
    const carrier = cookieOf(await login(json({ email: 'vc@dealmate.test', password: 'vanchuyen-matkhau-1' })));
    const user = await signUp('thuong2@example.com');
    const get = (cookie?: string) => queue(new Request(origin, cookie ? withCookie(cookie) : undefined));
    expect((await get()).status).toBe(401);
    expect((await get(user)).status).toBe(403);
    const s = await (await get(staff)).json();
    const c = await (await get(carrier)).json();
    expect(s.role).toBe('staff');
    expect(c.role).toBe('carrier');
    expect(c.deals.every((d: { waybill: string | null }) => d.waybill)).toBe(true); // vận chuyển chỉ thấy vận đơn
    // chế độ bấm tay: nhân viên và vận chuyển bật được; người dùng thường và người lạ thì không
    vi.stubEnv('STAFF_KEY', 'khoa-van-hanh-thu');
    expect((await setMode(json({ manual: true }, { cookie: carrier }))).status).toBe(200);
    expect((await (await get(staff)).json()).manualMode).toBe(true);
    expect((await setMode(json({ manual: false }, { cookie: staff }))).status).toBe(200);
    expect((await setMode(json({ manual: true }, { cookie: user }))).status).toBe(403);
    expect((await setMode(json({ manual: true }))).status).toBe(403);
    expect((await (await get(carrier)).json()).manualMode).toBe(false);
    vi.unstubAllEnvs();
  });
});

describe('bắt buộc đăng nhập (REQUIRE_LOGIN=1)', () => {
  it('không đăng nhập thì không tạo được giao dịch; đăng nhập thì tạo và vai gắn với tài khoản', async () => {
    vi.stubEnv('REQUIRE_LOGIN', '1');
    expect((await create(json({ preset: 'p1', chat: '', role: 'buyer' }))).status).toBe(401);
    const buyer = await signUp('bb1@example.com');
    const made = await create(json({ preset: 'p1', chat: '', role: 'buyer' }, { cookie: buyer }));
    expect(made.status).toBe(201);
    const draft = await made.json();
    const id = draft.dealId as string;
    const self = tokenFrom(draft.accessLinks.self);
    const invite = tokenFrom(draft.accessLinks.invite);
    // có link mà chưa đăng nhập: bị chặn, báo rõ cần đăng nhập
    const anon = await join(json({}, { authorization: 'Bearer ' + invite }), ctx(id));
    expect(anon.status).toBe(401);
    expect((await anon.json()).error).toBe('NotSignedIn');
    // người bán đăng nhập rồi mở link mời: được vào, vai gắn với tài khoản
    const seller = await signUp('bs1@example.com');
    expect((await join(json({}, { authorization: 'Bearer ' + invite, cookie: seller }), ctx(id))).status).toBe(200);
    // người thứ ba đăng nhập cầm link của người mua hoặc người bán: không vào được
    const third = await signUp('bt1@example.com');
    expect((await join(json({}, { authorization: 'Bearer ' + invite, cookie: third }), ctx(id))).status).toBe(404);
    expect((await join(json({}, { authorization: 'Bearer ' + self, cookie: third }), ctx(id))).status).toBe(404);
    // chính chủ đọc giao dịch bằng link kèm đăng nhập vẫn được
    const read = await getDeal(new Request(`${origin}/api/deals/${id}`, { headers: { authorization: 'Bearer ' + self, cookie: buyer } }), ctx(id));
    expect((await read.json()).viewerRole).toBe('buyer');
    // hai tài khoản dùng chung một máy: trình duyệt còn link của người bán, người mua đăng nhập vẫn vào được bằng vai của mình
    const shared = await getDeal(new Request(`${origin}/api/deals/${id}`, { headers: { authorization: 'Bearer ' + invite, cookie: buyer } }), ctx(id));
    expect(shared.status).toBe(200);
    expect((await shared.json()).viewerRole).toBe('buyer');
    vi.unstubAllEnvs();
  });

  it('tài khoản nhân viên không tạo giao dịch như người mua bán', async () => {
    vi.stubEnv('REQUIRE_LOGIN', '1');
    await createAccount(db, { email: 'nv3@dealmate.test', name: 'NV', password: 'nhanvien-matkhau-1', role: 'staff' });
    const staff = cookieOf(await login(json({ email: 'nv3@dealmate.test', password: 'nhanvien-matkhau-1' })));
    expect((await create(json({ preset: 'p1', chat: '', role: 'buyer' }, { cookie: staff }))).status).toBe(401);
    vi.unstubAllEnvs();
  });
});
