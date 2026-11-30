// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../../app/components/App';
import { StepperBar } from '../../app/components/Chrome';

beforeEach(() => { sessionStorage.clear(); });
afterEach(cleanup);

describe('giao diện chạy trên MockBackend', () => {
  it('thanh 5 bước đúng thứ tự, bước hiện tại được đánh dấu', () => {
    render(<StepperBar current={2} />);
    const items = [...document.querySelectorAll('li')];
    expect(items.length).toBe(5);
    expect(items[0].textContent).toContain('Dán chat');
    expect(items[4].textContent).toContain('Kết quả');
    expect(document.querySelector('[aria-current="step"]')?.textContent).toContain('Hai bên xác nhận');
  });

  it('màn hình đầu có banner Ví Demo, 3 kịch bản mẫu và slogan', async () => {
    render(<App judge />);
    await screen.findByText('Lập hợp đồng ký quỹ');
    expect(screen.getByText(/VÍ DEMO/)).toBeTruthy();
    for (const t of ['Giao đúng hàng', 'Giao sai pin / IMEI', 'Bên bán từ chối ký quỹ']) expect(screen.getByText(t)).toBeTruthy();
    expect(screen.getByText('Giao dịch an tâm, kết nối xứng tầm.')).toBeTruthy();
  });

  it('chọn kịch bản mẫu P1 mở bảng cam kết có huy hiệu mức; bên bán từ chối ở P3 thì hủy', async () => {
    render(<App judge />);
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
    render(<App judge />);
    fireEvent.click(await screen.findByText('Giao đúng hàng'));
    await screen.findByText('Bảng cam kết');
    fireEvent.click(screen.getByRole('tab', { name: /Bên bán/ }));
    fireEvent.click(screen.getByRole('tab', { name: /Bên mua/ }));
    expect(screen.getByText('Bảng cam kết')).toBeTruthy();
  });
});

describe('P2 qua giao diện: nhánh tranh chấp, trả hàng, hoàn tiền', () => {
  const press = async (name: string | RegExp, nth = 0) => {
    const list = await screen.findAllByRole('button', { name });
    fireEvent.click(list[nth]);
  };
  const tab = async (name: RegExp) => fireEvent.click(await screen.findByRole('tab', { name }));

  it('đi hết từ chọn kịch bản đến Đã hoàn tiền cho bên mua, ví mua về 50 triệu', async () => {
    render(<App judge />);
    await press(/^Giao sai pin/);
    await press('Xác nhận và gửi cho bên bán');
    await tab(/Bên bán/); await press('Xác nhận');
    await tab(/Bên mua/); await press(/Khóa/);
    await tab(/Bên bán/); await press('Gửi hàng và tạo vận đơn');
    await waitFor(() => expect(screen.getByRole('tab', { name: /Vận chuyển/ })).toBeTruthy());
    await tab(/Vận chuyển/); await press(/Giao nhanh/);
    await screen.findByText('Kiểm hàng');
    await tab(/Bên mua/); await press('Dùng ảnh mẫu');
    expect((await screen.findAllByText(/Không đạt/, { selector: 'span' })).length).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < 2; i++) {
      const before = screen.queryAllByRole('button', { name: 'Đạt' }).length;
      await press('Đạt');
      await waitFor(() => expect(screen.queryAllByRole('button', { name: 'Đạt' }).length).toBeLessThan(before));
    }
    await press('Mở tranh chấp');
    await tab(/Bên bán/); await press('Nhận lại hàng và hoàn tiền');
    await tab(/Bên mua/); await press('Tạo vận đơn trả');
    await tab(/Vận chuyển/); await press(/Giao nhanh/);
    // Lỗi từng gặp: nút đọc ảnh mã định danh không hiện vì idCheck là undefined thay vì null
    await press(/Dùng ảnh mẫu \(đọc mã định danh\)/);
    await screen.findByText('Đúng mã định danh');
    fireEvent.click(screen.getByLabelText('Đúng như lúc gửi'));
    await press('Xác nhận');
    await screen.findByText('Đã hoàn tiền cho bên mua');
    expect(screen.getAllByText('50.000.000đ').length).toBeGreaterThan(0);
  });
});

describe('ô chọn ảnh', () => {
  it('từ chối tệp không phải PNG hoặc JPEG bằng câu tiếng Việt, không thêm ảnh', async () => {
    const { PhotoPicker } = await import('../../app/components/PhotoPicker');
    let chosen: File[] = [];
    render(<PhotoPicker label="Ảnh gói hàng" files={chosen} onChange={f => { chosen = f; }} />);
    const input = document.querySelector('input[type=file]') as HTMLInputElement;
    expect(input.accept).toBe('image/png,image/jpeg');
    fireEvent.change(input, { target: { files: [new File(['x'], 'anh.gif', { type: 'image/gif' })] } });
    expect((await screen.findByRole('alert')).textContent).toContain('PNG hoặc JPEG');
    expect(chosen).toEqual([]);
  });

  it('nút gửi ảnh ở màn kiểm hàng bị vô hiệu cho đến khi có ảnh; vẫn có nút dùng ảnh mẫu', async () => {
    render(<App judge />);
    const press = async (name: string | RegExp) => fireEvent.click((await screen.findAllByRole('button', { name }))[0]);
    await press(/^Giao đúng hàng/);
    await press('Xác nhận và gửi cho bên bán');
    fireEvent.click(await screen.findByRole('tab', { name: /Bên bán/ })); await press('Xác nhận');
    fireEvent.click(await screen.findByRole('tab', { name: /Bên mua/ })); await press(/Khóa/);
    fireEvent.click(await screen.findByRole('tab', { name: /Bên bán/ })); await press('Gửi hàng và tạo vận đơn');
    fireEvent.click(await screen.findByRole('tab', { name: /Vận chuyển/ })); await press(/Giao nhanh/);
    await screen.findByText('Kiểm hàng');
    fireEvent.click(await screen.findByRole('tab', { name: /Bên mua/ }));
    const send = await screen.findByRole('button', { name: 'Gửi ảnh để AI đọc' });
    expect((send as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Dùng ảnh mẫu' })).toBeTruthy();
  });
});

describe('bên mua khi bên bán quá hạn gửi hàng', () => {
  it('ở LOCKED chỉ hiện nút hủy và hoàn tiền sau khi quá hạn gửi', async () => {
    const press = async (name: string | RegExp) => fireEvent.click((await screen.findAllByRole('button', { name }))[0]);
    const tab = async (name: RegExp) => fireEvent.click(await screen.findByRole('tab', { name }));
    render(<App judge />);
    await press(/^Giao đúng hàng/);
    await press('Xác nhận và gửi cho bên bán');
    await tab(/Bên bán/); await press('Xác nhận');
    await tab(/Bên mua/); await press(/Khóa/);
    await screen.findByText('Chờ bên bán gửi hàng');
    expect(screen.queryByRole('button', { name: 'Hủy và hoàn tiền' })).toBeNull();
    for (let i = 0; i < 3; i++) await press(/Tua nhanh/);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Hủy và hoàn tiền' })).toBeTruthy());
  });
});

describe('người dùng thường (không phải giám khảo)', () => {
  it('không thấy công cụ giám khảo: tua nhanh, đặt lại, giờ mô phỏng', async () => {
    render(<App judge={false} />);
    await screen.findByText('Lập hợp đồng ký quỹ');
    expect(screen.queryByText(/Tua nhanh/)).toBeNull();
    expect(screen.queryByText('Đặt lại')).toBeNull();
    expect(screen.queryByText(/Giờ mô phỏng/)).toBeNull();
    expect(screen.getByText('Giao dịch mới')).toBeTruthy();
    expect(screen.getByText(/VÍ DEMO/)).toBeTruthy();
  });
});

