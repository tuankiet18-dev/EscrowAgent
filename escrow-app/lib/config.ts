// Mọi hằng số của sản phẩm nằm ở đây. Không viết cứng tên, slogan hay số giờ ở chỗ khác.
// Giá trị theo escrow-spec.md (quyết định 8, mục 5, 8, 13) và escrow-plan.md Phụ lục A6.

export const APP_NAME = 'DealMate';
/** Tên miền chính thức: người dùng đối chiếu để không nhầm với trang giữ tiền giả mạo. */
export const APP_HOST = 'dealmate-escrow.vercel.app';
export const APP_TAGLINE = 'Giao dịch an tâm, kết nối xứng tầm.';
export const APP_SUBTITLE = 'Tiền của bạn được giữ hộ, chỉ chuyển cho người bán khi bạn nhận đúng hàng.';

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

// Thời hạn (mili giây)
export const DEFAULT_SHIP_MS = 3 * DAY; // hạn để vận chuyển lấy hàng nếu chat không nêu
export const NOT_RECEIVED_AFTER_MS = 3 * DAY; // mở nút "Chưa nhận được hàng" sau khi hàng được lấy
export const INSPECT_MS = 24 * HOUR; // kiểm hàng, tính từ lúc giao thành công
export const DISPUTE_MS = 24 * HOUR; // bên bán trả lời tranh chấp
export const OFFER_MS = 24 * HOUR; // bên mua trả lời đề nghị giảm giá
export const RETURN_MS = 3 * DAY; // bên mua giao hàng trả cho vận chuyển
export const RETURN_RECEIVE_MS = 3 * DAY; // bên bán xác nhận hàng trả, tính từ lúc giao tới

// AI và ảnh
export const CONF_MIN = 0.8;
export const MAX_RETAKES = 2;
export const CHAT_MAX_CHARS = 6000;
/** Số ảnh chụp đoạn chat đọc được trong một lần chọn (mỗi ảnh một lượt AI). */
export const CHAT_IMAGES_MAX = 3;
export const IMAGE_MAX_BYTES = 3 * 1024 * 1024;
export const IMAGE_MAX_EDGE_PX = 1600;
export const IMAGE_JPEG_QUALITY = 0.8;
// Vercel nhận tối đa khoảng 4,5 MB mỗi yêu cầu (đã đo, docs/platform-limits.md): giới hạn tổng cả yêu cầu thấp hơn một chút.
export const REQUEST_MAX_BYTES = 4 * 1024 * 1024;
export const INSPECT_IMAGES_MAX = 4;
export const AI_CALLS_PER_SESSION = 40;
export const AI_CALLS_PER_IP_HOUR = 120;

// Ví demo
export const START_BALANCE = 50_000_000;
export const PRICE_MIN = 10_000;
export const PRICE_MAX = 50_000_000;

// Đồng hồ phiên: tua nhanh
export const ADVANCE_MIN_HOURS = 1;
export const ADVANCE_MAX_HOURS = 72;
