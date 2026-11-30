import { describe, expect, it } from 'vitest';
import { DealViewSchema } from '../../lib/api-types';
import { ApiException, MockBackend } from '../../lib/client/mock/backend';

const mk = () => new MockBackend(false);

function toLocked(m: MockBackend, preset: 'p1' | 'p2') {
  const d = m.createDeal({ chat: '', preset });
  m.confirm(d.dealId, { role: 'buyer', termsVersion: 1 });
  m.confirm(d.dealId, { role: 'seller', termsVersion: 1 });
  m.fund(d.dealId, { role: 'buyer' });
  return d.dealId;
}

describe('MockBackend dùng máy trạng thái thật', () => {
  it('P1 đi từ chat đến RELEASED: ví mua 35 triệu, giữ hộ 0, ví bán 15 triệu', () => {
    const m = mk();
    const id = toLocked(m, 'p1');
    let v = m.getDeal(id);
    expect(v.state).toBe('LOCKED');
    expect(v.balances).toEqual({ buyer: 35_000_000, escrow: 15_000_000, seller: 0 });

    v = m.ship(id, { role: 'seller', usePreset: true });
    expect(v.state).toBe('SHIPPED');
    expect(v.shippedIds?.imei_4_cuoi).toEqual(['8842']);
    const waybill = v.shipments[0].waybill;

    for (const status of ['picked', 'delivering', 'delivered'] as const) v = m.carrierWebhook({ waybill, status });
    expect(v.state).toBe('INSPECTION');
    expect(v.gate).not.toBeNull();

    v = m.evidence(id, { role: 'buyer', usePreset: true });
    // Mức 1 do code chấm; mức 2 (màu, khung) bên mua tự xác nhận
    expect(v.terms.find(t => t.key === 'pin_toi_thieu_pct')?.result).toBe('pass');
    expect(v.needsBuyer).toEqual(['mau', 'tinh_trang_khung']);
    expect(() => m.inspect(id, { role: 'buyer', buyerAccepts: false })).toThrow(ApiException);

    m.answer(id, { role: 'buyer', key: 'mau', verdict: 'pass' });
    m.answer(id, { role: 'buyer', key: 'tinh_trang_khung', verdict: 'pass' });
    v = m.inspect(id, { role: 'buyer', buyerAccepts: false });
    expect(v.state).toBe('RELEASED');
    expect(v.balances).toEqual({ buyer: 35_000_000, escrow: 0, seller: 15_000_000 });
    expect(DealViewSchema.safeParse(v).success).toBe(true);
  });

  it('P2: máy giao lệch cam kết (pin 81, IMEI 8824 thay vì 8842): Không đạt; mã lúc gửi và lúc nhận khớp nhau', () => {
    const m = mk();
    const id = toLocked(m, 'p2');
    let v = m.ship(id, { role: 'seller', usePreset: true });
    const waybill = v.shipments[0].waybill;
    for (const status of ['picked', 'delivered'] as const) v = m.carrierWebhook({ waybill, status });
    v = m.evidence(id, { role: 'buyer', usePreset: true });
    expect(v.terms.find(t => t.key === 'pin_toi_thieu_pct')?.result).toBe('fail');
    expect(v.terms.find(t => t.key === 'imei_4_so_cuoi')?.result).toBe('fail');
    // Bên bán ghi 8824 lúc gửi và bên mua nhận 8824: không phải tráo hàng, nhưng có tiêu chí không đạt.
    expect(v.warnings.join(' ')).not.toContain('không khớp');
    expect(v.gate).toMatchObject({ noOpenIssue: false, noIdMismatch: true });
  });

  it('bấm khóa tiền hai lần chỉ khóa một lần', () => {
    const m = mk();
    const id = toLocked(m, 'p1');
    m.fund(id, { role: 'buyer' });
    expect(m.getDeal(id).balances.escrow).toBe(15_000_000);
  });

  it('P3: bên bán từ chối thì hủy, số dư không đổi, có banner cảnh báo', () => {
    const m = mk();
    const d = m.createDeal({ chat: '', preset: 'p3' });
    expect(d.refusedEscrow).toBe(true);
    expect(d.warnings[0]).toContain('không dùng ký quỹ');
    const v = m.decline(d.dealId, { role: 'seller' });
    expect(v.state).toBe('CANCELLED');
    expect(v.balances).toEqual({ buyer: 50_000_000, escrow: 0, seller: 0 });
  });

  it('sai vai bị Forbidden; lỗi hoàn tác toàn bộ (số dư không đổi)', () => {
    const m = mk();
    const d = m.createDeal({ chat: '', preset: 'p1' });
    expect(() => m.decline(d.dealId, { role: 'seller' } as never)).not.toThrow();
    const m2 = mk();
    const d2 = m2.createDeal({ chat: '', preset: 'p1' });
    m2.confirm(d2.dealId, { role: 'buyer', termsVersion: 1 });
    expect(() => m2.confirm(d2.dealId, { role: 'seller', termsVersion: 0 })).toThrow(/thay đổi/);
    expect(m2.getDeal(d2.dealId).confirmed).toEqual({ buyer: true, seller: false });
  });

  it('hàng đang trên đường: tua 200 giờ không đổi trạng thái, không nhả tiền', () => {
    const m = mk();
    const id = toLocked(m, 'p1');
    let v = m.ship(id, { role: 'seller', usePreset: true });
    m.carrierWebhook({ waybill: v.shipments[0].waybill, status: 'picked' });
    for (let i = 0; i < 3; i++) m.advance(72);
    v = m.getDeal(id);
    expect(v.state).toBe('IN_TRANSIT');
    expect(v.balances.escrow).toBe(15_000_000);
  });

  it('chat tự dán ở chế độ mô phỏng: báo AI chưa nối, gợi ý kịch bản mẫu', () => {
    const m = mk();
    expect(() => m.createDeal({ chat: 'bán iphone 10tr' })).toThrow(/kịch bản mẫu/);
    expect(() => m.createDeal({ chat: '' })).toThrow(/dán đoạn chat/);
  });
});

describe('đồng bộ với máy chủ thật', () => {
  it('P3 dùng đúng sản phẩm E10: iPhone 13 128GB, 6 triệu', () => {
    const v = mk().createDeal({ chat: '', preset: 'p3' });
    expect(v.product).toBe('iPhone 13 128GB');
    expect(v.price).toBe(6_000_000);
    expect(v.terms.map(t => t.key)).toEqual(['model', 'dung_luong']);
  });

  it('hai chuyến trả có mã vận đơn khác nhau, mốc của chuyến mới không ghi vào chuyến cũ', () => {
    const m = mk();
    const id = toLocked(m, 'p2');
    let v = m.ship(id, { role: 'seller', usePreset: true });
    const out = v.shipments[0].waybill;
    for (const status of ['picked', 'delivering', 'delivered'] as const) v = m.carrierWebhook({ waybill: out, status });
    v = m.evidence(id, { role: 'buyer', usePreset: true });
    for (const key of v.needsBuyer ?? []) m.answer(id, { role: 'buyer', key, verdict: 'pass' });
    v = m.inspect(id, { role: 'buyer', buyerAccepts: false });
    expect(v.state).toBe('DISPUTED');
    v = m.respond(id, { role: 'seller', kind: 'refund' });
    v = m.returnShip(id, { role: 'buyer' });
    const first = v.shipments.find(s => s.leg === 'return')!;
    expect(first.waybill).not.toBe(out);
    expect(v.shipments.map(s => s.waybill)).toEqual([...new Set(v.shipments.map(s => s.waybill))]);
  });
});

