import assert from 'node:assert/strict';
import { DealResponseSchema, type DealStateName } from '../lib/api-types';

async function main() {
  const origin = new URL(process.argv[2] || 'http://localhost:3000').origin;
  let cookie = '';
  async function request(path: string, body?: object, expected = 200, sid = cookie) {
    const headers = new Headers();
    if (sid) headers.set('cookie', sid);
    if (body) headers.set('content-type', 'application/json');
    const response = await fetch(origin + path, {
      method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined,
      redirect: 'error', signal: AbortSignal.timeout(30_000),
    });
    const data = await response.json();
    assert.equal(response.status, expected, path + ' returned ' + response.status + ' ' + (data.error || ''));
    return { response, data };
  }

  const session = await request('/api/session', {});
  cookie = session.response.headers.get('set-cookie')?.split(';')[0] || '';
  assert.ok(cookie.startsWith('sid='), 'Expected a session cookie');
  try {
    const created = DealResponseSchema.parse((await request('/api/deals', {preset:'p1',chat:''}, 201)).data);
    assert.equal(created.state, 'DRAFT');
    assert.equal(created.secretCode, '4821');
    const path = '/api/deals/' + created.dealId;
    async function step(action: string, body: object, state: DealStateName) {
      const view = DealResponseSchema.parse((await request(path + '/' + action, body)).data);
      assert.equal(view.state, state, action);
      return view;
    }
    await step('confirm', {role:'buyer',termsVersion:1}, 'DRAFT');
    await step('confirm', {role:'seller',termsVersion:1}, 'AWAITING_FUNDS');
    await Promise.all([1,2].map(() => step('fund', {role:'buyer'}, 'LOCKED')));
    const shipped = await step('ship', {role:'seller',usePreset:true}, 'SHIPPED');
    assert.deepEqual(shipped.shippedIds?.imei_4_cuoi, ['8842']);
    const waybill = shipped.shipments[0].waybill;
    await request(path, undefined, 404, '');
    await request('/api/carrier/webhook', {waybill,status:'picked'}, 404, '');
    const carrierMilestones = ['picked', 'delivering', 'delivered'];
    for (const status of [...carrierMilestones, 'delivered']) {
      const view = DealResponseSchema.parse((await request('/api/carrier/webhook', {waybill,status})).data);
      assert.equal(view.state, status === 'delivered' ? 'INSPECTION' : 'IN_TRANSIT');
      assert.deepEqual(view.balances, {buyer:35_000_000,escrow:15_000_000,seller:0});
    }
    const evidence = await step('evidence', {role:'buyer',usePreset:true}, 'INSPECTION');
    for (const key of ['model','dung_luong','pin_toi_thieu_pct','imei_4_so_cuoi']) {
      assert.equal(evidence.terms.find(t => t.key === key)?.result, 'pass', key);
    }
    assert.deepEqual(evidence.needsBuyer?.toSorted(), ['mau','tinh_trang_khung']);
    const reloaded = DealResponseSchema.parse((await request(path)).data);
    assert.deepEqual(reloaded.needsBuyer, evidence.needsBuyer, 'Reload must retain the outstanding inspection questions');
    assert.deepEqual(reloaded.results, evidence.results, 'Reload must retain the inspection evidence');
    for (const key of evidence.needsBuyer!) await step('answer', {role:'buyer',key,verdict:'pass'}, 'INSPECTION');
    await step('inspect', {role:'buyer',buyerAccepts:false}, 'RELEASED');
    const final = DealResponseSchema.parse((await request(path)).data);
    assert.equal(final.state, 'RELEASED');
    assert.deepEqual(final.balances, {buyer:35_000_000,escrow:0,seller:15_000_000});
    assert.deepEqual(final.shipments[0].history.map(entry => entry.status), ['created', ...carrierMilestones]);
    assert.deepEqual(
      final.events.filter(event => event.type === 'CARRIER').map(({ note, source }) => ({ note, source })),
      carrierMilestones.map(note => ({ note, source: 'simulated' })),
      'The deal timeline must preserve each carrier milestone and its source',
    );
    for (const type of ['FUND','INSPECT_RESULT']) assert.equal(final.events.filter(e => e.type === type).length, 1);
    console.log('P1 RELEASED', final.balances, 'shipment history and event counts verified');
  } finally {
    await request('/api/session', {reset:true});
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
