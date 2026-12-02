import assert from 'node:assert/strict';
import { z } from 'zod';
import { DealResponseSchema, type DealStateName, type PresetId } from '../lib/api-types';

const wireView = DealResponseSchema.extend({secretCode:z.string().optional(), viewerRole:z.enum(['buyer','seller'])});
function linkedToken(link: string, origin: string) {
  const token = new URLSearchParams(new URL(link, origin).hash.slice(1)).get('t');
  assert.ok(token, 'Expected a party link');
  return token;
}

async function main() {
  const origin = new URL(process.argv.slice(2).find(arg => arg !== '--seed-playable') || 'http://localhost:3000').origin;
  const seed = process.argv.includes('--seed-playable');
  let cookie = '';
  // Máy chủ bắt buộc đăng nhập (REQUIRE_LOGIN=1) thì mỗi vai đăng nhập bằng tài khoản dùng thử. Không có tài khoản thì chạy ẩn danh như cũ.
  const acct: Record<string, string> = {};
  const roleOfToken = new Map<string, 'buyer' | 'seller'>();
  async function request(path: string, body?: object, expected = 200, token?: string, as?: 'buyer' | 'seller') {
    const headers = new Headers();
    const who = as ?? (token ? roleOfToken.get(token) : undefined);
    const cookies = [path === '/api/deals' && cookie ? cookie : '', who ? acct[who] ?? '' : ''].filter(Boolean).join('; ');
    if (cookies) headers.set('cookie', cookies);
    if (token) headers.set('authorization', 'Bearer ' + token);
    if (body) headers.set('content-type', 'application/json');
    const response = await fetch(origin + path, {
      method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined,
      redirect: 'error', signal: AbortSignal.timeout(30_000),
    });
    const data = await response.json();
    assert.equal(response.status, expected, path + ' returned ' + response.status + ' ' + (data.error || ''));
    return { response, data };
  }

  for (const [role, email] of [['buyer', 'mua@dealmate.demo'], ['seller', 'ban@dealmate.demo']] as const) {
    const res = await fetch(origin + '/api/auth/login', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: process.env.SMOKE_DEMO_PASSWORD || 'dealmate2026' }), signal: AbortSignal.timeout(30_000),
    }).catch(() => null);
    const set = res?.ok ? res.headers.get('set-cookie')?.split(';')[0] : '';
    if (set) acct[role] = set;
  }
  if (seed) assert.ok(acct.buyer && acct.seller, 'Both demo accounts must be available');
  const session = await request('/api/session', {});
  cookie = session.response.headers.get('set-cookie')?.split(';')[0] || '';
  assert.ok(cookie.startsWith('sid='), 'Expected a session cookie');
  const held = {buyer:35_000_000, escrow:15_000_000, seller:0};
  const refunded = {buyer:50_000_000, escrow:0, seller:0};
  const milestones = ['picked', 'delivering', 'delivered'];

  async function runPreset(preset: PresetId, checkpoint?: 'fund' | 'ship' | 'return') {
    const creator = preset === 'p3' ? 'seller' : 'buyer';
    const raw = (await request('/api/deals', {preset,chat:'',role:creator}, 201, undefined, creator)).data;
    const created = wireView.parse(raw);
    const self = linkedToken(raw.accessLinks.self, origin);
    const invite = linkedToken(raw.accessLinks.invite, origin);
    const tokens = creator === 'buyer' ? {buyer:self,seller:invite} : {buyer:invite,seller:self};
    roleOfToken.set(tokens.buyer, 'buyer'); roleOfToken.set(tokens.seller, 'seller');
    assert.equal(created.state, 'DRAFT');
    assert.equal(created.preset, preset);
    const path = '/api/deals/' + created.dealId;
    const reload = async () => wireView.parse((await request(path, undefined, 200, tokens.buyer)).data);
    const joined = wireView.parse((await request(path + '/join', {}, 200, invite)).data);
    assert.equal(joined.state, 'DRAFT');
    assert.deepEqual(joined.parties, {buyer:true,seller:true});
    async function checkBalances(expected: typeof held) {
      for (const role of ['buyer', 'seller'] as const) {
        const view = wireView.parse((await request(path, undefined, 200, tokens[role])).data);
        assert.deepEqual(view.balances, {
          buyer: role === 'buyer' ? expected.buyer : null,
          escrow: expected.escrow,
          seller: role === 'seller' ? expected.seller : null,
        });
      }
    }
    async function step(action: string, {role,...body}: {role:'buyer'|'seller'; [key:string]:unknown}, state: DealStateName) {
      const view = wireView.parse((await request(path + '/' + action, body, 200, tokens[role])).data);
      assert.equal(view.viewerRole, role);
      assert.equal(view.balances[role === 'buyer' ? 'seller' : 'buyer'], null);
      if (role === 'buyer') assert.equal(view.secretCode, undefined);
      assert.equal(view.state, state, action);
      return view;
    }
    async function deliver(waybill: string, leg: 'out' | 'return') {
      for (const status of [...milestones, 'delivered']) {
        assert.deepEqual((await request('/api/carrier/webhook', {waybill,status})).data, {waybill,status});
        const view = await reload();
        const inTransit = leg === 'out' ? 'IN_TRANSIT' : 'RETURN_IN_TRANSIT';
        const delivered = leg === 'out' ? 'INSPECTION' : 'RETURN_DELIVERED';
        assert.equal(view.state, status === 'delivered' ? delivered : inTransit);
        await checkBalances(held);
      }
    }

    if (preset === 'p3') {
      assert.equal(created.refusedEscrow, true);
      assert.ok(created.warnings.some(warning => warning.includes('không dùng ký quỹ')));
      if (seed) return console.log('P3 DRAFT — người bán có thể từ chối ký quỹ');
      await step('decline', {role:'seller'}, 'CANCELLED');
      const closed = await reload();
      assert.equal(closed.state, 'CANCELLED');
      await checkBalances(refunded);
      assert.equal(closed.shipments.length, 0);
      console.log('P3 CANCELLED', closed.balances);
      return;
    }

    assert.equal(created.secretCode, undefined);
    assert.equal((await request(path, undefined, 200, tokens.seller)).data.secretCode, '4821');
    await step('confirm', {role:'buyer',termsVersion:1}, 'DRAFT');
    await step('confirm', {role:'seller',termsVersion:1}, 'AWAITING_FUNDS');
    if (checkpoint === 'fund') return console.log('Chờ người mua ký quỹ', created.dealId);
    await Promise.all([1,2].map(() => step('fund', {role:'buyer'}, 'LOCKED')));
    if (checkpoint === 'ship') return console.log('Chờ người bán gửi hàng', created.dealId);
    const shipped = await step('ship', {role:'seller',usePreset:true}, 'SHIPPED');
    assert.deepEqual(shipped.shippedIds?.imei_4_cuoi, [preset === 'p1' ? '8842' : '8824']);
    const waybill = shipped.shipments[0].waybill;
    await request(path, undefined, 404, '');
    await deliver(waybill, 'out');
    const evidence = await step('evidence', {role:'buyer',usePreset:true}, 'INSPECTION');
    for (const key of ['model','dung_luong']) assert.equal(evidence.terms.find(t => t.key === key)?.result, 'pass', key);
    for (const key of ['pin_toi_thieu_pct','imei_4_so_cuoi']) {
      assert.equal(evidence.terms.find(t => t.key === key)?.result, preset === 'p1' ? 'pass' : 'fail', key);
    }
    assert.deepEqual(evidence.needsBuyer?.toSorted(), ['mau','tinh_trang_khung']);
    const reloaded = await reload();
    assert.deepEqual(reloaded.needsBuyer, evidence.needsBuyer, 'Reload must retain the outstanding inspection questions');
    assert.deepEqual(reloaded.results, evidence.results, 'Reload must retain the inspection evidence');
    if (seed && preset === 'p1') return console.log('P1 INSPECTION — người mua kiểm hàng');
    for (const key of evidence.needsBuyer!) await step('answer', {role:'buyer',key,verdict:'pass'}, 'INSPECTION');
    if (preset === 'p2') {
      assert.deepEqual(evidence.results?.filter(r => r.verdict === 'fail').map(r => r.key),
        ['pin_toi_thieu_pct','imei_4_so_cuoi']);
      assert.equal(evidence.results?.find(r => r.key === 'pin_toi_thieu_pct')?.shown, '81');
      await step('inspect', {role:'buyer',buyerAccepts:false}, 'DISPUTED');
      await checkBalances(held);
      if (seed && !checkpoint) return console.log('P2 DISPUTED — người bán xử lý khiếu nại');
      await step('respond', {role:'seller',kind:'refund'}, 'RETURNING');
      await checkBalances(held);
      if (checkpoint === 'return') return console.log('Chờ người mua gửi trả', created.dealId);
      const returning = await step('return-ship', {role:'buyer'}, 'RETURN_SHIPPED');
      await checkBalances(held);
      const returnBill = returning.shipments.find(s => s.leg === 'return')?.waybill;
      assert.ok(returnBill && returnBill !== waybill);
      await deliver(returnBill, 'return');
      const read = await step('return-receive', {role:'seller',usePreset:true}, 'RETURN_DELIVERED');
      assert.equal(read.idCheck, 'match');
      await checkBalances(held);
      assert.equal((await reload()).idCheck, 'match');
      await step('return-receive', {role:'seller',damaged:false}, 'REFUNDED');
      const closed = await reload();
      assert.equal(closed.state, 'REFUNDED');
      await checkBalances(refunded);
      assert.equal(closed.events.filter(e => e.type === 'RETURN_RECEIVED').length, 1);
      for (const shipment of closed.shipments) assert.deepEqual(shipment.history.map(e => e.status), ['created', ...milestones]);
      console.log('P2 REFUNDED', closed.balances, 'returned device and both waybills verified');
      return;
    }

    await step('inspect', {role:'buyer',buyerAccepts:false}, 'RELEASED');
    const final = await reload();
    assert.equal(final.state, 'RELEASED');
    await checkBalances({buyer:35_000_000,escrow:0,seller:15_000_000});
    assert.deepEqual(final.shipments[0].history.map(entry => entry.status), ['created', ...milestones]);
    assert.deepEqual(
      final.events.filter(event => event.type === 'CARRIER').map(({ note, source }) => ({ note, source })),
      milestones.map(note => ({ note, source: 'simulated' })),
      'The deal timeline must preserve each carrier milestone and its source',
    );
    for (const type of ['FUND','INSPECT_RESULT']) assert.equal(final.events.filter(e => e.type === type).length, 1);
    console.log('P1 RELEASED', final.balances, 'shipment history and event counts verified');
  }
  for (const preset of ['p1','p2','p3'] as const) await runPreset(preset);
  if (seed) {
    await runPreset('p1', 'fund');
    await runPreset('p1', 'ship');
    await runPreset('p2', 'return');
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
