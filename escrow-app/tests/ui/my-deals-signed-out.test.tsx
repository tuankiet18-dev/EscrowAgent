// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { api } = vi.hoisted(() => ({
  api: { accounts: true, mode: 'real', me: vi.fn(), myDeals: vi.fn(), getDeal: vi.fn() },
}));
vi.mock('next/navigation', () => ({ usePathname: () => '/giao-dich', useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../../lib/client/api', async importOriginal => ({ ...(await importOriginal<object>()), getApi: () => api }));

import MyDeals from '../../app/components/MyDeals';
import { AccountProvider } from '../../lib/client/useAccount';

beforeEach(() => { vi.resetAllMocks(); localStorage.clear(); api.me.mockResolvedValue(null); });
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

it.each([false, true])('chưa đăng nhập: mời đăng nhập, không hiện số dư 0đ như số thật (trang ví: %s)', async wallet => {
  vi.stubEnv('NEXT_PUBLIC_REQUIRE_LOGIN', '1');
  render(<MyDeals wallet={wallet} />, { wrapper: AccountProvider });
  expect(await screen.findByText(/Đăng nhập để xem giao dịch/)).toBeTruthy();
  expect(screen.queryByText('0đ')).toBeNull();
  expect(screen.queryByText(/Bạn chưa có giao dịch nào/)).toBeNull();
  expect(api.myDeals).not.toHaveBeenCalled();
});
