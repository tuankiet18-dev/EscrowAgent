// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ usePathname: () => '/d/d9', useRouter: () => ({ push: vi.fn() }) }));

import { InvitePanel } from '../../app/components/DealPage';
import { saveIdentity } from '../../lib/client/identity';
import type { DealResponse } from '../../lib/api-types';

const deal = {
  dealId: 'd9', product: 'iPhone 15 Pro 256GB', price: 15_000_000, deadline: null,
  terms: [{ key: 'pin_toi_thieu_pct', value: '90', tier: 1 }],
} as unknown as DealResponse;

beforeEach(() => { sessionStorage.clear(); localStorage.clear(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('sao chép tin mời có tóm tắt cam kết và link riêng của bên kia', async () => {
  saveIdentity('d9', { token: 'ma-nguoi-mua-1', role: 'buyer', invite: 'ma-moi-nguoi-ban' });
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  render(<InvitePanel id="d9" other="seller" joined={false} run={vi.fn()} error={null} deal={deal} />);
  fireEvent.click(screen.getByRole('button', { name: /Sao chép tin mời/ }));
  await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
  const text = String(writeText.mock.calls[0][0]);
  expect(text).toContain('iPhone 15 Pro 256GB');
  expect(text).toContain('15.000.000đ');
  expect(text).toContain('Pin từ (%): 90');
  expect(text).toContain('/d/d9#t=ma-moi-nguoi-ban');
  expect(await screen.findByText('Đã sao chép tin mời')).toBeTruthy();
});

it('không còn link mời trong trình duyệt thì không có nút sao chép tin', () => {
  render(<InvitePanel id="d9" other="seller" joined={false} run={vi.fn()} error={null} deal={deal} />);
  expect(screen.queryByRole('button', { name: /Sao chép tin mời/ })).toBeNull();
  expect(screen.getByText(/không còn giữ link mời/)).toBeTruthy();
});
