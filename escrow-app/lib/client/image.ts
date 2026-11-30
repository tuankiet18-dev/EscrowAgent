// Xử lý ảnh ở trình duyệt trước khi tải lên. Lý do (docs/platform-limits.md): Vercel nhận tối đa khoảng 4,5 MB
// cho CẢ MỘT yêu cầu, mà route kiểm hàng nhận tới 5 ảnh. Nên thu nhỏ về cạnh dài tối đa 1.600 px, nén JPEG,
// và kiểm tổng dung lượng trước khi gửi. Gửi dạng multipart (nhị phân), không base64.
import { IMAGE_JPEG_QUALITY, IMAGE_MAX_BYTES, IMAGE_MAX_EDGE_PX, REQUEST_MAX_BYTES } from '../config';

export class ImageError extends Error {}

export const ACCEPTED_TYPES = ['image/png', 'image/jpeg'] as const;
const mb = (n: number) => (n / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB';

export function fmtBytes(n: number): string {
  return n < 1024 * 1024 ? Math.max(1, Math.round(n / 1024)) + ' KB' : mb(n);
}

/** Kích thước mới sau khi thu nhỏ: giữ tỉ lệ, không phóng to. */
export function fitWithin(width: number, height: number, maxEdge = IMAGE_MAX_EDGE_PX): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width, height };
  const scale = maxEdge / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Lỗi dễ hiểu nếu tệp không dùng được (loại tệp). */
export function checkType(file: Pick<File, 'type' | 'name'>): string | null {
  return (ACCEPTED_TYPES as readonly string[]).includes(file.type) ? null : `"${file.name}": ảnh phải là PNG hoặc JPEG.`;
}

/** Lỗi dễ hiểu nếu ảnh (đã nén) quá lớn, hoặc tổng cả yêu cầu vượt giới hạn của nền tảng. */
export function checkSizes(files: Pick<File, 'size' | 'name'>[]): string | null {
  const big = files.find(f => f.size > IMAGE_MAX_BYTES);
  if (big) return `"${big.name}" lớn hơn ${mb(IMAGE_MAX_BYTES)} sau khi nén. Hãy chọn ảnh khác.`;
  const total = files.reduce((n, f) => n + f.size, 0);
  if (total > REQUEST_MAX_BYTES) return `Tổng dung lượng ảnh ${mb(total)}, vượt giới hạn ${mb(REQUEST_MAX_BYTES)} cho một lần gửi. Hãy bớt ảnh.`;
  return null;
}

/** Thu nhỏ và nén JPEG bằng canvas. Chỉ chạy trong trình duyệt. */
export async function compressImage(file: File): Promise<File> {
  const typeError = checkType(file);
  if (typeError) throw new ImageError(typeError);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ImageError(`Không đọc được ảnh "${file.name}". Hãy thử ảnh khác.`);
  }
  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new ImageError('Trình duyệt không hỗ trợ xử lý ảnh.');
    ctx.fillStyle = '#ffffff'; // PNG trong suốt thành nền trắng khi chuyển sang JPEG
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', IMAGE_JPEG_QUALITY));
    if (!blob) throw new ImageError(`Không nén được ảnh "${file.name}".`);
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } finally {
    bitmap.close();
  }
}

/** Nén cả danh sách rồi kiểm giới hạn; ném ImageError với câu tiếng Việt nếu có vấn đề. */
export async function prepareImages(files: File[]): Promise<File[]> {
  const out = await Promise.all(files.map(compressImage));
  const sizeError = checkSizes(out);
  if (sizeError) throw new ImageError(sizeError);
  return out;
}
