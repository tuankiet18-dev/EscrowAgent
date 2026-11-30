import { describe, expect, it } from 'vitest';
import { transition } from '../../lib/domain/machine';
import { ROLE_OF } from '../../lib/domain/roles';
import type { DealCtx, DealEvent } from '../../lib/domain/types';
import { DISPUTE_MS, INSPECT_MS, NOT_RECEIVED_AFTER_MS } from '../../lib/config';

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
