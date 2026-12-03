/**
 * Đọc số tiền người dùng gõ. Chỉ nhận chữ số, có thể có dấu ngăn cách hàng nghìn (. , hoặc khoảng trắng)
 * và đuôi đ/VND. Mọi thứ khác trả về null, để giao diện báo lỗi thay vì đoán số.
 */
const PATTERN = /^(\d{1,3}(?:[.,\s]\d{3})+|\d+)\s*(?:đ|d|vnd)?$/iu;

export function parseVnd(text: string): number | null {
  const match = PATTERN.exec(text.trim());
  if (!match) return null;
  const value = Number(match[1].replace(/\D/g, ''));
  return Number.isSafeInteger(value) ? value : null;
}

export const MONEY_FORMAT_HINT = 'Số tiền chỉ gồm chữ số, ví dụ 1.500.000.';
