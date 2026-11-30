import { describe, expect, it } from 'vitest';
import { transition } from '../../lib/domain/machine';
import { ROLE_OF } from '../../lib/domain/roles';
import type { DealCtx, DealEvent } from '../../lib/domain/types';
import { DISPUTE_MS, HOUR, INSPECT_MS, NOT_RECEIVED_AFTER_MS, OFFER_MS, RETURN_MS, RETURN_RECEIVE_MS } from '../../lib/config';

function context(): DealCtx {
  return {
    price: 15_000_000, buyerBalance: 50_000_000, termsVersion: 1,
    confirmed: { buyer: false, seller: false }, now: 1_800_000_000_000,
    agreedDeadline: null, shipDeadline: null, deliveryDeadline: null,
    inspectionDeadline: null, disputeDeadline: null, offerDeadline: null,
    discountOffer: null, returnDeadline: null, returnReceiveDeadline: null,
    goodsWith: null, inspect: { hasOpenIssue: false, idMismatch: false },
  };
}

describe('state machine', () => {
  it('requires both parties to confirm the current terms before funding', () => {
    const original = context();
    const confirm = { type: 'CONFIRM', party: 'buyer', actor: 'buyer', termsVersion: 1 } as const;
    const first = transition('DRAFT', confirm, original);
    expect(original.confirmed.buyer).toBe(false);
    expect(first).toMatchObject({ next: 'DRAFT', effects: [], ctx: { confirmed: { buyer: true, seller: false } } });
    expect(transition('DRAFT', { ...confirm, party: 'seller', actor: 'seller' }, first.ctx).next).toBe('AWAITING_FUNDS');
    const edit = transition('DRAFT', { type: 'EDIT_TERMS', actor: 'seller' }, first.ctx);
    expect(edit.ctx).toMatchObject({ termsVersion: 2, confirmed: { buyer: false, seller: false } });
    expect(() => transition('DRAFT', confirm, edit.ctx)).toThrow('StaleTerms');
    expect(() => transition('DRAFT', { ...confirm, party: 'seller' }, original)).toThrow('Forbidden');
  });

  it('checks funding, pickup and inspection deadlines independently', () => {
    const ctx = context();
    const fund = { type: 'FUND', actor: 'buyer' } as const;
    expect(() => transition('AWAITING_FUNDS', fund, { ...ctx, buyerBalance: 10_000_000 })).toThrow('InsufficientFunds');
    const funded = transition('AWAITING_FUNDS', fund, ctx);
    expect(funded.effects).toEqual([{ op: 'LOCK', amount: ctx.price }]);
    expect(funded.ctx.shipDeadline).toBe(ctx.now + 259_200_000);
    expect(transition('AWAITING_FUNDS', fund, { ...ctx, agreedDeadline: 123 }).ctx.shipDeadline).toBe(123);
    const shipped = transition('LOCKED', { type: 'SHIP_EVIDENCE', actor: 'seller' }, funded.ctx);
    expect(shipped.ctx.inspectionDeadline).toBeNull();
    expect(transition('LOCKED', { type: 'SHIP_EVIDENCE', actor: 'seller' }, ctx).ctx.goodsWith).toBe('seller');
    const picked = transition('SHIPPED', { type: 'CARRIER', leg: 'out', status: 'picked', actor: 'carrier' }, shipped.ctx);
    expect(picked.ctx).toMatchObject({ goodsWith: 'carrier', deliveryDeadline: ctx.now + NOT_RECEIVED_AFTER_MS });
    expect(() => transition('IN_TRANSIT', { type: 'TICK', actor: 'system' },
      { ...picked.ctx, now: ctx.now + 200 * 3_600_000 })).toThrow('NotYet');
    const delivered = transition('IN_TRANSIT', { type: 'CARRIER', leg: 'out', status: 'delivered', actor: 'carrier' },
      { ...picked.ctx, now: ctx.now + 1000 });
    expect(delivered.ctx).toMatchObject({ goodsWith: 'buyer', inspectionDeadline: ctx.now + 1000 + INSPECT_MS });
    expect(() => transition('SHIPPED', { type: 'RECEIVE', actor: 'buyer' }, ctx)).toThrow('IllegalTransition');
  });

  it('distinguishes party, state and deadline errors', () => {
    const ctx = { ...context(), shipDeadline: 1000, now: 1000 };
    expect(ROLE_OF.CARRIER).toEqual(['carrier']);
    expect(() => transition('SHIPPED', { type: 'CARRIER', actor: 'seller', status: 'picked', leg: 'out' }, ctx)).toThrow('Forbidden');
    expect(() => transition('DRAFT', { type: 'CONFIRM', actor: 'ai' } as unknown as DealEvent, ctx)).toThrow('IllegalTransition');
    for (const state of ['DRAFT', 'AWAITING_FUNDS'] as const) {
      expect(transition(state, { type: 'DECLINE', actor: 'seller' }, ctx)).toMatchObject({ next: 'CANCELLED', effects: [] });
      expect(transition(state, { type: 'CANCEL', actor: 'buyer' }, ctx).next).toBe('CANCELLED');
    }
    for (const state of ['LOCKED', 'SHIPPED'] as const) {
      const ev = { type: 'CANCEL_LATE', actor: 'buyer' } as const;
      expect(() => transition(state, ev, ctx)).toThrow('NotYet');
      expect(transition(state, ev, { ...ctx, now: 1001 })).toMatchObject({ next: 'REFUNDED', effects: [{ op: 'REFUND', amount: ctx.price }] });
    }
    for (const final of ['RELEASED', 'REFUNDED', 'CANCELLED', 'PARTIAL_RELEASE'] as const) {
      expect(() => transition(final, { type: 'TICK', actor: 'system' }, ctx)).toThrow('IllegalTransition');
      expect(() => transition(final, { type: 'SELLER_REFUND', actor: 'buyer' }, ctx)).toThrow('IllegalTransition');
    }
  });

  it('keeps funds held when inspection expires with unresolved evidence', () => {
    const ctx = { ...context(), inspectionDeadline: 100, now: 100 };
    const tick = { type: 'TICK', actor: 'system' } as const;
    for (const flags of [{ hasOpenIssue: true, idMismatch: false }, { hasOpenIssue: false, idMismatch: true }]) {
      expect(transition('INSPECTION', tick, { ...ctx, inspect: flags })).toMatchObject({ next: 'ARBITER', effects: [] });
    }
    expect(transition('INSPECTION', tick, ctx).next).toBe('RELEASED');
    expect(() => transition('INSPECTION', tick, { ...ctx, now: 99 })).toThrow('NotYet');
    const event = { type: 'INSPECT_RESULT', actor: 'buyer', failedKeys: ['model'], buyerAccepts: false } as const;
    const disputed = transition('INSPECTION', { ...event, failedKeys: [...event.failedKeys] }, ctx);
    expect(disputed).toMatchObject({ next: 'DISPUTED', effects: [], ctx: { disputeDeadline: 100 + DISPUTE_MS } });
    expect(transition('INSPECTION', { ...event, failedKeys: ['model'], buyerAccepts: true }, ctx).next).toBe('RELEASED');
  });
});

describe('disputes and returns', () => {
  const tick = { type: 'TICK', actor: 'system' } as const;
  const confirmReturn = { type: 'RETURN_RECEIVED', actor: 'seller', match: true, damaged: false } as const;

  it('holds the full price from failed inspection through return delivery, then refunds once', () => {
    const ctx = { ...context(), goodsWith: 'buyer' } as const;
    const dispute = transition('INSPECTION', {
      type: 'INSPECT_RESULT', actor: 'buyer', failedKeys: ['pin_toi_thieu_pct', 'imei_4_so_cuoi'], buyerAccepts: false,
    }, ctx);
    expect(dispute).toMatchObject({ next: 'DISPUTED', effects: [], ctx: { disputeDeadline: ctx.now + DISPUTE_MS } });
    const refundAt = ctx.now + HOUR;
    const returning = transition(dispute.next, { type: 'SELLER_REFUND', actor: 'seller' }, { ...dispute.ctx, now: refundAt });
    expect(returning).toMatchObject({ next: 'RETURNING', effects: [],
      ctx: { goodsWith: 'buyer', returnDeadline: refundAt + RETURN_MS } });
    const shipped = transition(returning.next, { type: 'RETURN_SHIP', actor: 'buyer' }, { ...returning.ctx, now: refundAt + HOUR });
    expect(shipped).toMatchObject({ next: 'RETURN_SHIPPED', effects: [],
      ctx: { goodsWith: 'buyer', returnDeadline: refundAt + RETURN_MS } });
    expect(() => transition(shipped.next, confirmReturn, shipped.ctx)).toThrow('IllegalTransition');

    const picked = transition(shipped.next, { type: 'CARRIER', actor: 'carrier', leg: 'return', status: 'picked' }, shipped.ctx);
    expect(picked).toMatchObject({ next: 'RETURN_IN_TRANSIT', effects: [], ctx: { goodsWith: 'carrier' } });
    const deliveredAt = refundAt + 200 * HOUR;
    const inTransit = { ...picked.ctx, now: deliveredAt };
    expect(() => transition(picked.next, tick, inTransit)).toThrow('NotYet');
    for (const status of ['delivering', 'failed'] as const) {
      expect(transition(picked.next, { type: 'CARRIER', actor: 'carrier', leg: 'return', status }, inTransit))
        .toEqual({ next: 'RETURN_IN_TRANSIT', effects: [], ctx: inTransit });
    }
    expect(() => transition(picked.next, { type: 'CARRIER', actor: 'carrier', leg: 'out', status: 'delivered' }, inTransit))
      .toThrow('IllegalTransition');
    const delivered = transition(picked.next, { type: 'CARRIER', actor: 'carrier', leg: 'return', status: 'delivered' }, inTransit);
    expect(delivered).toMatchObject({ next: 'RETURN_DELIVERED', effects: [],
      ctx: { goodsWith: 'seller', returnReceiveDeadline: deliveredAt + RETURN_RECEIVE_MS } });
    const refund = transition(delivered.next, confirmReturn, delivered.ctx);
    expect(refund).toMatchObject({ next: 'REFUNDED', effects: [{ op: 'REFUND', amount: ctx.price }] });
    expect(() => transition(refund.next, confirmReturn, refund.ctx)).toThrow('IllegalTransition');
  });

  it.each([
    { match: false, damaged: false, note: 'Different serial' },
    { match: true, damaged: true, note: 'Broken screen' },
  ])('escalates a documented return issue ($note) with the money held', issue => {
    const event = { ...confirmReturn, ...issue };
    expect(transition('RETURN_DELIVERED', event, context())).toMatchObject({ next: 'ARBITER', effects: [] });
    for (const note of [undefined, '  ']) {
      expect(() => transition('RETURN_DELIVERED', { ...event, note }, context())).toThrow('MissingNote');
    }
  });

  it('holds a discount offer until accepted or due, and sends a refusal to arbitration', () => {
    const ctx = context();
    const offered = transition('DISPUTED', { type: 'SELLER_DISCOUNT', actor: 'seller', amount: 2_000_000 }, ctx);
    const due = ctx.now + OFFER_MS;
    expect(offered).toMatchObject({ next: 'DISCOUNT_OFFERED', effects: [], ctx: { discountOffer: 2_000_000, offerDeadline: due } });
    const split = { next: 'PARTIAL_RELEASE', effects: [{ op: 'SPLIT', toBuyer: 2_000_000, toSeller: 13_000_000 }] };
    expect(transition(offered.next, { type: 'BUYER_DISCOUNT', actor: 'buyer', accept: true }, offered.ctx)).toMatchObject(split);
    expect(transition(offered.next, { type: 'BUYER_DISCOUNT', actor: 'buyer', accept: false }, offered.ctx))
      .toMatchObject({ next: 'ARBITER', effects: [] });
    expect(() => transition(offered.next, tick, { ...offered.ctx, now: due - 1 })).toThrow('NotYet');
    expect(transition(offered.next, tick, { ...offered.ctx, now: due })).toMatchObject(split);
  });

  it.each([0, -1, 15_000_000, 16_000_000, 0.5])('rejects invalid discount or award amounts (%s)', amount => {
    expect(() => transition('DISPUTED', { type: 'SELLER_DISCOUNT', actor: 'seller', amount }, context())).toThrow('InvalidAmount');
    expect(() => transition('ARBITER', { type: 'ARBITER_DECIDE', actor: 'arbiter', outcome: { split: amount }, reason: 'Agreed' }, context()))
      .toThrow('InvalidAmount');
  });

  it('uses the original dispute deadline when catching up on an unanswered return', () => {
    const ctx = context();
    const due = ctx.now + DISPUTE_MS;
    expect(() => transition('DISPUTED', tick, { ...ctx, now: due - 1, disputeDeadline: due })).toThrow('NotYet');
    const late = transition('DISPUTED', tick, { ...ctx, now: due + RETURN_MS, disputeDeadline: due });
    expect(late).toMatchObject({ next: 'RETURNING', effects: [], ctx: { returnDeadline: due + RETURN_MS } });
    expect(transition(late.next, tick, late.ctx)).toMatchObject({ next: 'RELEASED', effects: [{ op: 'RELEASE', amount: ctx.price }] });
  });

  it.each([
    ['RETURNING', 'returnDeadline', 'RELEASED', 'RELEASE'],
    ['RETURN_SHIPPED', 'returnDeadline', 'RELEASED', 'RELEASE'],
    ['RETURN_DELIVERED', 'returnReceiveDeadline', 'REFUNDED', 'REFUND'],
  ] as const)('settles %s only when its deadline is due', (state, field, next, op) => {
    const ctx = context();
    expect(() => transition(state, tick, ctx)).toThrow('NotYet');
    expect(() => transition(state, tick, { ...ctx, [field]: ctx.now + 1 })).toThrow('NotYet');
    expect(transition(state, tick, { ...ctx, [field]: ctx.now })).toMatchObject({ next, effects: [{ op, amount: ctx.price }] });
  });

  it('requires an arbiter reason and applies a refund according to who holds the goods', () => {
    const ctx = context();
    const award = { type: 'ARBITER_DECIDE', actor: 'arbiter', reason: 'Inspection reviewed' } as const;
    const contested = transition('DISPUTED', { type: 'SELLER_CONTEST', actor: 'seller' }, ctx);
    expect(contested).toMatchObject({ next: 'ARBITER', effects: [] });
    for (const outcome of ['release', 'refund', { split: 5_000_000 }] as const) {
      expect(() => transition(contested.next, { ...award, outcome, reason: ' ' }, ctx)).toThrow('MissingNote');
    }
    expect(transition('ARBITER', { ...award, outcome: 'release' }, ctx))
      .toMatchObject({ next: 'RELEASED', effects: [{ op: 'RELEASE', amount: ctx.price }] });
    expect(transition('ARBITER', { ...award, outcome: { split: 5_000_000 } }, ctx))
      .toMatchObject({ next: 'PARTIAL_RELEASE', effects: [{ op: 'SPLIT', toBuyer: 5_000_000, toSeller: 10_000_000 }] });
    const refund = { ...award, outcome: 'refund' } as const;
    expect(transition('ARBITER', refund, { ...ctx, goodsWith: 'buyer' }))
      .toMatchObject({ next: 'RETURNING', effects: [], ctx: { returnDeadline: ctx.now + RETURN_MS } });
    for (const goodsWith of ['seller', 'carrier', null] as const) {
      expect(transition('ARBITER', refund, { ...ctx, goodsWith }))
        .toMatchObject({ next: 'REFUNDED', effects: [{ op: 'REFUND', amount: ctx.price }] });
    }
  });

  it('enforces the roles of both parties and the arbiter during a dispute', () => {
    const ctx = context();
    expect(() => transition('DISPUTED', { type: 'SELLER_REFUND', actor: 'buyer' }, ctx)).toThrow('Forbidden');
    expect(() => transition('RETURNING', { type: 'RETURN_SHIP', actor: 'seller' }, ctx)).toThrow('Forbidden');
    expect(() => transition('DISCOUNT_OFFERED', { type: 'BUYER_DISCOUNT', actor: 'seller', accept: true }, ctx)).toThrow('Forbidden');
    expect(() => transition('ARBITER', { type: 'ARBITER_DECIDE', actor: 'buyer', outcome: 'refund', reason: 'Refund' }, ctx))
      .toThrow('Forbidden');
  });
});

describe('carrier incidents', () => {
  it.each(['lost', 'damaged'] as const)('sends %s to arbitration on either leg without moving money', status => {
    for (const state of ['SHIPPED', 'IN_TRANSIT', 'RETURN_SHIPPED', 'RETURN_IN_TRANSIT'] as const) {
      const leg = state.startsWith('RETURN') ? 'return' : 'out';
      expect(transition(state, { type: 'CARRIER', actor: 'carrier', leg, status }, context()))
        .toMatchObject({ next: 'ARBITER', effects: [] });
    }
  });

  it('refunds only an outbound shipment returned to its sender', () => {
    const event = {type:'CARRIER', actor:'carrier', leg:'out', status:'returned_to_sender'} as const;
    for (const state of ['SHIPPED', 'IN_TRANSIT'] as const) {
      expect(transition(state, event, context())).toMatchObject({
        next:'REFUNDED', ctx:{goodsWith:'seller'}, effects:[{op:'REFUND',amount:15_000_000}],
      });
    }
    expect(() => transition('RETURN_IN_TRANSIT', {...event, leg:'return'}, context())).toThrow('IllegalTransition');
  });

  it('lets the buyer report non-delivery at the deadline only by an explicit action', () => {
    const ctx = context();
    const event = {type:'NOT_RECEIVED',actor:'buyer'} as const;
    expect(() => transition('IN_TRANSIT', event, {...ctx,deliveryDeadline:ctx.now+1})).toThrow('NotYet');
    expect(transition('IN_TRANSIT', event, {...ctx,deliveryDeadline:ctx.now}))
      .toMatchObject({next:'ARBITER',effects:[]});
  });
});
