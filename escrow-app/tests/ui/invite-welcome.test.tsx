// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { InviteWelcome, showInviteWelcome, dismissInviteWelcome } from '../../app/components/invite-welcome';
import type { DealResponse } from '../../lib/api-types';

const deal = (over: object = {}) => ({
  dealId: 'd7', product: 'iPhone 15 Pro 256GB', price: 15_000_000, deadline: null, state: 'DRAFT',
  viewerRole: 'seller', creatorRole: 'buyer', confirmed: { buyer: true, seller: false },
  terms: [{ key: 'pin_toi_thieu_pct', value: '90', tier: 1 }], ...over,
}) as unknown as DealResponse;

beforeEach(() => sessionStorage.clear());
afterEach(cleanup);

it('shows only to the invited party of an unconfirmed draft that was not dismissed', () => {
  expect(showInviteWelcome(deal())).toBe(true);
  expect(showInviteWelcome(deal({ viewerRole: 'buyer', creatorRole: 'buyer' }))).toBe(false);
  expect(showInviteWelcome(deal({ creatorRole: undefined }))).toBe(false);
  expect(showInviteWelcome(deal({ state: 'FUNDED' }))).toBe(false);
  expect(showInviteWelcome(deal({ confirmed: { buyer: true, seller: true } }))).toBe(false);
  dismissInviteWelcome('d7');
  expect(showInviteWelcome(deal())).toBe(false);
});

it('welcomes the seller with the buyer as inviter, the summary and role steps', () => {
  render(<InviteWelcome deal={deal()} onContinue={vi.fn()} onDecline={vi.fn()} host="localhost" />);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Người mua mời bạn');
  expect(screen.getByText('iPhone 15 Pro 256GB')).toBeTruthy();
  expect(screen.getByText(/15\.000\.000đ/)).toBeTruthy();
  expect(screen.getByText(/Tham gia không mất phí/)).toBeTruthy();
  expect(screen.getByText(/Link này có đúng là/)).toBeTruthy();
});

it('addresses a buyer invited by a seller differently', () => {
  render(<InviteWelcome deal={deal({ viewerRole: 'buyer', creatorRole: 'seller' })} onContinue={vi.fn()} onDecline={vi.fn()} host="localhost" />);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Người bán mời bạn');
});

it('continue dismisses; decline is offered to the seller only', () => {
  const onContinue = vi.fn(), onDecline = vi.fn();
  const { unmount } = render(<InviteWelcome deal={deal()} onContinue={onContinue} onDecline={onDecline} host="localhost" />);
  fireEvent.click(screen.getByRole('button', { name: 'Xem cam kết' }));
  expect(onContinue).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Từ chối' }));
  expect(onDecline).toHaveBeenCalledTimes(1);
  unmount();
  render(<InviteWelcome deal={deal({ viewerRole: 'buyer', creatorRole: 'seller' })} onContinue={onContinue} onDecline={onDecline} host="localhost" />);
  expect(screen.queryByRole('button', { name: 'Từ chối' })).toBeNull();
});
