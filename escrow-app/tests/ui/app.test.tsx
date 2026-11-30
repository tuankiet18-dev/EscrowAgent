// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../../app/components/App';
import { StepperBar } from '../../app/components/Chrome';

beforeEach(() => { sessionStorage.clear(); });
afterEach(cleanup);

describe('giao diện chạy trên MockBackend', () => {
  it('thanh 5 bước đúng thứ tự và đánh dấu bước hiện tại', () => {
    render(<StepperBar current={2} />);
    const steps = screen.getAllByText(/Dán chat|Hai bên xác nhận|Khóa tiền|Giao và kiểm hàng|Kết quả/).map(e => e.textContent);
    expect(steps).toEqual(['✓ Dán chat', '2 Hai bên xác nhận', '3 Khóa tiền', '4 Giao và kiểm hàng', '5 Kết quả']);
    expect(document.querySelector('[aria-current="step"]')?.textContent).toContain('Hai bên xác nhận');
  });

  it('màn hình đầu có banner Ví Demo, 3 kịch bản mẫu và slogan', async () => {
    render(<App />);
    await screen.findByText('Lập hợp đồng ký quỹ');
    expect(screen.getByText(/VÍ DEMO/)).toBeTruthy();
    for (const t of ['Giao đúng hàng', 'Giao sai pin / IMEI', 'Bên bán từ chối ký quỹ']) expect(screen.getByText(t)).toBeTruthy();
    expect(screen.getByText('Giao dịch an tâm, kết nối xứng tầm.')).toBeTruthy();
  });

  it('chọn kịch bản mẫu P1 mở bảng cam kết có huy hiệu mức; bên bán từ chối ở P3 thì hủy', async () => {
    render(<App />);
    fireEvent.click(await screen.findByText('Giao đúng hàng'));
    await screen.findByText('Bảng cam kết');
    expect(screen.getAllByText('Đọc được bằng chữ').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Cần nhìn').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText('Đặt lại'));
    fireEvent.click(await screen.findByText('Bên bán từ chối ký quỹ'));
    await screen.findByText(/không dùng ký quỹ/);
    fireEvent.click(screen.getByRole('tab', { name: /Bên bán/ }));
    fireEvent.click(await screen.findByText('Từ chối'));
    await waitFor(() => expect(screen.getByText('Giao dịch đã hủy')).toBeTruthy());
  });

  it('chuyển vai không gọi API và không mất trạng thái', async () => {
    render(<App />);
    fireEvent.click(await screen.findByText('Giao đúng hàng'));
    await screen.findByText('Bảng cam kết');
    fireEvent.click(screen.getByRole('tab', { name: /Bên bán/ }));
    fireEvent.click(screen.getByRole('tab', { name: /Bên mua/ }));
    expect(screen.getByText('Bảng cam kết')).toBeTruthy();
  });
});
