// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.fn();
vi.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => ({ push }) }));

import { AccountProvider } from '../../lib/client/useAccount';
import { ApiException, getApi } from '../../lib/client/api';
import Landing from '../../app/components/landing/Landing';

beforeEach(() => { sessionStorage.clear(); localStorage.clear(); push.mockReset(); window.history.replaceState(null, '', '/'); });

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function openComposer() {
  fireEvent.click(screen.getByRole('button', {name: 'Tạo giao dịch'}));
}

describe('trang chủ cho người dùng', () => {
  it('links the product screens and keeps the creation form accessible', () => {
    render(<Landing />, { wrapper: AccountProvider });
    expect(screen.getByRole('heading', {level: 1}).textContent).toBe('Giao dịch an tâm, kết nối xứng tầm.');
    expect(screen.getByText('Từ lời hẹn trong đoạn chat đến món hàng trên tay. Chốt cam kết, giữ tiền và kiểm hàng cùng DealMate.')).toBeTruthy();
    expect(screen.getByRole('link', {name: 'Ví giữ hộ'}).getAttribute('href')).toBe('/vi');
    expect(screen.getByRole('link', {name: 'Mở giao dịch của tôi'}).getAttribute('href')).toBe('/giao-dich');
    const method = screen.getByRole('link', {name: 'Cách hoạt động'});
    expect(document.querySelector(method.getAttribute('href')!)?.tagName).toBe('SECTION');
    expect(screen.getByRole('link', {name:'Hỏi đáp'}).getAttribute('href')).toBe('/#hoi-dap');
    expect(screen.queryByText(/VÍ DEMO/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', {name: 'Kiểm hàng'}));
    expect(screen.getByRole('button', {name: 'Kiểm hàng'}).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Người mua kiểm hàng')).toBeTruthy();
    expect(screen.getByText('Thiếu một phụ kiện')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
    openComposer();
    expect(document.activeElement).toBe(screen.getByLabelText('Đoạn chat mua bán'));
    expect(screen.getByRole('button', {name: 'Phân tích và lập cam kết'})).toBeTruthy();
    expect(screen.getByText('AI hỗ trợ phần nào?')).toBeTruthy();
    expect(screen.queryByRole('button', {name: 'Thu gọn'})).toBeNull();
    const create = screen.getByRole('button', {name: 'Tạo giao dịch'});
    create.focus();
    fireEvent.click(create);
    expect(document.activeElement).toBe(screen.getByLabelText('Đoạn chat mua bán'));
    fireEvent.click(screen.getByRole('button', {name: 'Đóng biểu mẫu'}));
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(document.activeElement).toBe(create);
  });

  it('minh họa hai kết quả giữ hộ và cho dừng hoặc tiếp tục chuyển động', () => {
    const create = vi.spyOn(getApi(), 'createDealAs');
    render(<Landing />, { wrapper: AccountProvider });
    expect(screen.getByRole('img', {name:/Máy ảnh, máy tính/})).toBeTruthy();
    const caption = screen.getByRole('region', {name:'Khoản tiền đi đâu?'});
    const journey = within(caption);
    const flow = journey.getByRole('list', {name:'Luồng giữ hộ'});
    expect(within(flow).getAllByRole('listitem').map(item => item.textContent)).toEqual(['Người mua', 'Ví giữ hộ', 'Người bán']);
    fireEvent.click(journey.getByRole('button', {name:'Báo hàng không đúng'}));
    expect(caption.getAttribute('data-outcome')).toBe('hold');
    expect(journey.getByText('Tiền tiếp tục được giữ hộ')).toBeTruthy();
    fireEvent.click(journey.getByRole('button', {name:'Đủ điều kiện'}));
    expect(caption.getAttribute('data-outcome')).toBe('release');
    expect(caption?.getAttribute('data-paused')).toBe('false');
    fireEvent.click(journey.getByRole('button', {name:'Tạm dừng chuyển động'}));
    expect(caption?.getAttribute('data-paused')).toBe('true');
    fireEvent.click(journey.getByRole('button', {name:'Tiếp tục chuyển động'}));
    expect(caption?.getAttribute('data-paused')).toBe('false');
    expect(create).not.toHaveBeenCalled();
  });

  it('cho xem câu chat gốc, cam kết và cảnh báo mẫu ngay trên trang chủ', () => {
    const create = vi.spyOn(getApi(), 'createDealAs');
    render(<Landing />, { wrapper: AccountProvider });
    const example = within(screen.getByRole('region', {name:'AI đọc gì từ đoạn chat?'}));
    const source = within(example.getByRole('region', {name:'Đoạn chat gốc'}));
    const result = within(example.getByRole('region', {name:'Cam kết từ chat'}));
    expect(source.getByText('kèm dây đeo và sạc').getAttribute('data-highlight')).toBe('true');
    fireEvent.click(result.getByRole('button', {name:/Giá giao dịch/}));
    expect(source.getByText('giá 1,2 triệu').getAttribute('data-highlight')).toBe('true');
    fireEvent.click(result.getByRole('button', {name:/Yêu cầu chuyển cọc trước/}));
    expect(source.getByText(/chuyển cọc trước 200 nghìn/).getAttribute('data-highlight')).toBe('true');
    expect(result.getByText('Phụ kiện')).toBeTruthy();
    expect(create).not.toHaveBeenCalled();
  });

  it('gửi đoạn chat mẫu qua luồng AI sau khi người dùng xác nhận', async () => {
    const create = vi.spyOn(getApi(), 'createDealAs').mockRejectedValueOnce(new ApiException(503, 'AiUnavailable', 'AI đang bận. Hãy thử lại.'));
    render(<Landing />, { wrapper: AccountProvider });
    openComposer();
    const form = within(screen.getByRole('form', {name:'Tạo giao dịch từ đoạn chat'}));
    fireEvent.click(await form.findByText('Chat mẫu và hồ sơ có sẵn'));
    fireEvent.click(await form.findByRole('button', {name:'Điền chat mẫu cho AI'}));
    const chat = (form.getByRole('textbox') as HTMLTextAreaElement).value;
    expect(chat).toContain('chuyển cọc trước 200 nghìn');
    expect(create).not.toHaveBeenCalled();
    fireEvent.click(form.getByRole('button', {name:'Phân tích và lập cam kết'}));
    expect(create).toHaveBeenCalledWith({chat}, 'buyer');
    expect((await form.findByRole('alert')).textContent).toContain('AI đang bận');
  });

  it('dán văn bản ở vị trí đang chọn và giữ đoạn chat khi bị chặn quyền', async () => {
    const readText = vi.fn().mockResolvedValueOnce('90%').mockRejectedValueOnce(new Error('Clipboard blocked'));
    const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', {configurable:true, value:{readText}});
    try {
      render(<Landing />, { wrapper: AccountProvider });
      openComposer();
      const form = within(screen.getByRole('form', {name:'Tạo giao dịch từ đoạn chat'}));
      const input = form.getByRole('textbox') as HTMLTextAreaElement;
      fireEvent.change(input, {target:{value:'Pin 80% · 256 GB'}});
      input.setSelectionRange(4, 7);
      const paste = form.getByRole('button', {name:'Dán'});
      fireEvent.click(paste);
      await waitFor(() => expect(input.value).toBe('Pin 90% · 256 GB'));
      fireEvent.click(paste);
      expect((await form.findByRole('status')).textContent).toContain('dán trực tiếp');
      expect(input.value).toBe('Pin 90% · 256 GB');
      expect(document.activeElement).toBe(input);
    } finally {
      if (original) Object.defineProperty(navigator, 'clipboard', original);
      else Reflect.deleteProperty(navigator, 'clipboard');
    }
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
    fireEvent.click(screen.getByRole('button', { name: 'Phân tích và lập cam kết' }));
    expect(screen.getAllByRole('alert')[0].textContent).toContain('dán đoạn chat');
    expect(push).not.toHaveBeenCalled();
  });

  it('bản dùng thử bật sẵn lối tắt ở mọi tab (một link duy nhất); ?judge=0 hoặc biến môi trường tắt được', async () => {
    render(<Landing />, { wrapper: AccountProvider });
    openComposer();
    fireEvent.click(await screen.findByText('Chat mẫu và hồ sơ có sẵn'));
    expect((await screen.findAllByRole('button', { name: 'Hàng đúng' })).length).toBeGreaterThan(0);
    cleanup();
    window.history.replaceState(null, '', '/?judge=0');
    render(<Landing />, { wrapper: AccountProvider });
    openComposer();
    expect(screen.queryByRole('button', { name: 'Hàng đúng' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Điền chat mẫu cho AI' })).toBeNull();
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
    fireEvent.click(await screen.findByText('Chat mẫu và hồ sơ có sẵn'));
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
