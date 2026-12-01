import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { transition } from '../../lib/domain/machine';
import { createWallets, applyEffect, balances } from '../../lib/domain/ledger';
import { presetPost, PresetHttpError } from '../../lib/preset-actions/http';
import type { LockedPresetDeal, PresetAsset, PresetRunner } from '../../lib/preset-actions/contract';
import { DomainError } from '../../lib/domain/types';
import type { DealCtx, DealEvent, DealState, ReadValue, Term } from '../../lib/domain/types';

const db = new PGlite();
const id = 'p1-example';
const terms: Term[] = [
  { key: 'model', value: 'iPhone 15 Pro', tier: 1 }, { key: 'dung_luong', value: '256GB', tier: 1 },
  { key: 'imei_4_so_cuoi', value: '8842', tier: 1 }, { key: 'pin_toi_thieu_pct', value: '90%', tier: 1 },
  { key: 'tinh_trang_khung', value: 'no scratches', tier: 2 },
];
const emptyRead: ReadValue = { model: null, dung_luong_gb: null, pin_pct: null, imei_4_cuoi: [],
  chu_ky_sac: null, serial_cuoi: null, ma_xac_thuc: null, mo_ta: null, do_tin_cay: 0.95 };
function asset(kind: PresetAsset['kind'], cached: Partial<ReadValue>): PresetAsset {
  return { kind, stage: kind === 'package' || kind === 'id' ? 1 : 2, imageSha256: (assetsKinds.indexOf(kind) + 1).toString().repeat(64), cachedRead: { ...emptyRead, ...cached } };
}
const assetsKinds = ['package', 'id', 'inspect', 'unbox'];
const evidence = [
  asset('package', { ma_xac_thuc: '4821' }), asset('id', { imei_4_cuoi: ['8842'] }),
  asset('inspect', { model: 'iPhone 15 Pro', dung_luong_gb: 256, imei_4_cuoi: ['8842'], pin_pct: 92 }),
  asset('unbox', { ma_xac_thuc: '4821' }),
];

beforeAll(async () => {
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  await db.query("INSERT INTO sessions(id) VALUES ('owner')");
  await db.query("INSERT INTO deals(id,session_id,state,terms,extract,secret_code) VALUES ($1,'owner','DRAFT',$2,'{}','4821')",
    [id, JSON.stringify(terms)]);
  await createWallets(db, 'owner', id);
}, 30_000);
afterAll(() => db.close());

it('settles the complete preset using server reads, recorded answers, transitions and real ledger entries', async () => {
  const initialNow = 1_800_000_000_000;
  let ctx: DealCtx = { now: initialNow, agreedDeadline: initialNow + 172_800_000, price: 15_000_000, termsVersion: 1,
    confirmed: { buyer: false, seller: false }, buyerBalance: 50_000_000, shipDeadline: null, deliveryDeadline: null,
    inspectionDeadline: null, disputeDeadline: null, offerDeadline: null, discountOffer: null, returnDeadline: null,
    returnReceiveDeadline: null, goodsWith: null, inspect: { hasOpenIssue: false, idMismatch: false } };
  let state: DealState = 'DRAFT';
  let shippedIds: LockedPresetDeal['shippedIds'] = null;
  // Exercise the preset handlers in isolation from session and carrier routing.
  const assets = [...evidence,
    { ...asset('inspect', { pin_pct: 10, do_tin_cay: 1 }), stage: 1 as const },
  ];
  const run: PresetRunner = async (request, dealId, work) => db.transaction(async tx => {
    const scope: LockedPresetDeal = {
      tx, dealId, state, now: ctx.now, terms, shippedIds, secretCode: '4821', presetEvidence: assets,
      async act(event, patch) {
        const result = transition(state, event, ctx);
        for (const effect of result.effects) await applyEffect(tx, id, effect, effect.op + ':' + id);
        ctx = result.ctx;
        state = result.next;
        if (patch) shippedIds = patch.shippedIds;
        await tx.query('UPDATE deals SET state=$2, shipped_ids=$3 WHERE id=$1', [id, state, JSON.stringify(shippedIds)]);
      },
      async createShipment() {
        const waybill = 'VD-10001';
        await tx.query("INSERT INTO shipments(waybill,deal_id,leg,status,created_at) VALUES ($1,$2,'out','created',$3)", [waybill, id, ctx.now]);
        return waybill;
      },
      async saveInspection(flags) { ctx = { ...ctx, inspect: flags }; },
      async view() { return { state, balances: await balances(tx, id), warnings: ['Existing deal warning'] }; },
    };
    return work(scope, request.headers.get('x-test-actor') === 'seller' ? 'seller' : 'buyer');
  });
  const event = (ev: DealEvent) => run(new Request('https://example.test'), id, async scope => {
    await scope.act(ev);
    return scope.view();
  });
  async function post(action: Parameters<typeof presetPost>[0], body: object) {
    const request = new Request('https://example.test', { method: 'POST', body: JSON.stringify(body),
      headers: { 'content-type': 'application/json', 'x-test-actor': 'role' in body ? String(body.role) : 'buyer' } });
    const response = await presetPost(action, run)(request, { params: Promise.resolve({ id }) });
    return { status: response.status, data: await response.json() };
  }

  const network = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('External request during preset'));
  try {
    await event({ type: 'CONFIRM', actor: 'buyer', party: 'buyer', termsVersion: 1 });
    await event({ type: 'CONFIRM', actor: 'seller', party: 'seller', termsVersion: 1 });
    expect(await event({ type: 'FUND', actor: 'buyer' })).toMatchObject({ state: 'LOCKED', balances: { escrow: 15_000_000 } });
    expect((await post('ship', { role: 'buyer', usePreset: true })).status).toBe(403);
    const originalPackage = assets[0];
    assets[0] = { ...originalPackage, stage: 2 };
    expect((await post('ship', { role: 'seller', usePreset: true })).status).toBe(409);
    assets[0] = originalPackage;
    expect(await post('ship', { role: 'seller', usePreset: true })).toMatchObject({ status: 200, data: {
      state: 'SHIPPED', codeFound: true, warnings: ['Existing deal warning'], waybill: 'VD-10001', shippedIds: { imei_4_cuoi: ['8842'] } } });
    for (const status of ['picked', 'delivering', 'delivered'] as const) {
      await event({ actor: 'carrier', type: 'CARRIER', leg: 'out', status });
    }
    expect((await post('inspect', { role: 'buyer', buyerAccepts: false })).status).toBe(409);
    expect((await post('evidence', { role: 'buyer', usePreset: true })).data).toMatchObject({
      state: 'INSPECTION', warnings: ['Existing deal warning'], needsBuyer: ['tinh_trang_khung'],
      results: expect.arrayContaining([expect.objectContaining({ key: 'pin_toi_thieu_pct', shown: '92', verdict: 'pass' })]), gate: { noOpenIssue: false, noIdMismatch: true } });
    expect((await post('answer', { role: 'buyer', key: 'model', verdict: 'fail', note: 'changed' })).status).toBe(409);
    expect((await post('answer', { role: 'buyer', key: 'tinh_trang_khung', verdict: 'fail' })).status).toBe(400);
    const answer = await post('answer', { role: 'buyer', key: 'tinh_trang_khung', verdict: 'pass' });
    expect((await db.query("SELECT verdict, source FROM answers WHERE deal_id=$1 AND key='model'", [id])).rows)
      .toEqual([{ verdict: 'pass', source: 'code' }]);
    expect(answer.data.gate).toEqual({ delivered: true, noDispute: true, noOpenIssue: true, noIdMismatch: true });
    expect(await post('inspect', { role: 'buyer', buyerAccepts: false })).toMatchObject({ status: 200, data: {
      state: 'RELEASED', balances: { buyer: 35_000_000, escrow: 0, seller: 15_000_000 } } });
    expect((await post('inspect', { role: 'buyer', buyerAccepts: false })).status).toBe(409);
    expect((await db.query("SELECT kind FROM ledger WHERE deal_id=$1 AND kind <> 'OPEN' ORDER BY id", [id])).rows)
      .toEqual([{ kind: 'LOCK' }, { kind: 'RELEASE' }]);
    expect((await db.query('SELECT DISTINCT source FROM answers WHERE deal_id=$1', [id])).rows)
      .toContainEqual({ source: 'buyer' });
    expect((await db.query('SELECT state FROM deals WHERE id=$1', [id])).rows).toEqual([{ state: 'RELEASED' }]);
    expect(await balances(db, id)).toEqual({ buyer: 35_000_000, escrow: 0, seller: 15_000_000 });
    expect(network).not.toHaveBeenCalled();
  } finally {
    network.mockRestore();
  }
});

it('preserves session isolation and maps typed transaction errors at the HTTP boundary', async () => {
  const context = { params: Promise.resolve({ id: 'other-session' }) };
  for (const [error, code] of [[new PresetHttpError(404, 'NotFound', 'Missing deal'), 404],
    [new DomainError('StaleTerms'), 409], [new DomainError('Forbidden'), 403],
    [new DomainError('InsufficientFunds'), 422]] as const) {
    const run: PresetRunner = async () => { throw error; };
    const response = await presetPost('ship', run)(new Request('https://example.test', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ role: 'seller', usePreset: true }),
    }), context);
    expect(response.status).toBe(code);
    expect(await response.json()).toMatchObject({ error: error.code, message: expect.any(String) });
  }
});

it.each(['buyer', 'seller'])('resolves deal ownership before authorizing %s', async role => {
  const missing: PresetRunner = async () => Response.json({ error: 'NotFound', message: 'Missing deal' }, { status: 404 });
  const request = new Request('https://example.test', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ role, usePreset: true }) });
  const response = await presetPost('ship', missing)(request, { params: Promise.resolve({ id: 'other-session' }) });
  expect(response.status).toBe(404);
});
