// Chữ hiển thị. Câu cố định theo escrow-spec.md mục 4.3. Không viết cứng tên sản phẩm ở đây: lấy từ lib/config.ts.
import type { DealView, ShipStatusName } from '../api-types';
import { APP_NAME } from '../config';

export const STEP_NAMES = ['Dán chat', 'Hai bên đồng ý', 'Đặt tiền giữ hộ', 'Nhận và kiểm hàng', 'Hoàn tất'] as const;

export const ROLE_NAME = {
  buyer: 'Người mua', seller: 'Người bán', carrier: 'Vận chuyển', arbiter: 'DealMate xem xét', system: 'DealMate',
} as const;

export const SHIP_TEXT: Record<ShipStatusName, string> = {
  created: 'Chờ lấy hàng', picked: 'Đã lấy hàng', delivering: 'Đang giao', delivered: 'Giao thành công',
  failed: 'Giao không thành công', lost: 'Thất lạc', damaged: 'Hư hỏng', returned_to_sender: 'Hoàn về người gửi',
};

export const TIER_BADGE = { 1: 'Tự kiểm bằng ảnh', 2: 'Bạn tự xem', 3: 'Bạn tự xác nhận' } as const;
export const TIER_NOTE = {
  1: 'DealMate đọc ảnh khi hàng tới rồi đối chiếu với các mục này.',
  2: 'Bạn xem hàng và chọn Đạt hoặc Không đạt.',
  3: 'Không kiểm được bằng ảnh, bạn tự xác nhận khi nhận hàng.',
} as const;

export const TERM_LABEL: Record<string, string> = {
  model: 'Tên máy', mau: 'Màu', dung_luong: 'Dung lượng', pin_toi_thieu_pct: 'Pin từ (%)',
  imei_4_so_cuoi: '4 số cuối IMEI', serial_cuoi: 'Đuôi số serial', chu_ky_sac_toi_da: 'Chu kỳ sạc tối đa',
  tinh_trang_khung: 'Tình trạng khung', tinh_trang_man_hinh: 'Tình trạng màn hình', phu_kien_kem: 'Phụ kiện kèm',
  bao_hanh: 'Bảo hành', giao_file: 'Giao file', so_lan_chinh_sua: 'Số lần chỉnh sửa', khac: 'Điều khác',
};

const DEVICE_KEYS = ['pin_toi_thieu_pct', 'imei_4_so_cuoi', 'serial_cuoi', 'chu_ky_sac_toi_da'];
const NOT_PHOTOGRAPHED = ['giao_file', 'so_lan_chinh_sua', 'khac'];
const isDevice = (keys: readonly string[]) => keys.some(k => DEVICE_KEYS.includes(k));

/** Nhãn ô ảnh kiểm hàng: thiết bị có pin hoặc mã máy thì chụp màn Cài đặt, hàng khác chụp chính món hàng. */
export function inspectionPhotoCopy(keys: readonly string[]) {
  if (isDevice(keys)) return { label: 'Ảnh Cài đặt → Pin, Giới thiệu', hint: '' };
  const named = keys.filter(k => !NOT_PHOTOGRAPHED.includes(k) && TERM_LABEL[k]).map(k => TERM_LABEL[k]);
  return {
    label: 'Ảnh món hàng, thấy rõ các mục cần kiểm',
    hint: named.length ? `Chụp rõ: ${named.join(', ')}.` : 'Chụp rõ món hàng nhận được.',
  };
}

/** Nhãn ô ảnh mã nhận diện khi gửi hàng. */
export function idPhotoCopy(keys: readonly string[]) {
  if (isDevice(keys)) return { label: 'Ảnh mã máy (không bắt buộc)', hint: 'Cài đặt → Giới thiệu, hoặc tem serial.' };
  return { label: 'Ảnh tem hoặc số hiệu sản phẩm (nếu có)', hint: 'Tem, số hiệu hoặc mã sản phẩm trên hàng, nếu có.' };
}

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const EXTRA_LABEL: Record<string, string> = { coc_vnd: 'Tiền cọc', han_ban_giao: 'Hạn bàn giao' };

/** "Thông tin còn thiếu" do AI gợi ý: đổi mã khóa sang tên dễ đọc, bỏ "khác", chỉ nêu 4 mục đầu. */
export function missingInfoText(items: string[], max = 4): { shown: string[]; more: number } {
  const all = items.filter(k => k !== 'khac')
    .map(k => TERM_LABEL[k] ?? EXTRA_LABEL[k] ?? cap(k.replace(/\.$/, '').replace(/^chưa (nói|nhắc|có)( tới| đến| về)?\s*/i, '').trim()))
    .filter((x, i, a) => x && a.indexOf(x) === i);
  return { shown: all.slice(0, max), more: Math.max(0, all.length - max) };
}

export const TEXT = {
  depositNote: 'Bạn đặt đủ giá hàng. Tiền nằm ở DealMate, người bán chưa nhận được. Đừng chuyển thêm tiền riêng cho người bán: khoản đó không được bảo vệ.',
  aiNote: 'Chụp ảnh theo hướng dẫn. DealMate đọc ảnh rồi so với thỏa thuận. Chưa chắc thì tiền vẫn được giữ.',
  simBand: 'MÔ PHỎNG · Bảng này thay cho tín hiệu của đơn vị vận chuyển (như GHN, GHTK). Bản thật nhận tự động qua webhook.',
  inTransit: 'Hàng đang trên đường. Bạn có 24 giờ để kiểm hàng, tính từ lúc nhận.',
  footer: 'DealMate · bản dùng thử. Tiền và vận chuyển trong ứng dụng là mô phỏng, chưa kết nối ví, ngân hàng hay đơn vị vận chuyển thật.',
  startTitle: 'Mua hàng qua chat, không lo mất tiền oan.',
  startFoot: 'Ví Demo · tiền và dữ liệu đều là mô phỏng',
  handoffHint: 'Bạn đang đóng cả hai vai. Dùng công tắc ở trên để đổi giữa người mua và người bán.',
  returnWait: 'Hãy tạo vận đơn trả và giao hàng cho đơn vị vận chuyển trong 3 ngày. Tiền vẫn được giữ cho đến khi người bán nhận lại đúng hàng.',
  declined: 'Người bán không đồng ý giữ tiền hộ. Giao dịch đã hủy, chưa có tiền nào được giữ.',
  notReceived: 'Bạn báo chưa nhận được hàng. Tiền vẫn được giữ, DealMate sẽ xem xét.',
} as const;

const money = (n: number) => n.toLocaleString('vi-VN') + 'đ';
export { money };

/** Giá trị đọc từ ảnh kèm đơn vị như cam kết ("256" thành "256GB", "92" thành "92%"). */
export function shownLabel(key: string, shown: string | null | undefined): string | null | undefined {
  if (!shown) return shown;
  if (key === 'dung_luong' && /^\d+$/.test(shown)) return shown + 'GB';
  if (key === 'pin_toi_thieu_pct' && /^\d+(?:[.,]\d+)?$/.test(shown)) return shown + '%';
  return shown;
}

/** Số tiền ở dòng của trang Ví: khoản đang giữ; giao dịch đã chuyển hay hoàn tiền thì hiện số đã đi, khớp nhãn trạng thái. */
export function walletAmount(v: Pick<DealView, 'state' | 'price' | 'balances'>): number {
  const settled = v.state === 'RELEASED' || v.state === 'REFUNDED' || v.state === 'PARTIAL_RELEASE';
  return v.balances.escrow > 0 || !settled ? v.balances.escrow : v.price ?? 0;
}

/** Câu mô tả một sự kiện trong dòng thời gian, tiếng Việt, đúng với điều vừa xảy ra. */
export function eventText(e: DealView['events'][number], v: DealView): string {
  const n = e.note ? `: ${e.note}` : '';
  switch (e.type) {
    case 'DEAL_CREATED': return 'Tạo giao dịch';
    case 'EDIT_TERMS': return 'Sửa thỏa thuận, hai bên phải đồng ý lại';
    case 'CONFIRM': return 'Đồng ý thỏa thuận';
    case 'DECLINE': return 'Người bán không đồng ý giữ tiền hộ. Giao dịch hủy';
    case 'CANCEL': return 'Hủy giao dịch';
    case 'FUND': return `Đặt ${v.price ? money(v.price) : 'toàn bộ giá'} vào giữ hộ`;
    case 'SHIP_EVIDENCE': return 'Gửi hàng và tạo vận đơn';
    case 'CARRIER': return (SHIP_TEXT[(e.note ?? 'created') as ShipStatusName] ?? 'Cập nhật vận đơn');
    case 'RECEIVE': return 'Người mua báo đã nhận hàng. Bắt đầu 24 giờ kiểm hàng';
    case 'NOT_RECEIVED': return 'Báo chưa nhận được hàng. DealMate xem xét, tiền vẫn được giữ';
    case 'INSPECT_RESULT': return e.detail === 'dispute' ? 'Người mua báo hàng không đúng, tiền vẫn được giữ'
      : e.detail === 'accept' ? 'Người mua chấp nhận hàng, tiền chuyển cho người bán' : 'Kiểm hàng xong';
    case 'SELLER_REFUND': return 'Người bán đồng ý nhận lại hàng và hoàn tiền';
    case 'SELLER_DISCOUNT': return 'Người bán đề nghị giảm giá';
    case 'SELLER_CONTEST': return 'Người bán không đồng ý, nhờ DealMate xem xét';
    case 'BUYER_DISCOUNT': return 'Người mua trả lời đề nghị giảm giá';
    case 'ARBITER_DECIDE': return `DealMate quyết định ${e.detail === 'release' ? 'chuyển tiền cho người bán' : e.detail === 'refund' ? 'hoàn tiền cho người mua' : e.detail === 'split' ? 'chia tiền cho hai bên' : ''}`.trimEnd() + n;
    case 'RETURN_SHIP': return 'Người mua tạo vận đơn trả';
    case 'RETURN_RECEIVED': return `Người bán xác nhận hàng trả${n}`;
    case 'CANCEL_LATE': return 'Hủy vì quá hạn giao, hoàn tiền';
    case 'TICK': return 'Hết hạn, DealMate tự xử lý theo quy định';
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
export function needsRole(v: DealView | null, viewer?: 'buyer' | 'seller'): 'buyer' | 'seller' | 'carrier' | 'arbiter' | null {
  if (!v) return null;
  switch (v.state) {
    case 'DRAFT':
      if (viewer && !v.confirmed[viewer]) return viewer;
      return !v.confirmed.buyer ? 'buyer' : !v.confirmed.seller ? 'seller' : null;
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

const TASK: Partial<Record<DealView['state'], string>> = {
  DRAFT: 'đồng ý thỏa thuận', AWAITING_FUNDS: 'đặt tiền vào giữ hộ', LOCKED: 'gửi hàng', SHIPPED: 'lấy hàng',
  IN_TRANSIT: 'giao hàng', INSPECTION: 'kiểm hàng', DISPUTED: 'phản hồi', DISCOUNT_OFFERED: 'trả lời đề nghị giảm giá',
  RETURNING: 'gửi trả hàng', RETURN_SHIPPED: 'lấy hàng trả', RETURN_IN_TRANSIT: 'giao hàng trả', RETURN_DELIVERED: 'xác nhận hàng trả',
  ARBITER: 'đưa ra quyết định',
};

/** Một câu nói ngay: đến lượt bạn làm gì, hay đang chờ ai làm gì. Dùng ở đầu trang giao dịch. */
export function turnLine(v: DealView, you: 'buyer' | 'seller'): string {
  if (isFinal(v)) return 'Giao dịch đã kết thúc.';
  if (v.state === 'DRAFT' && v.price === null) return 'Cần bổ sung giá giao dịch trước khi xác nhận.';
  const need = needsRole(v, you);
  const task = TASK[v.state] ?? 'xử lý';
  if (need === you) return `Đến lượt bạn: ${task}.`;
  if (need === 'carrier') return `Đang chờ đơn vị vận chuyển ${task}.`;
  if (need === 'arbiter') return 'DealMate đang xem xét giao dịch này.';
  if (need) return `Đang chờ ${ROLE_NAME[need].toLowerCase()} ${task}.`;
  return 'Đang chờ cập nhật.';
}

/** Tin mời gửi qua chat: tóm tắt cam kết bằng dữ liệu của giao dịch (code dựng, không dùng AI). Tối đa 3 điều kiện, ưu tiên mục tự kiểm bằng ảnh. */
/** Mã để hai bên đối chiếu trong chat: UUID dài chỉ hiện 8 ký tự đầu; mã ngắn giữ nguyên. */
export const shortCode = (id: string) => (id.length > 12 ? id.slice(0, 8) : id);

export function inviteMessage(
  v: Pick<DealView, 'dealId' | 'product' | 'price' | 'deadline'> & { terms: Array<{ key: string; value: string; tier: 1 | 2 | 3 }> },
  link: string,
): string {
  const picked = v.terms.filter(t => t.key !== 'khac').sort((a, b) => a.tier - b.tier).slice(0, 3)
    .map(t => `${TERM_LABEL[t.key] ?? t.key}: ${t.value}`);
  const deadline = v.deadline ? new Date(v.deadline).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }) : null;
  return [
    `Mình tạo giao dịch giữ tiền trên ${APP_NAME} cho ${v.product}${v.price ? `, giá ${money(v.price)}` : ''}.`,
    picked.length ? `Điều kiện chính: ${picked.join('; ')}.` : null,
    deadline ? `Hạn giao: ${deadline}.` : null,
    `Tiền do người mua đặt trước, ${APP_NAME} giữ đến khi kiểm hàng đúng cam kết.`,
    `Mở link để xem và đồng ý: ${link}`,
    `Mã giao dịch: ${shortCode(v.dealId)}. ${APP_NAME} không bao giờ yêu cầu chuyển khoản vào tài khoản cá nhân.`,
  ].filter(Boolean).join('\n');
}
