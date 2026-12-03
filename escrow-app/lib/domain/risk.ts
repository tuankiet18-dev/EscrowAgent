import type { ExtractResult, RiskKind } from './types';

/** Tên dấu hiệu rủi ro hiện cho người dùng. AI chỉ tìm và trích câu; việc giữ hay chuyển tiền không phụ thuộc vào đây. */
export const RISK_LABEL: Record<RiskKind, string> = {
  chuyen_truoc: 'Đòi chuyển khoản hoặc đặt cọc trước',
  ne_ky_quy: 'Từ chối hoặc né dùng giữ hộ',
  hoi_thuc: 'Hối thúc, ép quyết nhanh',
  doi_kenh: 'Đòi chuyển sang kênh khác hoặc gửi link lạ',
  gia_bat_thuong: 'Giá thấp bất thường',
};

export function riskSignals(extract: Pick<ExtractResult, 'dau_hieu'>) {
  return (extract.dau_hieu ?? []).map(s => ({ kind: s.loai, label: RISK_LABEL[s.loai], quote: s.trich_dan }));
}

/** Câu trích cho điều khoản, chỉ khi giá trị hiện tại vẫn là giá trị AI đọc ra (sửa rồi thì câu cũ không còn là căn cứ). */
export function termQuote(extract: Pick<ExtractResult, 'trich_dan' | 'tieu_chi'>, key: string, value: string) {
  const quote = extract.trich_dan?.[key as keyof NonNullable<ExtractResult['trich_dan']>];
  if (!quote) return undefined;
  return extract.tieu_chi.some(t => t.key === key && t.value === value) ? quote : undefined;
}
