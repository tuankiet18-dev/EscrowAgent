// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../../app/components/App';
import { StepperBar } from '../../app/components/Chrome';

beforeEach(() => { sessionStorage.clear(); localStorage.clear(); });
afterEach(cleanup);

describe('giao diện chạy trên MockBackend', () => {
  it('thanh 5 bước đúng thứ tự, bước hiện tại được đánh dấu', () => {
    render(<StepperBar current={2} />);
    const items = [...document.querySelectorAll('li')];
    expect(items.length).toBe(5);
    expect(items[0].textContent).toContain('Dán chat');
    expect(items[4].textContent).toContain('Hoàn tất');
    expect(document.querySelector('[aria-current="step"]')?.textContent).toContain('Hai bên đồng ý');
  });

  it('màn hình đầu không còn dải Ví Demo, có 3 kịch bản mẫu và slogan', async () => {
    render(<App judge />);
    await screen.findByText('Tạo giao dịch an toàn');
    expect(screen.queryByText(/VÍ DEMO/)).toBeNull();
    for (const t of ['Hàng đúng', 'Hàng sai', 'Người bán không đồng ý']) expect(screen.getByText(t)).toBeTruthy();
    expect(screen.getByText('Giao dịch an tâm, kết nối xứng tầm.')).toBeTruthy();
  });

  it('chọn kịch bản mẫu P1 mở thỏa thuận có huy hiệu mức; người bán từ chối ở P3 thì hủy', async () => {
    render(<App judge />);
    fireEvent.click(await screen.findByText('Hàng đúng'));
    await screen.findByText('Thỏa thuận mua bán');
    expect(screen.getAllByText('Tự kiểm bằng ảnh').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Bạn tự xem').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText('Đặt lại'));
    fireEvent.click(await screen.findByText('Người bán không đồng ý'));
    await screen.findByText(/không dùng ký quỹ/);
    fireEvent.click(screen.getByRole('tab', { name: /Người bán/ }));
    fireEvent.click(await screen.findByText('Từ chối'));
    await waitFor(() => expect(screen.getByText('Giao dịch đã hủy')).toBeTruthy());
  });

  it('cam kết cho thấy câu chat làm căn cứ; chat có dấu hiệu lừa đảo thì cảnh báo trước khi đặt tiền', async () => {
    render(<App judge />);
    fireEvent.click(await screen.findByText('Hàng đúng'));
    await screen.findByText('Thỏa thuận mua bán');
    expect(screen.getByText('“pin trên 90”')).toBeTruthy();
    expect(screen.getAllByText(/Trích từ chat/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText('Đặt lại'));
    fireEvent.click(await screen.findByText('Người bán không đồng ý'));
    await screen.findByText('Cảnh báo trước khi đặt tiền');
    expect(screen.getByText('Hối thúc, ép quyết nhanh')).toBeTruthy();
    expect(screen.getByText('“5 phút nữa bán cho người khác”')).toBeTruthy();
  });

  it('chuyển vai không gọi API và không mất trạng thái', async () => {
    render(<App judge />);
    fireEvent.click(await screen.findByText('Hàng đúng'));
    await screen.findByText('Thỏa thuận mua bán');
    fireEvent.click(screen.getByRole('tab', { name: /Người bán/ }));
    fireEvent.click(screen.getByRole('tab', { name: /Người mua/ }));
    expect(screen.getByText('Thỏa thuận mua bán')).toBeTruthy();
  });
});

describe('P2 qua giao diện: nhánh tranh chấp, trả hàng, hoàn tiền', () => {
  const press = async (name: string | RegExp, nth = 0) => {
    const list = await screen.findAllByRole('button', { name });
    fireEvent.click(list[nth]);
  };
  const tab = async (name: RegExp) => fireEvent.click(await screen.findByRole('tab', { name }));

  it('chỉ còn mục chờ người mua xác nhận thì không nói "chưa đạt"', async () => {
    render(<App judge />);
    await press(/^Hàng đúng/);
    await press('Đồng ý và gửi cho người bán');
    await tab(/Người bán/); await press('Đồng ý');
    await tab(/Người mua/); await press(/giữ hộ/);
    await tab(/Người bán/); await press('Gửi hàng và tạo vận đơn');
    await waitFor(() => expect(screen.getByRole('tab', { name: /Vận chuyển/ })).toBeTruthy());
    await tab(/Vận chuyển/); await press(/Giao nhanh/);
    await screen.findByText('Kiểm hàng', {}, { timeout: 5000 });
    await tab(/Người mua/); await press('Dùng ảnh mẫu');
    await screen.findByText(/Còn mục cần bạn xác nhận/);
    expect(screen.queryByText(/Còn mục chưa đạt/)).toBeNull();
  });

  it('đang ghi lý do "Không đạt" cho một mục thì không chấm lẫn sang mục khác (không mất lựa chọn đầu)', async () => {
    render(<App judge />);
    await press(/^Hàng sai/);
    await press('Đồng ý và gửi cho người bán');
    await tab(/Người bán/); await press('Đồng ý');
    await tab(/Người mua/); await press(/giữ hộ/);
    await tab(/Người bán/); await press('Gửi hàng và tạo vận đơn');
    await waitFor(() => expect(screen.getByRole('tab', { name: /Vận chuyển/ })).toBeTruthy());
    await tab(/Vận chuyển/); await press(/Giao nhanh/);
    await screen.findByText('Kiểm hàng', {}, { timeout: 5000 });
    await tab(/Người mua/); await press('Dùng ảnh mẫu');
    await screen.findAllByRole('button', { name: 'Không đạt' });
    await press('Không đạt');
    await screen.findByText(/Lý do "Không đạt" cho/);
    const buttons = screen.getAllByRole('button', { name: 'Không đạt' }) as HTMLButtonElement[];
    expect(buttons.filter(b => !b.disabled)).toHaveLength(1);
    expect(buttons.filter(b => b.disabled).length).toBeGreaterThan(0);
    expect(screen.getByText(/Lưu hoặc hủy mục đang ghi lý do/)).toBeTruthy();
  });

  it('đi hết từ chọn kịch bản đến Người mua đã được hoàn tiền, ví mua về 50 triệu', async () => {
    render(<App judge />);
    await press(/^Hàng sai/);
    await press('Đồng ý và gửi cho người bán');
    await tab(/Người bán/); await press('Đồng ý');
    await tab(/Người mua/); await press(/giữ hộ/);
    await tab(/Người bán/); await press('Gửi hàng và tạo vận đơn');
    await waitFor(() => expect(screen.getByRole('tab', { name: /Vận chuyển/ })).toBeTruthy());
    await tab(/Vận chuyển/); await press(/Giao nhanh/);
    await screen.findByText('Kiểm hàng', {}, { timeout: 5000 });
    await tab(/Người mua/); await press('Dùng ảnh mẫu');
    expect((await screen.findAllByText(/Không đạt/, { selector: 'span' })).length).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < 2; i++) {
      const before = screen.queryAllByRole('button', { name: 'Đạt' }).length;
      await press('Đạt');
      await waitFor(() => expect(screen.queryAllByRole('button', { name: 'Đạt' }).length).toBeLessThan(before));
    }
    await press('Báo hàng không đúng');
    await tab(/Người bán/); await press('Nhận lại hàng và hoàn tiền');
    await tab(/Người mua/); await press('Tạo vận đơn trả');
    await tab(/Vận chuyển/); await press(/Giao nhanh/);
    // Lỗi từng gặp: nút đọc ảnh mã định danh không hiện vì idCheck là undefined thay vì null
    await press(/Dùng ảnh mẫu \(đọc mã định danh\)/);
    await screen.findByText('Đúng mã định danh');
    fireEvent.click(screen.getByLabelText('Đúng như lúc gửi'));
    await press('Xác nhận');
    await screen.findByText('Người mua đã được hoàn tiền');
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
    await press(/^Hàng đúng/);
    await press('Đồng ý và gửi cho người bán');
    fireEvent.click(await screen.findByRole('tab', { name: /Người bán/ })); await press('Đồng ý');
    fireEvent.click(await screen.findByRole('tab', { name: /Người mua/ })); await press(/giữ hộ/);
    fireEvent.click(await screen.findByRole('tab', { name: /Người bán/ })); await press('Gửi hàng và tạo vận đơn');
    fireEvent.click(await screen.findByRole('tab', { name: /Vận chuyển/ })); await press(/Giao nhanh/);
    await screen.findByText('Kiểm hàng', {}, { timeout: 5000 });
    fireEvent.click(await screen.findByRole('tab', { name: /Người mua/ }));
    const send = await screen.findByRole('button', { name: 'Gửi ảnh kiểm hàng' });
    expect((send as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Dùng ảnh mẫu' })).toBeTruthy();
  });
});

describe('người mua khi người bán quá hạn gửi hàng', () => {
  it('ở LOCKED chỉ hiện nút hủy và hoàn tiền sau khi quá hạn gửi', async () => {
    const press = async (name: string | RegExp) => fireEvent.click((await screen.findAllByRole('button', { name }))[0]);
    const tab = async (name: RegExp) => fireEvent.click(await screen.findByRole('tab', { name }));
    render(<App judge />);
    await press(/^Hàng đúng/);
    await press('Đồng ý và gửi cho người bán');
    await tab(/Người bán/); await press('Đồng ý');
    await tab(/Người mua/); await press(/giữ hộ/);
    await screen.findByText('Chờ người bán gửi hàng');
    expect(screen.queryByRole('button', { name: 'Hủy và hoàn tiền' })).toBeNull();
    for (let i = 0; i < 3; i++) await press(/Tua nhanh/);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Hủy và hoàn tiền' })).toBeTruthy());
  });
});

describe('người dùng thường (không phải giám khảo)', () => {
  it('không thấy công cụ giám khảo: tua nhanh, đặt lại, giờ mô phỏng', async () => {
    render(<App judge={false} />);
    await screen.findByText('Tạo giao dịch an toàn');
    expect(screen.queryByText(/Tua nhanh/)).toBeNull();
    expect(screen.queryByText('Đặt lại')).toBeNull();
    expect(screen.queryByText(/Giờ mô phỏng/)).toBeNull();
    expect(screen.getByText('Giao dịch mới')).toBeTruthy();
    expect(screen.queryByText(/VÍ DEMO/)).toBeNull();
  });
});

