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

it('explains the allowed range for a settlement amount', async () => {
  const res = errorResponse(new InvalidSettlementAmount());
  const body = await res.json();
  expect(res.status).toBe(400);
  expect(body.message).toBe('Số tiền chia phải lớn hơn 0 và nhỏ hơn giá giao dịch.');
});
