// Dữ liệu ba kịch bản mẫu cho MockBackend (giao diện chạy khi chưa có máy chủ).
// Bản của máy chủ nằm ở lib/presets (Trí). Hai bản phải cùng nội dung: plan Phụ lục A7.
import type { ReadValue, Term } from '../../domain/types';
import type { PresetId } from '../../api-types';

export interface MockPreset {
  id: PresetId;
  title: string;
  chat: string;
  product: string;
  price: number;
  deposit: number | null;
  deliveryDays: number | null; // hạn giao trong chat (ngày), null = mặc định
  secretCode: string;
  refusedEscrow: boolean;
  terms: Term[];
  missingInfo: string[];
  warnings: string[];
  // Kết quả đọc ảnh lưu sẵn, theo chặng
  package: ReadValue;
  idShip: ReadValue;
  inspect: ReadValue;
  unbox: ReadValue;
  idReturn: ReadValue;
}

const empty: ReadValue = {
  model: null, dung_luong_gb: null, pin_pct: null, imei_4_cuoi: [], serial_cuoi: null,
  chu_ky_sac: null, ma_xac_thuc: null, mo_ta: null, do_tin_cay: 0.95,
};
const read = (r: Partial<ReadValue>): ReadValue => ({ ...empty, ...r });

const iphoneTerms: Term[] = [
  { key: 'model', value: 'iPhone 15 Pro', tier: 1 },
  { key: 'dung_luong', value: '256GB', tier: 1 },
  { key: 'pin_toi_thieu_pct', value: '90', tier: 1 },
  { key: 'imei_4_so_cuoi', value: '8842', tier: 1 },
  { key: 'mau', value: 'Titan tự nhiên', tier: 2 },
  { key: 'tinh_trang_khung', value: 'Khung không trầy', tier: 2 },
];

const iphoneChat = `Mua: Chào bạn, mình thấy bạn đăng iPhone 15 Pro 256GB titan tự nhiên, còn không?
Bán: Còn nha bạn, máy đẹp, khung không trầy, pin trên 90.
Mua: Giá bao nhiêu vậy bạn?
Bán: 15 triệu, IMEI đuôi 8842, bạn xem kỹ nha.
Mua: Ok, mình lấy. Bạn giao trong 2 ngày được không?
Bán: Được, 2 ngày mình gửi.
Mua: Mình đặt cọc qua app giữ hộ nhé, nhận máy kiểm xong mới nhả tiền.`;

export const MOCK_PRESETS: Record<PresetId, MockPreset> = {
  p1: {
    id: 'p1', title: 'Giao đúng hàng', chat: iphoneChat, product: 'iPhone 15 Pro 256GB',
    price: 15_000_000, deposit: null, deliveryDays: 2, secretCode: '4821', refusedEscrow: false,
    terms: iphoneTerms, missingInfo: ['Chưa nói tình trạng màn hình'], warnings: [],
    package: read({ ma_xac_thuc: '4821' }),
    idShip: read({ imei_4_cuoi: ['8842'] }),
    inspect: read({ model: 'iPhone 15 Pro', dung_luong_gb: 256, pin_pct: 92, imei_4_cuoi: ['8842'], mo_ta: 'Khung titan, không thấy vết trầy' }),
    unbox: read({ ma_xac_thuc: '4821' }),
    idReturn: read({ imei_4_cuoi: ['8842'] }),
  },
  p2: {
    id: 'p2', title: 'Giao sai pin / IMEI', chat: iphoneChat, product: 'iPhone 15 Pro 256GB',
    price: 15_000_000, deposit: null, deliveryDays: 2, secretCode: '4821', refusedEscrow: false,
    terms: iphoneTerms, missingInfo: ['Chưa nói tình trạng màn hình'], warnings: [],
    package: read({ ma_xac_thuc: '4821' }),
    idShip: read({ imei_4_cuoi: ['8824'] }), // bên bán gửi nhầm máy
    inspect: read({ model: 'iPhone 15 Pro', dung_luong_gb: 256, pin_pct: 81, imei_4_cuoi: ['8824'], mo_ta: 'Khung có vài vết trầy nhẹ' }),
    unbox: read({ ma_xac_thuc: '4821' }),
    idReturn: read({ imei_4_cuoi: ['8824'] }),
  },
  p3: {
    id: 'p3', title: 'Bên bán từ chối ký quỹ',
    chat: `Mua: Bạn ơi Galaxy S22 128GB còn không?
Bán: Còn, 9 triệu nha.
Mua: Mình dùng app giữ tiền hộ nhé, nhận hàng xong mới nhả tiền.
Bán: Thôi không dùng trung gian đâu, ck trước đi mình ship liền.
Mua: Bạn cho mình thử qua giữ hộ nhé, an toàn cho cả hai.
Bán: Không, ck trước hoặc thôi.`,
    product: 'Samsung Galaxy S22 128GB', price: 9_000_000, deposit: null, deliveryDays: null,
    secretCode: '4821', refusedEscrow: true,
    terms: [
      { key: 'model', value: 'Samsung Galaxy S22', tier: 1 },
      { key: 'dung_luong', value: '128GB', tier: 1 },
      { key: 'pin_toi_thieu_pct', value: '85', tier: 1 },
    ],
    missingInfo: [],
    warnings: ['Đoạn chat có dấu hiệu đề nghị chuyển tiền trước hoặc không dùng ký quỹ. Hãy cân nhắc rủi ro trước khi thanh toán. Bạn vẫn có thể gửi đề nghị ký quỹ.'],
    package: empty, idShip: empty, inspect: empty, unbox: empty, idReturn: empty,
  },
};
