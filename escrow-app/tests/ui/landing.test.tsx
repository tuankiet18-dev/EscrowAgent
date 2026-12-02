// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.fn();
vi.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => ({ push }) }));

import { AccountProvider } from '../../lib/client/useAccount';
import Landing from '../../app/components/landing/Landing';

beforeEach(() => { sessionStorage.clear(); localStorage.clear(); push.mockReset(); window.history.replaceState(null, '', '/'); });

afterEach(cleanup);

function openComposer() {
  fireEvent.click(screen.getByRole('button', {name: 'Tạo giao dịch'}));
}

describe('trang chủ cho người dùng', () => {
  it('links the product screens and keeps the creation form accessible', () => {
    render(<Landing />, { wrapper: AccountProvider });
    expect(screen.getByRole('heading', {level: 1}).textContent).toBe('Giao dịch an tâm, kết nối xứng tầm.');
    expect(screen.getByRole('link', {name: 'Ví giữ hộ'}).getAttribute('href')).toBe('/vi');
    expect(screen.getByRole('link', {name: 'Mở giao dịch của tôi'}).getAttribute('href')).toBe('/giao-dich');
    const method = screen.getByRole('link', {name: 'Cách hoạt động'});
    expect(document.querySelector(method.getAttribute('href')!)?.tagName).toBe('SECTION');
    expect(screen.getByRole('link', {name:'Hỏi đáp'}).getAttribute('href')).toBe('/#hoi-dap');
    expect(screen.queryByText(/VÍ DEMO/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', {name: 'Kiểm hàng'}));
    expect(screen.getByRole('button', {name: 'Kiểm hàng'}).getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('textbox')).toBeNull();
    openComposer();
    expect(document.activeElement).toBe(screen.getByLabelText('Đoạn chat mua bán'));
    expect(screen.getByRole('button', {name: 'Tạo giao dịch an toàn'})).toBeTruthy();
    expect(screen.getByText('AI hỗ trợ phần nào?')).toBeTruthy();
  });

  it('reopens the composer with the saved chat and role after signing in', async () => {
    window.history.replaceState(null, '', '/#bat-dau');
    sessionStorage.setItem('dealmate-draft', JSON.stringify({chat:'Điện thoại 256 GB',role:'seller'}));
    render(<Landing />, {wrapper:AccountProvider});
    const input = await screen.findByRole('textbox') as HTMLTextAreaElement;
    expect(input.value).toBe('Điện thoại 256 GB');
    expect(screen.getByRole('radio', {name:'Người bán'}).getAttribute('aria-checked')).toBe('true');
    expect(sessionStorage.getItem('dealmate-draft')).toBeNull();
  });

  it('bấm lập hợp đồng khi chưa dán chat thì báo lỗi, không gọi API', () => {
    render(<Landing />, { wrapper: AccountProvider });
    openComposer();
    fireEvent.click(screen.getByRole('button', { name: 'Tạo giao dịch an toàn' }));
    expect(screen.getAllByRole('alert')[0].textContent).toContain('dán đoạn chat');
    expect(push).not.toHaveBeenCalled();
  });

  it('bản dùng thử bật sẵn lối tắt ở mọi tab (một link duy nhất); ?judge=0 hoặc biến môi trường tắt được', async () => {
    render(<Landing />, { wrapper: AccountProvider });
    openComposer();
    expect((await screen.findAllByRole('button', { name: 'Hàng đúng' })).length).toBeGreaterThan(0);
    cleanup();
    window.history.replaceState(null, '', '/?judge=0');
    render(<Landing />, { wrapper: AccountProvider });
    openComposer();
    expect(screen.queryByRole('button', { name: 'Hàng đúng' })).toBeNull();
    cleanup();
    sessionStorage.clear();
    window.history.replaceState(null, '', '/');
    vi.stubEnv('NEXT_PUBLIC_DEMO_SHORTCUTS', '0');
    render(<Landing />, { wrapper: AccountProvider });
    openComposer();
    expect(screen.queryByRole('button', { name: 'Hàng đúng' })).toBeNull();
    vi.unstubAllEnvs();
  });

  it('chọn vai người bán rồi xem thử: tạo giao dịch với đúng vai, lưu mã riêng, vào trang giao dịch', async () => {
    sessionStorage.setItem('dealmate-judge', '1');
    render(<Landing />, { wrapper: AccountProvider });
    openComposer();
    fireEvent.click(screen.getAllByRole('radio', { name: 'Người bán' })[0]);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Hàng đúng' }))[0]);
    const draft = await screen.findByRole('region', {name:'Cam kết vừa tạo'});
    expect(draft.textContent).toContain('iPhone 15 Pro');
    expect(draft.textContent).toContain('15.000.000đ');
    expect(draft.textContent).toContain('256GB');
    const path = within(draft).getByRole('link', {name:'Mở giao dịch'}).getAttribute('href')!;
    expect(path).toMatch(/^\/d\//);
    const id = path.replace('/d/', '');
    const ids = JSON.parse(localStorage.getItem('dealmate-identities-v1') ?? '{}');
    expect(ids[id].role).toBe('seller');
    expect(ids[id].token.length).toBeGreaterThan(16);
    expect(ids[id].invite.length).toBeGreaterThan(16);
  });
});
