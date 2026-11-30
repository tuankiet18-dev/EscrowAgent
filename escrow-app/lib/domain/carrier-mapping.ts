import type { CarrierStatus } from './types';

// Reference tables for tests of a future carrier adapter.
export const GHN_MAP: Readonly<Partial<Record<string, CarrierStatus>>> = {
  picked: 'picked',
  delivering: 'delivering',
  delivered: 'delivered',
  delivery_fail: 'failed',
  lost: 'lost',
  damage: 'damaged',
  returned: 'returned_to_sender',
};

export const GHTK_MAP: Readonly<Partial<Record<number, CarrierStatus>>> = {
  3: 'picked',
  4: 'delivering',
  5: 'delivered',
  6: 'delivered',
  9: 'failed',
  10: 'failed',
  21: 'returned_to_sender',
};
