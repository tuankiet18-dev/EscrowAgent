// Nội dung trang chủ, viết cho người mua bán đồ cũ, không dùng chữ kỹ thuật (docs/noi-dung-hien-thi.md).
import { Camera, Lock, MessageSquareText, Scale, Users, type LucideIcon } from 'lucide-react';

export interface Chapter { id: string; step: string; title: string; text: string; icon: LucideIcon }

/** Năm bước khớp thanh 5 bước trong ứng dụng. */
export const CHAPTERS: Chapter[] = [
  { id: 'chat', step: 'Dán chat', title: 'DealMate tóm tắt: bán gì, giá bao nhiêu, hàng phải đúng ra sao.', icon: MessageSquareText,
    text: 'Dán đoạn chat Zalo hoặc Facebook. DealMate đọc và viết thành bản thỏa thuận ngắn gọn cho cả hai bên.' },
  { id: 'agree', step: 'Hai bên đồng ý', title: 'Người bán xem bản tóm tắt và đồng ý.', icon: Users,
    text: 'Người bán nhận link riêng và xem đúng bản thỏa thuận. Nếu có ai sửa, bên kia phải đồng ý lại.' },
  { id: 'lock', step: 'Đặt tiền giữ hộ', title: 'Người mua đặt tiền vào, người bán thấy tiền đã sẵn.', icon: Lock,
    text: 'Tiền nằm ở DealMate, chưa sang tay ai. Người bán yên tâm gửi hàng vì biết tiền đã có.' },
  { id: 'check', step: 'Nhận và kiểm hàng', title: 'Nhận hàng, chụp ảnh kiểm trong 24 giờ.', icon: Camera,
    text: 'DealMate đọc ảnh rồi so với thỏa thuận. Chưa chắc thì tiền vẫn được giữ.' },
  { id: 'result', step: 'Hoàn tất', title: 'Đúng hàng: tiền sang người bán. Sai hàng: tiền về người mua.', icon: Scale,
    text: 'Nếu hàng không đúng, bạn báo ngay, trả hàng rồi được hoàn tiền. Hàng đang trên đường thì không có đồng hồ nào chạy.' },
];

export const FEATURES: { title: string; text: string }[] = [
  { title: 'AI giúp đọc, không tự quyết', text: 'AI đọc chat và ảnh giúp bạn đỡ phải gõ. Hàng đúng hay sai luôn được so với thỏa thuận bằng quy tắc rõ ràng, không phải do AI phán.' },
  { title: 'Không chắc thì giữ tiền', text: 'Khi chưa rõ ràng, tiền vẫn nằm yên và DealMate sẽ xem xét. Tiền không tự chuyển cho ai khi còn nghi vấn.' },
  { title: 'Bản dùng thử, tiền mô phỏng', text: 'Ví trong ứng dụng là ví mô phỏng, chưa nối ngân hàng hay ví điện tử thật. Vận chuyển cũng mô phỏng.' },
];

export const FAQ: { q: string; a: string }[] = [
  { q: 'Tiền trong DealMate có thật không?', a: 'Chưa. Đây là bản dùng thử, ví và tiền đều mô phỏng. Muốn giữ tiền thật cần giấy phép và kết nối với ví hoặc ngân hàng đã được cấp phép.' },
  { q: 'Thông tin giao hàng lấy từ đâu?', a: 'Bản dùng thử mô phỏng bước vận chuyển. Khi nối đơn vị vận chuyển thật, trạng thái sẽ tự cập nhật, không cần ai bấm tay.' },
  { q: 'Nếu máy đọc ảnh sai thì sao?', a: 'Không sao. Máy không quyết định gì. Khi chưa chắc, tiền vẫn được giữ và DealMate xem xét. Mục nào cần bạn tự nhìn thì bạn bấm Đạt hoặc Không đạt, kèm lý do.' },
  { q: 'Ảnh của tôi có bị lưu không?', a: 'Không lưu ảnh gốc, chỉ giữ thông tin đọc được. Số điện thoại, số tài khoản, CCCD, email được che trước khi gửi cho AI.' },
  { q: 'Ảnh có thể bị làm giả không?', a: 'Có thể. Mã đối chiếu và mã máy (IMEI, số serial) giúp việc giả khó hơn nhưng không loại bỏ hoàn toàn. Hàng không có mã máy thì được bảo vệ yếu hơn.' },
];

/**
 * Ảnh siêu thực cho sân khấu hero (docs/hero-images-prompts.md), WebP trong public/images.
 * Đặt `ready` thành false để dùng két vẽ bằng CSS khi chưa có ảnh.
 */
export const HERO_IMAGES = {
  ready: true,
  left: '/images/hand-left.webp',
  right: '/images/hand-right.webp',
  vault: '/images/vault.webp',
};
