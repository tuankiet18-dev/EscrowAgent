import { z } from 'zod';
import { PRICE_MAX, PRICE_MIN } from './config';
import { InvalidSettlementAmount } from './domain/machine';
import { DomainError, type ErrorCode } from './domain/types';

export class HttpError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}
export const notFound = () => new HttpError(404, 'NotFound', 'Không tìm thấy giao dịch trong phiên này.');
export const invalid = () => new HttpError(400, 'InvalidInput', 'Dữ liệu gửi lên chưa hợp lệ.');
const domainErrors: Record<ErrorCode, [number, string]> = {
  IllegalTransition: [409, 'Hành động chưa phù hợp với trạng thái giao dịch.'],
  StaleTerms: [409, 'Bảng cam kết đã thay đổi. Hãy xem lại trước khi xác nhận.'],
  InsufficientFunds: [422, 'Số dư không đủ để thực hiện giao dịch.'],
  InvalidAmount: [422, `Giá phải từ ${PRICE_MIN.toLocaleString('vi-VN')}đ đến ${PRICE_MAX.toLocaleString('vi-VN')}đ. Bấm Sửa thỏa thuận để nhập lại giá.`],
  NotYet: [409, 'Giao dịch chưa đến hạn.'],
  Forbidden: [403, 'Vai hiện tại không được thực hiện hành động này.'],
  MissingNote: [400, 'Hãy bổ sung lý do.'],
};

export function errorResponse(error: unknown) {
  if (error instanceof DomainError) {
    const settlement = error instanceof InvalidSettlementAmount;
    const [status, message] = domainErrors[error.code];
    return Response.json({ error: error.code, message: settlement ? 'Số tiền chia phải lớn hơn 0 và nhỏ hơn giá giao dịch.' : message }, { status: settlement ? 400 : status });
  }
  if (error instanceof HttpError) return Response.json({ error: error.code, message: error.message }, { status: error.status });
  return Response.json({ error: 'InternalError', message: 'Không thể xử lý giao dịch. Vui lòng thử lại.' }, { status: 500 });
}

export async function readJson(request: Request): Promise<unknown> {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    throw new HttpError(415, 'UnsupportedMediaType', 'Yêu cầu này cần dữ liệu JSON.');
  }
  return request.json().catch(() => { throw invalid(); });
}

export function parseBody<T>(raw: unknown, schema: z.ZodType<T>): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    if (parsed.error.issues.some(i => i.path[0] === 'role') && raw && typeof raw === 'object' &&
        'role' in raw && typeof raw.role === 'string') throw new DomainError('Forbidden');
    throw invalid();
  }
  return parsed.data;
}

export async function readBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  return parseBody(await readJson(request), schema);
}
