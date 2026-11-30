// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

import Landing from '../../app/components/landing/Landing';

beforeEach(() => { sessionStorage.clear(); push.mockReset(); });
afterEach(cleanup);

describe('trang chủ cho người dùng', () => {
  it('có tiêu đề, nhãn Ví Demo, thanh tạo giao dịch, quy trình 5 bước và hỏi đáp', () => {
    render(<Landing />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Mua bán qua chat?');
    expect(screen.getAllByText(/VÍ DEMO/).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /Lập hợp đồng ký quỹ/ }).length).toBeGreaterThan(0);
    for (const step of ['Dán chat', 'Hai bên xác nhận', 'Khóa tiền', 'Giao và kiểm hàng', 'Kết quả']) {
      expect(screen.getAllByText(step).length).toBeGreaterThan(0);
    }
    expect(screen.getByText('Tiền trong DealMate có phải tiền thật không?')).toBeTruthy();
  });

  it('bấm lập hợp đồng khi chưa dán chat thì báo lỗi, không gọi API', () => {
    render(<Landing />);
    fireEvent.click(screen.getAllByRole('button', { name: /Lập hợp đồng ký quỹ/ })[0]);
    expect(screen.getAllByRole('alert')[0].textContent).toContain('dán đoạn chat');
    expect(push).not.toHaveBeenCalled();
  });

  it('chọn vai bên bán rồi thử nhanh: tạo giao dịch, nhớ vai, chuyển vào /app', async () => {
    render(<Landing />);
    fireEvent.click(screen.getAllByRole('radio', { name: 'Bên bán' })[0]);
    fireEvent.click(screen.getAllByRole('button', { name: 'Giao đúng hàng' })[0]);
    await waitFor(() => expect(push).toHaveBeenCalledWith('/app'));
    expect(sessionStorage.getItem('dealmate-deal-id')).toBeTruthy();
    expect(sessionStorage.getItem('dealmate-role')).toBe('seller');
  });
});
