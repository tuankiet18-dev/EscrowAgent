import type { Actor, DealEvent } from './types';

export const ROLE_OF: Record<DealEvent['type'], readonly Actor[]> = {
  CONFIRM: ['buyer', 'seller'],
  EDIT_TERMS: ['buyer', 'seller'],
  DECLINE: ['seller'],
  CANCEL: ['buyer'],
  FUND: ['buyer'],
  SHIP_EVIDENCE: ['seller'],
  CARRIER: ['carrier'],
  RECEIVE: ['buyer'],
  NOT_RECEIVED: ['buyer'],
  INSPECT_RESULT: ['buyer'],
  SELLER_REFUND: ['seller'],
  SELLER_DISCOUNT: ['seller'],
  SELLER_CONTEST: ['seller'],
  BUYER_DISCOUNT: ['buyer'],
  ARBITER_DECIDE: ['arbiter'],
  TICK: ['system'],
  CANCEL_LATE: ['buyer'],
  RETURN_SHIP: ['buyer'],
  RETURN_RECEIVED: ['seller'],
};
