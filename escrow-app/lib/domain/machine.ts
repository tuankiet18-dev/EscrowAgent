import {
  DEFAULT_SHIP_MS, DISPUTE_MS, INSPECT_MS, NOT_RECEIVED_AFTER_MS, OFFER_MS,
  PRICE_MAX, PRICE_MIN, RETURN_MS, RETURN_RECEIVE_MS,
} from '../config';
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

  function startReturn(at: number) {
    return move('RETURNING', { returnDeadline: at + RETURN_MS });
  }

  function release() {
    return move('RELEASED', {}, [{ op: 'RELEASE', amount: ctx.price }]);
  }

  function refund() {
    return move('REFUNDED', {}, [{ op: 'REFUND', amount: ctx.price }]);
  }

  function split(toBuyer: number | null) {
    validatePartialAmount(toBuyer, ctx.price);
    return move('PARTIAL_RELEASE', {}, [{ op: 'SPLIT', toBuyer, toSeller: ctx.price - toBuyer }]);
  }

  function requireDue(deadline: number | null): number {
    if (deadline === null || ctx.now < deadline) throw new DomainError('NotYet');
    return deadline;
  }

  if (state === 'DRAFT' || state === 'AWAITING_FUNDS') {
    if (ev.type === 'DECLINE' || ev.type === 'CANCEL') return move('CANCELLED');
  }
  if ((state === 'LOCKED' || state === 'SHIPPED') && ev.type === 'CANCEL_LATE') {
    if (ctx.shipDeadline === null || ctx.now <= ctx.shipDeadline) throw new DomainError('NotYet');
    return refund();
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
  if (state === 'IN_TRANSIT' && ev.type === 'NOT_RECEIVED') {
    requireDue(ctx.deliveryDeadline);
    return move('ARBITER');
  }
  if (ev.type === 'CARRIER' && ev.leg === 'out') {
    if (state === 'SHIPPED' || state === 'IN_TRANSIT') {
      if (ev.status === 'lost' || ev.status === 'damaged') return move('ARBITER');
      if (ev.status === 'returned_to_sender') {
        return move('REFUNDED', { goodsWith: 'seller' }, [{ op: 'REFUND', amount: ctx.price }]);
      }
    }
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
    return release();
  }
  if (state === 'DISPUTED') {
    if (ev.type === 'SELLER_REFUND') return startReturn(ctx.now);
    if (ev.type === 'SELLER_CONTEST') return move('ARBITER');
    if (ev.type === 'SELLER_DISCOUNT') {
      validatePartialAmount(ev.amount, ctx.price);
      return move('DISCOUNT_OFFERED', { discountOffer: ev.amount, offerDeadline: ctx.now + OFFER_MS });
    }
  }
  if (state === 'DISCOUNT_OFFERED' && ev.type === 'BUYER_DISCOUNT') {
    return ev.accept ? split(ctx.discountOffer) : move('ARBITER');
  }
  if (state === 'RETURNING' && ev.type === 'RETURN_SHIP') return move('RETURN_SHIPPED');
  if (ev.type === 'CARRIER' && ev.leg === 'return') {
    if ((state === 'RETURN_SHIPPED' || state === 'RETURN_IN_TRANSIT') &&
        (ev.status === 'lost' || ev.status === 'damaged')) return move('ARBITER');
    if (state === 'RETURN_SHIPPED' && ev.status === 'picked') {
      return move('RETURN_IN_TRANSIT', { goodsWith: 'carrier' });
    }
    if (state === 'RETURN_IN_TRANSIT') {
      if (ev.status === 'delivering' || ev.status === 'failed') return move(state);
      if (ev.status === 'delivered') {
        return move('RETURN_DELIVERED', { goodsWith: 'seller', returnReceiveDeadline: ctx.now + RETURN_RECEIVE_MS });
      }
    }
  }
  if (state === 'RETURN_DELIVERED' && ev.type === 'RETURN_RECEIVED') {
    if (ev.match && !ev.damaged) return refund();
    if (!ev.note?.trim()) throw new DomainError('MissingNote');
    return move('ARBITER');
  }
  if (state === 'ARBITER' && ev.type === 'ARBITER_DECIDE') {
    if (!ev.reason?.trim()) throw new DomainError('MissingNote');
    if (ev.outcome === 'release') return release();
    if (ev.outcome === 'refund') return ctx.goodsWith === 'buyer' ? startReturn(ctx.now) : refund();
    return split(ev.outcome.split);
  }
  if (ev.type === 'TICK') {
    switch (state) {
      case 'INSPECTION':
        requireDue(ctx.inspectionDeadline);
        return ctx.inspect.hasOpenIssue || ctx.inspect.idMismatch ? move('ARBITER') : release();
      case 'DISPUTED':
        return startReturn(requireDue(ctx.disputeDeadline));
      case 'DISCOUNT_OFFERED':
        requireDue(ctx.offerDeadline);
        return split(ctx.discountOffer);
      case 'RETURNING':
      case 'RETURN_SHIPPED':
        requireDue(ctx.returnDeadline);
        return release();
      case 'RETURN_DELIVERED':
        requireDue(ctx.returnReceiveDeadline);
        return refund();
      case 'DRAFT':
      case 'AWAITING_FUNDS':
      case 'LOCKED':
      case 'SHIPPED':
      case 'IN_TRANSIT':
      case 'RETURN_IN_TRANSIT':
      case 'ARBITER':
        throw new DomainError('NotYet');
    }
  }
  throw new DomainError('IllegalTransition');
}

function validatePrice(amount: number) {
  if (!Number.isSafeInteger(amount) || amount < PRICE_MIN || amount > PRICE_MAX) throw new DomainError('InvalidAmount');
}

export class InvalidSettlementAmount extends DomainError {
  constructor() { super('InvalidAmount'); }
}

function validatePartialAmount(amount: number | null, price: number): asserts amount is number {
  if (amount === null || !Number.isSafeInteger(amount) || amount <= 0 || amount >= price) throw new InvalidSettlementAmount();
}
