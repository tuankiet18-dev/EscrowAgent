import { expect, it } from 'vitest';
import { InvalidSettlementAmount } from '../../lib/domain/machine';
import { DomainError } from '../../lib/domain/types';
import { errorResponse } from '../../lib/http';

it('tells the user the allowed price range and where to fix it', async () => {
  const res = errorResponse(new DomainError('InvalidAmount'));
  const body = await res.json();
  expect(res.status).toBe(422);
  expect(body.message).toContain('10.000');
  expect(body.message).toContain('50.000.000');
  expect(body.message).toContain('Sửa thỏa thuận');
});

it('keeps the short message for a settlement amount', async () => {
  const body = await errorResponse(new InvalidSettlementAmount()).json();
  expect(body.message).toBe('Số tiền không hợp lệ.');
});
