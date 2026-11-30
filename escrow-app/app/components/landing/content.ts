// Nội dung trang chủ. Tách riêng để bản 3D và bản tĩnh (giảm chuyển động, di động, không WebGL) dùng chung đúng một nội dung.
import { Camera, FileCheck2, Lock, MessageSquareText, Scale, Users, type LucideIcon } from 'lucide-react';

export interface Chapter { id: string; step: string; title: string; text: string; icon: LucideIcon }

/** Năm chặng khớp thanh 5 bước của ứng dụng. Mốc `at` là phần trăm cuộn (0 đến 1) khi chặng bắt đầu. */
export const CHAPTERS: Chapter[] = [
  { id: 'chat', step: 'Dán chat', title: 'Dán đoạn chat, AI lập bảng cam kết.', icon: MessageSquareText,
    text: 'Dán đoạn chat Zalo hoặc Facebook. AI đọc và viết ra bảng cam kết: tên hàng, giá, pin, mã định danh. AI chỉ đọc và viết, không quyết định.' },
  { id: 'agree', step: 'Hai bên xác nhận', title: 'Hai bên cùng xem, cùng xác nhận.', icon: Users,
    text: 'Bên bán nhận link riêng, xem đúng bảng cam kết và xác nhận. Ai sửa bảng thì bên kia phải xác nhận lại.' },
  { id: 'lock', step: 'Khóa tiền', title: 'Tiền vào két, chưa sang tay ai.', icon: Lock,
    text: 'Bên mua khóa tiền vào Ví Demo giữ hộ. Bên bán thấy tiền đã sẵn rồi mới gửi hàng. Tiền mô phỏng, không phải tiền thật.' },
  { id: 'check', step: 'Giao và kiểm hàng', title: 'Ảnh kiểm hàng được AI đọc, code so với cam kết.', icon: Camera,
    text: 'Bên mua chụp ảnh kiểm hàng. AI chỉ đọc giá trị trong ảnh. Việc so với cam kết do hệ thống tính, không chắc thì tiền vẫn được giữ.' },
  { id: 'result', step: 'Kết quả', title: 'Đúng thì tiền sang bên bán. Sai thì hoàn về bên mua.', icon: Scale,
    text: 'Đạt hết thì tiền được nhả cho bên bán. Không đạt thì mở tranh chấp, trả hàng rồi hoàn tiền. Hàng đang trên đường thì không có đồng hồ nào chạy.' },
];

export const FEATURES: { title: string; text: string; icon: LucideIcon }[] = [
  { title: 'AI chỉ đọc và viết', text: 'AI đọc chat, đọc ảnh, tóm tắt tranh chấp. AI không bao giờ kết luận đạt hay không đạt.', icon: MessageSquareText },
  { title: 'Code so sánh, chuyển tiền', text: 'Mọi so sánh với cam kết, đổi trạng thái và chuyển tiền do code làm, ghi vào sổ cái chỉ thêm, không sửa.', icon: FileCheck2 },
  { title: 'Ví Demo, tiền mô phỏng', text: 'Ví Demo không nối ví hay ngân hàng thật. Vận chuyển cũng mô phỏng qua một cửa webhook, cùng cửa mà GHN hay GHTK sẽ gọi ở bản thật.', icon: Lock },
];

export const FAQ: { q: string; a: string }[] = [
  { q: 'Tiền trong DealMate có phải tiền thật không?', a: 'Không. Đây là Ví Demo với tiền mô phỏng. Giữ tiền hộ ngoài đời cần giấy phép trung gian thanh toán, nên hướng đi thật là tích hợp vào một ví đã có giấy phép.' },
  { q: 'Thông tin vận chuyển lấy từ đâu?', a: 'Bản này mô phỏng. Trạng thái vận đơn chỉ vào qua một cửa duy nhất là webhook, nên khi nối đơn vị vận chuyển thật không phải đổi luồng. Chưa tích hợp GHN, GHTK thật.' },
  { q: 'AI đọc sai thì sao?', a: 'AI không quyết định gì. Khi không chắc, tiền được giữ và chuyển cho người xử lý xem. Mục nào bên mua cần tự nhìn thì có nút Đạt, Không đạt kèm lý do bắt buộc.' },
  { q: 'Ảnh của tôi có được lưu không?', a: 'Hệ thống không lưu ảnh gốc, chỉ lưu giá trị đọc được và mã băm. Nội dung chat và ảnh không ghi vào log. Số điện thoại, số tài khoản, CCCD, email được che trước khi gửi cho mô hình.' },
  { q: 'Ảnh có thể bị làm giả không?', a: 'Có thể. Mã xác thực 4 số và mã định danh (IMEI, serial) chỉ làm việc giả khó hơn, không loại bỏ hoàn toàn. Hàng không có mã định danh được bảo vệ yếu hơn.' },
];

/**
 * Ảnh siêu thực cho sân khấu hero (docs/hero-images-prompts.md). Khi Kiệt bỏ ảnh vào public/images và đã chuyển
 * sang WebP, đổi `ready` thành true. Chưa có ảnh thì sân khấu dùng két vẽ bằng CSS và các thẻ HTML.
 */
export const HERO_IMAGES = {
  ready: false,
  left: '/images/hand-left.webp',
  right: '/images/hand-right.webp',
  vault: '/images/vault.webp',
};
