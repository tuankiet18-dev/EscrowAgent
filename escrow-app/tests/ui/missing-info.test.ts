import { expect, it } from 'vitest';
import { missingInfoText } from '../../lib/client/labels';

it('đổi mã khóa thành tên dễ đọc, bỏ "khác", giữ câu tự do', () => {
  expect(missingInfoText(['phu_kien_kem', 'bao_hanh', 'khac', 'coc_vnd'])).toEqual({ shown: ['Phụ kiện kèm', 'Bảo hành', 'Tiền cọc'], more: 0 });
  expect(missingInfoText(['Chưa nói tình trạng màn hình.'])).toEqual({ shown: ['Tình trạng màn hình'], more: 0 });
});

it('chỉ nêu 4 mục đầu, còn lại đếm gộp', () => {
  const r = missingInfoText(['phu_kien_kem', 'bao_hanh', 'mau', 'dung_luong', 'pin_toi_thieu_pct', 'imei_4_so_cuoi']);
  expect(r.shown).toEqual(['Phụ kiện kèm', 'Bảo hành', 'Màu', 'Dung lượng']);
  expect(r.more).toBe(2);
});

it('không còn gì thì rỗng', () => {
  expect(missingInfoText(['khac'])).toEqual({ shown: [], more: 0 });
});
