// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ usePathname: () => '/giao-dich/moi', useRouter: () => ({ push: vi.fn() }) }));

import CreateDealPage from '../../app/giao-dich/moi/page';
import { AccountProvider } from '../../lib/client/useAccount';

afterEach(cleanup);

it('trang tạo giao dịch nằm trong khung sản phẩm để nút và nhãn có màu', async () => {
  render(<CreateDealPage />, { wrapper: AccountProvider });
  const form = await screen.findByRole('form', { name: 'Tạo giao dịch từ đoạn chat' });
  expect(form.closest('.dm-product')).not.toBeNull();
});
