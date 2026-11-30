import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { DealView } from '../../lib/api-types';
import { HOUR, INSPECT_MS, NOT_RECEIVED_AFTER_MS, RETURN_MS, RETURN_RECEIVE_MS } from '../../lib/config';
import { applyCarrierEvent } from '../../lib/domain/carrier';
import type { CarrierStatus } from '../../lib/domain/types';
import { act, createPresetDeal, withDeal } from '../../lib/service';

const db = new PGlite();
const sessionId = 'carrier-owner';
const offset = 4 * HOUR;
const sessionStart = Date.UTC(2026, 10, 30, 7);

function setSessionClock(now: number) {
  vi.setSystemTime(now - offset);
}

beforeAll(async () => {
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  await db.query('INSERT INTO sessions(id, clock_offset_ms) VALUES ($1, $2)', [sessionId, offset]);
});
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  setSessionClock(sessionStart);
});
afterEach(() => vi.useRealTimers());
afterAll(() => db.close());

async function outboundShipment() {
  const { dealId, price } = await createPresetDeal(db, sessionId);
  for (const party of ['buyer', 'seller'] as const) {
    await act(db, sessionId, dealId, { type: 'CONFIRM', actor: party, party, termsVersion: 1 });
  }
  await act(db, sessionId, dealId, { type: 'FUND', actor: 'buyer' });
  const waybill = await withDeal(db, sessionId, dealId, async deal => {
    await deal.act({ type: 'SHIP_EVIDENCE', actor: 'seller' });
    return deal.createShipment('out');
  });
  return { dealId, price, waybill };
}

function expectCarrierRecord(view: DealView, waybill: string, status: CarrierStatus, at: number) {
  expect(view.shipments.find(shipment => shipment.waybill === waybill)?.history.at(-1))
    .toMatchObject({ status, at, source: 'simulated' });
  expect(view.events.filter(event => event.type === 'CARRIER').at(-1))
    .toMatchObject({ actor: 'carrier', at, source: 'simulated' });
}

it('uses carrier occurrence time for outbound deadlines and records while preserving the session clock', async () => {
  const { waybill } = await outboundShipment();
  const pickedAt = sessionStart + HOUR;
  const deliveringAt = pickedAt + HOUR;
  setSessionClock(deliveringAt);

  const picked = await applyCarrierEvent(db, sessionId, waybill, 'picked', pickedAt);
  expect(picked).toMatchObject({
    state: 'IN_TRANSIT', clockNow: deliveringAt, deadlines: { delivery: pickedAt + NOT_RECEIVED_AFTER_MS },
  });
  expectCarrierRecord(picked, waybill, 'picked', pickedAt);

  const delivering = await applyCarrierEvent(db, sessionId, waybill, 'delivering');
  expectCarrierRecord(delivering, waybill, 'delivering', deliveringAt);

  const deliveredAt = deliveringAt + HOUR;
  const postedAt = deliveredAt + HOUR;
  setSessionClock(postedAt);
  const delivered = await applyCarrierEvent(db, sessionId, waybill, 'delivered', deliveredAt);
  expect(delivered).toMatchObject({
    state: 'INSPECTION', clockNow: postedAt, deadlines: { inspection: deliveredAt + INSPECT_MS },
  });
  expectCarrierRecord(delivered, waybill, 'delivered', deliveredAt);
});

it.each([
  ['before shipment creation', sessionStart - 1],
  ['after the session clock', sessionStart + 1],
])('rejects a first pickup %s and accepts the timestamp at the boundary', async (_label, invalidAt) => {
  const { dealId, waybill } = await outboundShipment();
  const before = await withDeal(db, sessionId, dealId, deal => deal.view());

  await expect(applyCarrierEvent(db, sessionId, waybill, 'picked', invalidAt))
    .rejects.toMatchObject({ status: 400, code: 'InvalidInput' });
  expect(await withDeal(db, sessionId, dealId, deal => deal.view())).toEqual(before);

  const picked = await applyCarrierEvent(db, sessionId, waybill, 'picked', sessionStart);
  expect(picked.state).toBe('IN_TRANSIT');
  expectCarrierRecord(picked, waybill, 'picked', sessionStart);
  expect(await applyCarrierEvent(db, sessionId, waybill, 'picked', invalidAt)).toEqual(picked);
});

it('rejects a delivery before pickup that would prematurely settle escrow', async () => {
  const { dealId, waybill } = await outboundShipment();
  const pickedAt = sessionStart + HOUR;
  setSessionClock(pickedAt);
  const picked = await applyCarrierEvent(db, sessionId, waybill, 'picked');
  const clockNow = pickedAt + INSPECT_MS;
  setSessionClock(clockNow);

  await expect(applyCarrierEvent(db, sessionId, waybill, 'delivered', pickedAt - 1))
    .rejects.toMatchObject({ status: 400, code: 'InvalidInput' });
  expect(await withDeal(db, sessionId, dealId, deal => deal.view())).toEqual({ ...picked, clockNow });
});

it('records repeated failures and delivery attempts while keeping the shipment available to retry', async () => {
  const { waybill } = await outboundShipment();
  await applyCarrierEvent(db, sessionId, waybill, 'picked');
  await applyCarrierEvent(db, sessionId, waybill, 'failed');
  const waiting = await applyCarrierEvent(db, sessionId, waybill, 'failed');
  expect(waiting.state).toBe('IN_TRANSIT');
  expect(waiting.shipments[0].status).toBe('picked');
  const stored = await db.query('SELECT status FROM shipments WHERE waybill=$1', [waybill]);
  expect(stored.rows).toEqual([{ status: 'picked' }]);
  expect(waiting.shipments[0].history.map(event => event.status)).toEqual(['created', 'picked', 'failed', 'failed']);
  expect(waiting.events.filter(event => event.type === 'CARRIER')).toHaveLength(3);

  setSessionClock(sessionStart + 3 * HOUR);
  await applyCarrierEvent(db, sessionId, waybill, 'delivering', sessionStart + 2 * HOUR);
  await applyCarrierEvent(db, sessionId, waybill, 'delivering', sessionStart + HOUR);
  const retrying = await applyCarrierEvent(db, sessionId, waybill, 'failed', sessionStart);
  expect(retrying.shipments[0].status).toBe('delivering');
  expect(retrying.shipments[0].history.slice(-3)).toMatchObject([
    { status: 'delivering', at: sessionStart + 2 * HOUR },
    { status: 'delivering', at: sessionStart + HOUR },
    { status: 'failed', at: sessionStart },
  ]);
  const delivered = await applyCarrierEvent(db, sessionId, waybill, 'delivered');
  expect(delivered).toMatchObject({ state: 'INSPECTION', shipments: [{ status: 'delivered' }] });
});

async function returnShipment() {
  const { dealId, waybill } = await outboundShipment();
  await applyCarrierEvent(db, sessionId, waybill, 'picked');
  await applyCarrierEvent(db, sessionId, waybill, 'delivered');
  await act(db, sessionId, dealId, { type: 'INSPECT_RESULT', actor: 'buyer', buyerAccepts: false, failedKeys: ['model'] });
  const returning = await act(db, sessionId, dealId, { type: 'SELLER_REFUND', actor: 'seller' });
  const returnWaybill = await withDeal(db, sessionId, dealId, async deal => {
    await deal.act({ type: 'RETURN_SHIP', actor: 'buyer' });
    return deal.createShipment('return');
  });
  return { dealId, returnWaybill, deadline: returning.deadlines.return! };
}

it.each([['before', -HOUR], ['at', 0]] as const)(
  'keeps escrow when a delayed return pickup occurred %s the deadline', async (_when, delta) => {
    const { dealId, returnWaybill, deadline } = await returnShipment();
    setSessionClock(deadline + HOUR);
    const pickedAt = deadline + delta;
    const picked = await applyCarrierEvent(db, sessionId, returnWaybill, 'picked', pickedAt);
    expect(picked).toMatchObject({
      state: 'RETURN_IN_TRANSIT', goodsWith: 'carrier', clockNow: deadline + HOUR,
      balances: { buyer: 35_000_000, escrow: 15_000_000, seller: 0 },
    });
    expectCarrierRecord(picked, returnWaybill, 'picked', pickedAt);
    expect(await applyCarrierEvent(db, sessionId, returnWaybill, 'picked', pickedAt)).toEqual(picked);
    expect(await withDeal(db, sessionId, dealId, deal => deal.view())).toEqual(picked);
  });

it('leaves a committed release intact when the return pickup was on time', async () => {
  const { dealId, returnWaybill, deadline } = await returnShipment();
  setSessionClock(deadline + HOUR);
  const reload = () => withDeal(db, sessionId, dealId, deal => deal.view());
  const ledger = () => db.query('SELECT * FROM ledger WHERE deal_id=$1 ORDER BY id', [dealId]);
  const released = await reload();
  expect(released).toMatchObject({ state: 'RELEASED', balances: { escrow: 0, seller: 15_000_000 } });
  const entries = await ledger();
  await expect(applyCarrierEvent(db, sessionId, returnWaybill, 'picked', deadline - HOUR))
    .rejects.toMatchObject({ code: 'IllegalTransition' });
  expect(await ledger()).toEqual(entries);
  expect(await reload()).toEqual(released);
});

it.each([
  ['late', sessionStart + RETURN_MS + 1, 'IllegalTransition'],
  ['missing', undefined, 'IllegalTransition'],
  ['before shipment creation', sessionStart - 1, 'InvalidInput'],
] as const)('commits overdue release for a return pickup with a %s timestamp', async (_label, at, code) => {
  const { dealId, returnWaybill, deadline } = await returnShipment();
  setSessionClock(deadline + HOUR);
  await expect(applyCarrierEvent(db, sessionId, returnWaybill, 'picked', at)).rejects.toMatchObject({ code });
  // Inspect the ledger before a subsequent GET can settle the deal.
  expect((await db.query("SELECT id FROM ledger WHERE deal_id=$1 AND kind='RELEASE'", [dealId])).rows).toHaveLength(1);
});

it('settles the current return when the delayed pickup names a closed waybill', async () => {
  const { dealId, returnWaybill } = await returnShipment();
  await applyCarrierEvent(db, sessionId, returnWaybill, 'damaged');
  const replacement = await act(db, sessionId, dealId, {
    type: 'ARBITER_DECIDE', actor: 'arbiter', outcome: 'refund', reason: 'Send a replacement return shipment',
  });
  await withDeal(db, sessionId, dealId, async deal => {
    await deal.act({ type: 'RETURN_SHIP', actor: 'buyer' });
    await deal.createShipment('return');
  });
  const deadline = replacement.deadlines.return!;
  setSessionClock(deadline + HOUR);
  await expect(applyCarrierEvent(db, sessionId, returnWaybill, 'picked', deadline - HOUR))
    .rejects.toMatchObject({ code: 'IllegalTransition' });
  expect((await db.query("SELECT id FROM ledger WHERE deal_id=$1 AND kind='RELEASE'", [dealId])).rows).toHaveLength(1);
});

it('uses the occurrence time of a return delivery to start the seller confirmation window', async () => {
  const { returnWaybill } = await returnShipment();
  await applyCarrierEvent(db, sessionId, returnWaybill, 'picked');

  const deliveredAt = sessionStart + HOUR;
  const postedAt = deliveredAt + HOUR;
  setSessionClock(postedAt);
  const delivered = await applyCarrierEvent(db, sessionId, returnWaybill, 'delivered', deliveredAt);
  expect(delivered).toMatchObject({
    state: 'RETURN_DELIVERED', clockNow: postedAt, deadlines: { returnReceive: deliveredAt + RETURN_RECEIVE_MS },
  });
  expectCarrierRecord(delivered, returnWaybill, 'delivered', deliveredAt);
});

it('settles overdue inspection at the session clock and ignores a replayed delivery', async () => {
  const { waybill, price } = await outboundShipment();
  await applyCarrierEvent(db, sessionId, waybill, 'picked');
  const deliveredAt = sessionStart + HOUR;
  const postedAt = deliveredAt + INSPECT_MS + HOUR;
  setSessionClock(postedAt);

  const settled = await applyCarrierEvent(db, sessionId, waybill, 'delivered', deliveredAt);
  expect(settled).toMatchObject({
    state: 'RELEASED', clockNow: postedAt, deadlines: { inspection: deliveredAt + INSPECT_MS },
    balances: { escrow: 0, seller: price },
  });
  expectCarrierRecord(settled, waybill, 'delivered', deliveredAt);
  expect(settled.events.at(-1)).toMatchObject({ type: 'TICK', actor: 'system', at: postedAt });
  const replayed = await applyCarrierEvent(db, sessionId, waybill, 'delivered', sessionStart - 1);
  expect(replayed).toEqual(settled);
});

it('rolls back carrier progress and the ledger when overdue settlement cannot record its event', async () => {
  const { dealId, waybill } = await outboundShipment();
  const picked = await applyCarrierEvent(db, sessionId, waybill, 'picked');
  const deliveredAt = sessionStart + HOUR;
  setSessionClock(deliveredAt + INSPECT_MS + HOUR);

  await db.exec("ALTER TABLE events ADD CONSTRAINT reject_carrier_test_tick CHECK (type <> 'TICK') NOT VALID");
  try {
    await expect(applyCarrierEvent(db, sessionId, waybill, 'delivered', deliveredAt)).rejects.toThrow('reject_carrier_test_tick');
    const unchanged = await withDeal(db, sessionId, dealId, deal => deal.view());
    expect(unchanged).toMatchObject({
      state: 'IN_TRANSIT', balances: picked.balances, deadlines: picked.deadlines,
      shipments: picked.shipments, events: picked.events,
    });
  } finally {
    await db.exec('ALTER TABLE events DROP CONSTRAINT reject_carrier_test_tick');
  }
});
