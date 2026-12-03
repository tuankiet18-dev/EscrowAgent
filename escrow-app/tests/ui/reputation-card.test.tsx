// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { ReputationCard } from '../../app/components/reputation-card';

afterEach(cleanup);

it('shows the counts and the join month', () => {
  render(<ReputationCard who="seller" reputation={{ completed: 8, refunded: 1, split: 0, joined: '2026-11' }} />);
  expect(screen.getByText('Người bán trên DealMate')).toBeTruthy();
  expect(screen.getByText(/8 giao dịch hoàn tất/)).toBeTruthy();
  expect(screen.getByText(/1 hoàn tiền/)).toBeTruthy();
  expect(screen.getByText(/tham gia 11\/2026/)).toBeTruthy();
  expect(screen.getByText(/đếm từ các giao dịch đã kết thúc/)).toBeTruthy();
});

it('is neutral for a first deal: no alarm', () => {
  render(<ReputationCard who="buyer" reputation={{ completed: 0, refunded: 0, split: 0, joined: '2026-12' }} />);
  expect(screen.getByText('Giao dịch đầu tiên trên DealMate')).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('says there is no information when the other side has no account', () => {
  render(<ReputationCard who="seller" reputation={null} />);
  expect(screen.getByText(/Chưa có thông tin/)).toBeTruthy();
});
