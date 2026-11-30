import type { PresetRunner } from './preset-actions/contract';

// CHỖ GIỮ CHỖ do Kiệt đặt vào khung ứng dụng để `tsc` chạy được trên `main`.
// Trí thay toàn bộ file này bằng `act`, `db`, `session`, `view` thật (plan, T6); xóa dòng này khi thay.
export const withLockedPresetDeal: PresetRunner = async () =>
  Response.json({ error: 'NotImplemented', message: 'Máy chủ chưa được ghép.' }, { status: 501 });
