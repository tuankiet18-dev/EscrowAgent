import { DEFAULT_SHIP_MS, DISPUTE_MS, INSPECT_MS, NOT_RECEIVED_AFTER_MS, PRICE_MAX, PRICE_MIN } from '../config';
import { ROLE_OF } from './roles';
import { DomainError } from './types';
import type { DealCtx, DealEvent, DealState, Effect } from './types';

interface Transition {
  next: DealState;
  effects: Effect[];
  ctx: DealCtx;
}

export function transition(state: DealState, ev: DealEvent, ctx: DealCtx): Transition {
  if (!['buyer', 'seller', 'carrier', 'arbiter', 'system'].includes(ev.actor) || !Object.hasOwn(ROLE_OF, ev.type)) {
    throw new DomainError('IllegalTransition');
  }
  if (['RELEASED', 'REFUNDED', 'CANCELLED', 'PARTIAL_RELEASE'].includes(state)) {
    throw new DomainError('IllegalTransition');
  }
  if (!ROLE_OF[ev.type].includes(ev.actor)) throw new DomainError('Forbidden');

  function move(next: DealState, changes: Partial<DealCtx> = {}, effects: Effect[] = []): Transition {
    return { next, ctx: { ...ctx, ...changes }, effects };
  }

  if (state === 'DRAFT' || state === 'AWAITING_FUNDS') {
    if (ev.type === 'DECLINE' || ev.type === 'CANCEL') return move('CANCELLED');
  }
  if ((state === 'LOCKED' || state === 'SHIPPED') && ev.type === 'CANCEL_LATE') {
    if (ctx.shipDeadline === null || ctx.now <= ctx.shipDeadline) throw new DomainError('NotYet');
    return move('REFUNDED', {}, [{ op: 'REFUND', amount: ctx.price }]);
  }
  if (state === 'DRAFT' && ev.type === 'EDIT_TERMS') {
    return move('DRAFT', { termsVersion: ctx.termsVersion + 1, confirmed: { buyer: false, seller: false } });
  }
  if (state === 'DRAFT' && ev.type === 'CONFIRM') {
    if (ev.party !== ev.actor) throw new DomainError('Forbidden');
    if (ev.termsVersion !== ctx.termsVersion) throw new DomainError('StaleTerms');
    validatePrice(ctx.price);
    const confirmed = { ...ctx.confirmed, [ev.party]: true };
    return move(confirmed.buyer && confirmed.seller ? 'AWAITING_FUNDS' : 'DRAFT', { confirmed });
  }
  if (state === 'AWAITING_FUNDS' && ev.type === 'FUND') {
    validatePrice(ctx.price);
    if (ctx.buyerBalance < ctx.price) throw new DomainError('InsufficientFunds');
    return move('LOCKED', { shipDeadline: ctx.agreedDeadline ?? ctx.now + DEFAULT_SHIP_MS, goodsWith: 'seller' },
      [{ op: 'LOCK', amount: ctx.price }]);
  }
  if (state === 'LOCKED' && ev.type === 'SHIP_EVIDENCE') return move('SHIPPED', { goodsWith: 'seller' });
  if (ev.type === 'CARRIER' && ev.leg === 'out') {
    if (state === 'SHIPPED' && ev.status === 'picked') {
      return move('IN_TRANSIT', { goodsWith: 'carrier', deliveryDeadline: ctx.now + NOT_RECEIVED_AFTER_MS });
    }
    if (state === 'IN_TRANSIT' && (ev.status === 'delivering' || ev.status === 'failed')) return move(state);
  }
  if (state === 'IN_TRANSIT' && (ev.type === 'RECEIVE' ||
      (ev.type === 'CARRIER' && ev.leg === 'out' && ev.status === 'delivered'))) {
    return move('INSPECTION', { goodsWith: 'buyer', inspectionDeadline: ctx.now + INSPECT_MS });
  }
  if (state === 'INSPECTION' && ev.type === 'INSPECT_RESULT') {
    if (ev.failedKeys.length && !ev.buyerAccepts) return move('DISPUTED', { disputeDeadline: ctx.now + DISPUTE_MS });
    return move('RELEASED', {}, [{ op: 'RELEASE', amount: ctx.price }]);
  }
  if (ev.type === 'TICK') {
    if (state === 'INSPECTION') {
      if (ctx.inspectionDeadline === null || ctx.now < ctx.inspectionDeadline) throw new DomainError('NotYet');
      if (ctx.inspect.hasOpenIssue || ctx.inspect.idMismatch) return move('ARBITER');
      return move('RELEASED', {}, [{ op: 'RELEASE', amount: ctx.price }]);
    }
    if (['DRAFT', 'AWAITING_FUNDS', 'LOCKED', 'SHIPPED', 'IN_TRANSIT', 'RETURN_IN_TRANSIT', 'ARBITER'].includes(state)) {
      throw new DomainError('NotYet');
    }
  }
  throw new DomainError('IllegalTransition');
}

function validatePrice(amount: number) {
  if (!Number.isSafeInteger(amount) || amount < PRICE_MIN || amount > PRICE_MAX) throw new DomainError('InvalidAmount');
}
