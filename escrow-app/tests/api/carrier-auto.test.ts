// Đơn vị vận chuyển mô phỏng phía máy chủ (CARRIER_AUTO_MS): lười, theo đồng hồ giao dịch, chỉ tạo mốc đường đẹp.
import { accessSchema, partyRequest, staffFixture, wireView } from './party-client';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { POST as webhook } from '../../app/api/carrier/webhook/route';
import { POST as confirm } from '../../app/api/deals/[id]/confirm/route';
import { POST as fund } from '../../app/api/deals/[id]/fund/route';
import { GET as get } from '../../app/api/deals/[id]/route';
import { POST as ship } from '../../app/api/deals/[id]/ship/route';
import { POST as create } from '../../app/api/deals/route';
import * as database from '../../lib/db';

const db = new PGlite();
beforeAll(async () => {
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  await db.exec(accessSchema);
  vi.stubEnv('STAFF_KEY', staffFixture);
  vi.spyOn(database, 'openDb').mockReturnValue(db);
});
afterEach(() => vi.unstubAllEnvs());
afterAll(async () => { vi.restoreAllMocks(); await db.close(); });

const post = (body: unknown, cookie = '') => new Request('https://example.test/api', {
  method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(body) });
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Tạo giao dịch p1, hai bên đồng ý, giữ tiền, người bán gửi hàng. Trả về cách đọc lại và vận đơn. */
async function shipped() {
  vi.stubEnv('STAFF_KEY', staffFixture);
  const created = await create(post({ preset: 'p1', chat: '' }));
  const cookie = created.headers.get('set-cookie')!.split(';')[0];
  const draft = await created.json();
  const { dealId } = wireView.parse(draft);
  const ctx = { params: Promise.resolve({ id: dealId }) };
  for (const role of ['buyer', 'seller']) await confirm(partyRequest(draft, { role, termsVersion: 1 }), ctx);
  await fund(partyRequest(draft, { role: 'buyer' }), ctx);
  const sent = wireView.parse(await (await ship(partyRequest(draft, { role: 'seller', usePreset: true }), ctx)).json());
  const read = async () => wireView.parse(await (await get(partyRequest(draft), ctx)).json());
  return { read, cookie, waybill: sent.shipments[0].waybill };
}

it('tắt mặc định: không có CARRIER_AUTO_MS thì hàng đứng yên chờ webhook', async () => {
  const { read } = await shipped();
  await sleep(30);
  expect((await read()).state).toBe('SHIPPED');
});

it('bật: đọc giao dịch sau khi tới hạn thì đủ bốn mốc, vào kiểm hàng', async () => {
  vi.stubEnv('CARRIER_AUTO_MS', '5');
  const { read } = await shipped();
  await sleep(150);
  const v = await read();
  expect(v.state).toBe('INSPECTION');
  const hist = v.shipments[0].history;
  expect(hist.map(h => h.status)).toEqual(['created', 'picked', 'delivering', 'delivered']);
  expect(hist.every(h => h.source === 'simulated')).toBe(true);
  expect(hist.map(h => h.at)).toEqual([...hist.map(h => h.at)].sort((a, b) => a - b));
  expect(v.balances.escrow).toBeGreaterThan(0); // tiền vẫn giữ hộ, chưa tự nhả
});

it('chưa tới hạn thì chưa nhích: khoảng cách một giờ thì vẫn chờ lấy hàng', async () => {
  vi.stubEnv('CARRIER_AUTO_MS', String(3_600_000));
  const { read } = await shipped();
  await sleep(30);
  expect((await read()).state).toBe('SHIPPED');
});

it('đã có mốc bằng tay qua webhook thì auto dừng, người vận hành toàn quyền', async () => {
  vi.stubEnv('CARRIER_AUTO_MS', '400');
  const { read, cookie, waybill } = await shipped();
  expect((await webhook(post({ waybill, status: 'picked' }, cookie))).status).toBe(200);
  await sleep(1200);
  expect((await read()).state).toBe('IN_TRANSIT');
});

it('chế độ bấm tay (app_flags): bật thì không tự gửi mốc, tắt thì chạy lại', async () => {
  vi.stubEnv('CARRIER_AUTO_MS', '5');
  await db.query("INSERT INTO app_flags(key,value) VALUES ('carrier_manual','1') ON CONFLICT (key) DO UPDATE SET value='1'");
  const held = await shipped();
  await sleep(150);
  expect((await held.read()).state).toBe('SHIPPED');
  await db.query("UPDATE app_flags SET value='0' WHERE key='carrier_manual'");
  await sleep(150);
  expect((await held.read()).state).toBe('INSPECTION');
});
