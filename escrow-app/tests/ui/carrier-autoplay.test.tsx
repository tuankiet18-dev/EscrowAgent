// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DealResponse } from '../../lib/api-types';
import { CarrierAutoplay } from '../../app/components/Aside';

const deal = (state: string, status: string, leg: 'out' | 'return' = 'out') =>
  ({ state, shipments: [{ waybill: 'VD-1', leg, status }] }) as unknown as DealResponse;

beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllEnvs(); });

describe('đơn vị vận chuyển mô phỏng tự chạy', () => {
  it('vận đơn mới tạo: sau một nhịp gửi "đã lấy", không cần chế độ giám khảo hay mã nhân viên', async () => {
    const carrierPing = vi.fn().mockResolvedValue(undefined);
    const { container } = render(<CarrierAutoplay v={deal('SHIPPED', 'created')} api={{ carrierPing }} gapMs={100} />);
    expect(container.textContent).toContain('MÔ PHỎNG');
    expect(carrierPing).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(120); });
    expect(carrierPing).toHaveBeenCalledWith({ waybill: 'VD-1', status: 'picked' });
  });

  it('mỗi lần trạng thái đổi thì gửi mốc kế tiếp: đã lấy → đang giao → giao xong, rồi dừng', async () => {
    const carrierPing = vi.fn().mockResolvedValue(undefined);
    const api = { carrierPing };
    const { rerender } = render(<CarrierAutoplay v={deal('IN_TRANSIT', 'picked')} api={api} gapMs={100} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(120); });
    expect(carrierPing).toHaveBeenLastCalledWith({ waybill: 'VD-1', status: 'delivering' });
    rerender(<CarrierAutoplay v={deal('IN_TRANSIT', 'delivering')} api={api} gapMs={100} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(120); });
    expect(carrierPing).toHaveBeenLastCalledWith({ waybill: 'VD-1', status: 'delivered' });
    const calls = carrierPing.mock.calls.length;
    rerender(<CarrierAutoplay v={deal('INSPECTION', 'delivered')} api={api} gapMs={100} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    expect(carrierPing.mock.calls.length).toBe(calls);
  });

  it('hai trang cùng mở: mốc đã có người gửi trong vài giây thì bên kia bỏ qua', async () => {
    const carrierPing = vi.fn().mockResolvedValue(undefined);
    localStorage.setItem('dealmate-carrier-VD-1-picked', String(Date.now()));
    render(<CarrierAutoplay v={deal('SHIPPED', 'created')} api={{ carrierPing }} gapMs={100} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(150); });
    expect(carrierPing).not.toHaveBeenCalled();
  });

  it('gửi lỗi thì không làm hỏng trang', async () => {
    const carrierPing = vi.fn().mockRejectedValue(new Error('x'));
    render(<CarrierAutoplay v={deal('SHIPPED', 'created')} api={{ carrierPing }} gapMs={100} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(150); });
    expect(carrierPing).toHaveBeenCalledTimes(1);
  });

  it('không có vận đơn đang chạy thì không hiện gì và không gửi', async () => {
    const carrierPing = vi.fn();
    const { container } = render(<CarrierAutoplay v={deal('LOCKED', 'created')} api={{ carrierPing }} gapMs={100} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect(container.textContent).toBe('');
    expect(carrierPing).not.toHaveBeenCalled();
  });

  it('NEXT_PUBLIC_AUTO_CARRIER=0 thì tắt hẳn, về chế độ bấm tay ở màn mô phỏng', async () => {
    vi.stubEnv('NEXT_PUBLIC_AUTO_CARRIER', '0');
    const carrierPing = vi.fn();
    const { container } = render(<CarrierAutoplay v={deal('SHIPPED', 'created')} api={{ carrierPing }} gapMs={100} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect(container.textContent).toBe('');
    expect(carrierPing).not.toHaveBeenCalled();
  });
});
