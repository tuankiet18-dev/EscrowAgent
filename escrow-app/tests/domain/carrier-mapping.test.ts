import { expect, it } from 'vitest';
import { GHN_MAP, GHTK_MAP } from '../../lib/domain/carrier-mapping';

it('maps official GHN statuses that affect the normalized shipment', () => {
  expect(GHN_MAP).toEqual({
    picked: 'picked',
    delivering: 'delivering',
    delivered: 'delivered',
    delivery_fail: 'failed',
    lost: 'lost',
    damage: 'damaged',
    returned: 'returned_to_sender',
  });
  for (const status of ['storing', 'sorting', 'transporting', 'waiting_to_return', 'return', 'returning']) {
    expect(GHN_MAP[status]).toBeUndefined();
  }
});

it('maps official GHTK statuses and ignores driver reports and compensation', () => {
  expect(GHTK_MAP).toEqual({
    3: 'picked',
    4: 'delivering',
    5: 'delivered',
    6: 'delivered',
    9: 'failed',
    10: 'failed',
    21: 'returned_to_sender',
  });
  for (const code of [13, 45, 123]) expect(GHTK_MAP[code]).toBeUndefined();
});
