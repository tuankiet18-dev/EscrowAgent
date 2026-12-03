export type DealState =
  | 'DRAFT' | 'AWAITING_FUNDS' | 'LOCKED' | 'SHIPPED' | 'IN_TRANSIT'
  | 'INSPECTION' | 'DISPUTED' | 'DISCOUNT_OFFERED' | 'RETURNING'
  | 'RETURN_SHIPPED' | 'RETURN_IN_TRANSIT' | 'RETURN_DELIVERED' | 'ARBITER'
  | 'RELEASED' | 'REFUNDED' | 'PARTIAL_RELEASE' | 'CANCELLED';

export type Party = 'buyer' | 'seller';
export type Actor = Party | 'carrier' | 'system' | 'arbiter';
export type CarrierStatus =
  | 'picked' | 'delivering' | 'delivered' | 'failed' | 'lost' | 'damaged' | 'returned_to_sender';
export type ShipStatus = 'created' | CarrierStatus;

export type TermKey =
  | 'model' | 'mau' | 'dung_luong' | 'pin_toi_thieu_pct' | 'imei_4_so_cuoi'
  | 'serial_cuoi' | 'chu_ky_sac_toi_da' | 'tinh_trang_khung' | 'tinh_trang_man_hinh'
  | 'phu_kien_kem' | 'bao_hanh' | 'giao_file' | 'so_lan_chinh_sua' | 'khac';
export type ReviewKey = TermKey | 'gia_vnd';
export type Tier = 1 | 2 | 3;
export type Verdict = 'pass' | 'fail' | 'unknown';

export interface Term {
  key: TermKey;
  value: string;
  tier: Tier;
}
export interface ItemIds {
  imei_4_cuoi: string[];
  serial_cuoi: string | null;
}
export interface ReadValue extends ItemIds {
  model: string | null;
  dung_luong_gb: number | null;
  pin_pct: number | null;
  chu_ky_sac: number | null;
  ma_xac_thuc: string | null;
  mo_ta: string | null;
  do_tin_cay: number;
}
/** Dấu hiệu rủi ro lừa đảo AI tìm thấy trong chat (chỉ để cảnh báo, không đổi trạng thái hay tiền). */
export const RISK_KINDS = ['chuyen_truoc', 'ne_ky_quy', 'hoi_thuc', 'doi_kenh', 'gia_bat_thuong'] as const;
export type RiskKind = typeof RISK_KINDS[number];
export interface RiskSignal { loai: RiskKind; trich_dan: string }

export interface ExtractResult {
  san_pham: string;
  gia_vnd: number | null;
  coc_vnd: number | null;
  han_ban_giao: string | null;
  tieu_chi: Term[];
  thong_tin_con_thieu: string[];
  tu_choi_ky_quy: boolean;
  can_xem_ky: ReviewKey[];
  /** Câu trích nguyên văn từ chat làm căn cứ cho từng điều khoản và giá (đã kiểm có thật trong chat). */
  trich_dan?: Partial<Record<TermKey | 'gia_vnd', string>>;
  dau_hieu?: RiskSignal[];
}

export type Effect =
  | { op: 'LOCK' | 'RELEASE' | 'REFUND'; amount: number }
  | { op: 'SPLIT'; toSeller: number; toBuyer: number };

export type DealEvent = { actor: Actor } & (
  | { type: 'CONFIRM'; party: Party; termsVersion: number }
  | { type: 'EDIT_TERMS' | 'DECLINE' | 'CANCEL' | 'FUND' | 'SHIP_EVIDENCE'
      | 'RECEIVE' | 'NOT_RECEIVED' | 'SELLER_REFUND' | 'SELLER_CONTEST' | 'TICK'
      | 'CANCEL_LATE' | 'RETURN_SHIP' }
  | { type: 'CARRIER'; leg: 'out' | 'return'; status: CarrierStatus }
  | { type: 'INSPECT_RESULT'; failedKeys: TermKey[]; buyerAccepts: boolean }
  | { type: 'SELLER_DISCOUNT'; amount: number }
  | { type: 'BUYER_DISCOUNT'; accept: boolean }
  | { type: 'ARBITER_DECIDE'; outcome: 'release' | 'refund' | { split: number }; reason: string }
  | { type: 'RETURN_RECEIVED'; match: boolean; damaged: boolean; note?: string }
);
export interface DealCtx {
  price: number;
  termsVersion: number;
  confirmed: Record<Party, boolean>;
  buyerBalance: number;
  now: number;
  agreedDeadline: number | null;
  shipDeadline: number | null;
  deliveryDeadline: number | null;
  inspectionDeadline: number | null;
  disputeDeadline: number | null;
  offerDeadline: number | null;
  discountOffer: number | null;
  returnDeadline: number | null;
  returnReceiveDeadline: number | null;
  goodsWith: Party | 'carrier' | null;
  inspect: { hasOpenIssue: boolean; idMismatch: boolean };
}
export type ErrorCode = 'IllegalTransition' | 'StaleTerms' | 'InsufficientFunds'
  | 'InvalidAmount' | 'NotYet' | 'Forbidden' | 'MissingNote';

export class DomainError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
    this.name = 'DomainError';
  }
}
