// Chữ hiển thị. Câu cố định theo escrow-spec.md mục 4.3. Không viết cứng tên sản phẩm ở đây: lấy từ lib/config.ts.
import type { DealView, ShipStatusName } from '../api-types';

export const STEP_NAMES = ['Dán chat', 'Hai bên xác nhận', 'Khóa tiền', 'Giao và kiểm hàng', 'Kết quả'] as const;

export const ROLE_NAME = {
  buyer: 'Bên mua', seller: 'Bên bán', carrier: 'Vận chuyển (mô phỏng)', arbiter: 'Người xử lý', system: 'Hệ thống',
} as const;

export const SHIP_TEXT: Record<ShipStatusName, string> = {
  created: 'Chờ lấy hàng', picked: 'Đã lấy hàng', delivering: 'Đang giao', delivered: 'Giao thành công',
  failed: 'Giao không thành công', lost: 'Thất lạc', damaged: 'Hư hỏng', returned_to_sender: 'Hoàn về người gửi',
};

export const TIER_BADGE = { 1: 'Đọc được bằng chữ', 2: 'Cần nhìn', 3: 'Bên mua xác nhận' } as const;

export const TERM_LABEL: Record<string, string> = {
  model: 'Tên máy', mau: 'Màu', dung_luong: 'Dung lượng', pin_toi_thieu_pct: 'Pin tối thiểu (%)',
  imei_4_so_cuoi: 'IMEI đuôi', serial_cuoi: 'Serial cuối', chu_ky_sac_toi_da: 'Chu kỳ sạc tối đa',
  tinh_trang_khung: 'Tình trạng khung', tinh_trang_man_hinh: 'Tình trạng màn hình', phu_kien_kem: 'Phụ kiện kèm',
  bao_hanh: 'Bảo hành', giao_file: 'Giao file', so_lan_chinh_sua: 'Số lần chỉnh sửa', khac: 'Điều khác',
};

export const TEXT = {
  depositNote: 'Toàn bộ giá trị hàng được giữ hộ đến khi đủ điều kiện chuyển tiền. Bạn không cần chuyển cọc riêng. Khoản đã chuyển ngoài hệ thống không được bảo vệ.',
  aiNote: 'AI chỉ đọc giá trị trong ảnh. Việc so với cam kết do hệ thống tính. Kết quả không chắc sẽ giữ tiền, không tự nhả.',
  simBand: 'MÔ PHỎNG · Bảng này thay cho tín hiệu của đơn vị vận chuyển (như GHN, GHTK). Bản thật nhận tự động qua webhook.',
  inTransit: 'Hàng đang trên đường giao. Thời gian kiểm hàng 24 giờ chỉ bắt đầu khi hàng được giao thành công.',
  demoBanner: 'VÍ DEMO – tiền mô phỏng, không phải tiền thật',
  footer: 'Sản phẩm dự thi MoMo Tech Contest 2026. Ví Demo dùng tiền mô phỏng, vận chuyển mô phỏng; không kết nối ví, ngân hàng hay đơn vị vận chuyển thật.',
  startTitle: 'Mua bán qua chat? Giữ tiền có điều kiện, kiểm tra hàng theo cam kết.',
  startFoot: 'Ví Demo · dữ liệu mô phỏng · bạn đóng cả hai vai',
  handoffHint: 'Bạn đang đóng cả hai vai. Dùng công tắc ở trên để đổi giữa bên mua và bên bán.',
  returnWait: 'Hãy tạo vận đơn trả và giao hàng cho đơn vị vận chuyển trong 3 ngày. Tiền vẫn được giữ cho đến khi bên bán nhận lại đúng hàng.',
  declined: 'Bên bán đã từ chối đề nghị ký quỹ. Giao dịch đã hủy; chưa có tiền nào được giữ.',
  notReceived: 'Bạn báo chưa nhận được hàng. Tiền vẫn được giữ; giao dịch được chuyển cho người xử lý.',
} as const;

const money = (n: number) => n.toLocaleString('vi-VN') + 'đ';
export { money };

/** Câu mô tả một sự kiện trong dòng thời gian, tiếng Việt, đúng với điều vừa xảy ra. */
export function eventText(e: DealView['events'][number], v: DealView): string {
  const n = e.note ? `: ${e.note}` : '';
  switch (e.type) {
    case 'DEAL_CREATED': return 'Tạo giao dịch';
    case 'EDIT_TERMS': return 'Sửa bảng cam kết, xác nhận của hai bên bị xóa';
    case 'CONFIRM': return 'Xác nhận bảng cam kết';
    case 'DECLINE': return 'Từ chối đề nghị ký quỹ. Giao dịch hủy';
    case 'CANCEL': return 'Hủy giao dịch';
    case 'FUND': return `Khóa ${v.price ? money(v.price) : 'toàn bộ giá'} vào ký quỹ`;
    case 'SHIP_EVIDENCE': return 'Gửi hàng, ghi mã định danh, tạo vận đơn';
    case 'CARRIER': return (SHIP_TEXT[(e.note ?? 'created') as ShipStatusName] ?? 'Cập nhật vận đơn');
    case 'RECEIVE': return 'Bên mua báo đã nhận hàng. Bắt đầu 24 giờ kiểm hàng';
    case 'NOT_RECEIVED': return 'Báo chưa nhận được hàng. Chuyển người xử lý, tiền vẫn giữ';
    case 'INSPECT_RESULT': return 'Chốt kết quả kiểm hàng';
    case 'SELLER_REFUND': return 'Bên bán đồng ý nhận lại hàng và hoàn tiền';
    case 'SELLER_DISCOUNT': return 'Bên bán đề nghị giảm giá';
    case 'SELLER_CONTEST': return 'Bên bán không đồng ý, nhờ người xử lý';
    case 'BUYER_DISCOUNT': return 'Bên mua trả lời đề nghị giảm giá';
    case 'ARBITER_DECIDE': return `Người xử lý quyết định${n}`;
    case 'RETURN_SHIP': return 'Bên mua tạo vận đơn trả';
    case 'RETURN_RECEIVED': return `Bên bán xác nhận hàng trả${n}`;
    case 'CANCEL_LATE': return 'Hủy vì quá hạn giao, hoàn tiền';
    case 'TICK': return 'Hết hạn: hệ thống tự xử lý';
    default: return e.type + n;
  }
}

/** Số bước trong thanh 5 bước (1..5). */
export function stepOf(v: DealView | null): number {
  if (!v) return 1;
  switch (v.state) {
    case 'DRAFT': return 2;
    case 'AWAITING_FUNDS': return 3;
    case 'LOCKED': case 'SHIPPED': case 'IN_TRANSIT': case 'INSPECTION': return 4;
    default: return 5;
  }
}

export const isFinal = (v: DealView) => ['RELEASED', 'REFUNDED', 'PARTIAL_RELEASE', 'CANCELLED'].includes(v.state);

/** Vai cần hành động tiếp theo (để chấm màu chip vai và gợi ý chuyển vai). */
export function needsRole(v: DealView | null): 'buyer' | 'seller' | 'carrier' | 'arbiter' | null {
  if (!v) return null;
  switch (v.state) {
    case 'DRAFT': return !v.confirmed.buyer ? 'buyer' : !v.confirmed.seller ? 'seller' : null;
    case 'AWAITING_FUNDS': case 'INSPECTION': case 'DISCOUNT_OFFERED': case 'RETURNING': return 'buyer';
    case 'LOCKED': case 'DISPUTED': case 'RETURN_DELIVERED': return 'seller';
    case 'SHIPPED': case 'IN_TRANSIT': case 'RETURN_SHIPPED': case 'RETURN_IN_TRANSIT': return 'carrier';
    case 'ARBITER': return 'arbiter';
    default: return null;
  }
}

/** Vận đơn đang chạy cho bảng vận chuyển mô phỏng. */
export function activeShipment(v: DealView) {
  const leg = ['SHIPPED', 'IN_TRANSIT'].includes(v.state) ? 'out' : ['RETURN_SHIPPED', 'RETURN_IN_TRANSIT'].includes(v.state) ? 'return' : null;
  return leg ? v.shipments.find(s => s.leg === leg && ['created', 'picked', 'delivering'].includes(s.status)) ?? null : null;
}

export function nextCarrierSteps(status: ShipStatusName): ('picked' | 'delivering' | 'delivered')[] {
  if (status === 'created') return ['picked'];
  if (status === 'picked') return ['delivering', 'delivered'];
  if (status === 'delivering') return ['delivered'];
  return [];
}

export function fmtTime(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${d.getDate()}/${d.getMonth() + 1}`;
}

export function fmtLeft(target: number | null, now: number): string {
  if (target === null) return '–';
  const ms = Math.max(0, target - now);
  const h = Math.floor(ms / 3_600_000);
  return h > 24 ? `${Math.floor(h / 24)} ngày ${h % 24} giờ` : `${h} giờ`;
}
