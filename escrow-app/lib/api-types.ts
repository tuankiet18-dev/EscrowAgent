// Đường nối duy nhất giữa giao diện (Kiệt) và máy chủ (Trí): kiểu DealView và body từng route.
// Nguồn: escrow-spec.md mục 10. Máy chủ trả đúng DealView; giao diện chỉ đọc DealView.
// Thêm trường mới: chỉ thêm trường TÙY CHỌN rồi nhắn người kia. Đổi trường có sẵn: nói trước.
import { z } from 'zod';

export const DEAL_STATES = [
  'DRAFT', 'AWAITING_FUNDS', 'LOCKED', 'SHIPPED', 'IN_TRANSIT', 'INSPECTION', 'DISPUTED', 'DISCOUNT_OFFERED',
  'RETURNING', 'RETURN_SHIPPED', 'RETURN_IN_TRANSIT', 'RETURN_DELIVERED', 'ARBITER',
  'RELEASED', 'REFUNDED', 'PARTIAL_RELEASE', 'CANCELLED',
] as const;
export const FINAL_STATES = ['RELEASED', 'REFUNDED', 'PARTIAL_RELEASE', 'CANCELLED'] as const;

export const TERM_KEYS = [
  'model', 'mau', 'dung_luong', 'pin_toi_thieu_pct', 'imei_4_so_cuoi', 'serial_cuoi', 'chu_ky_sac_toi_da',
  'tinh_trang_khung', 'tinh_trang_man_hinh', 'phu_kien_kem', 'bao_hanh', 'giao_file', 'so_lan_chinh_sua', 'khac',
] as const;

export const DealStateSchema = z.enum(DEAL_STATES);
export const ActorSchema = z.enum(['buyer', 'seller', 'carrier', 'system', 'arbiter']);
export const RoleSchema = z.enum(['buyer', 'seller', 'carrier', 'arbiter']);
export const TermKeySchema = z.enum(TERM_KEYS);
export const VerdictSchema = z.enum(['pass', 'fail', 'unknown']);
export const CarrierStatusSchema = z.enum(['picked', 'delivering', 'delivered', 'failed', 'lost', 'damaged', 'returned_to_sender']);
export const ShipStatusSchema = z.union([z.literal('created'), CarrierStatusSchema]);
export const PresetIdSchema = z.enum(['p1', 'p2', 'p3']);

export const TermViewSchema = z.object({
  key: TermKeySchema,
  value: z.string(),
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  // Câu chép nguyên văn từ chat làm căn cứ cho điều khoản này (AI trích, code đã kiểm có thật trong chat).
  quote: z.string().optional(),
  result: VerdictSchema.optional(),
  shown: z.string().nullable().optional(),
  source: z.enum(['code', 'buyer', 'buyer_after_unknown']).optional(),
  note: z.string().optional(),
});

export const ShipmentSchema = z.object({
  leg: z.enum(['out', 'return']),
  waybill: z.string(),
  carrier: z.literal('simulated'),
  status: ShipStatusSchema,
  history: z.array(z.object({ status: ShipStatusSchema, at: z.number(), source: z.literal('simulated') })),
});

export const GateSchema = z.object({
  delivered: z.boolean(), noDispute: z.boolean(), noOpenIssue: z.boolean(), noIdMismatch: z.boolean(),
});

export const DealViewSchema = z.object({
  dealId: z.string(),
  state: DealStateSchema,
  termsVersion: z.number(),
  preset: PresetIdSchema.nullable().optional(), // tùy chọn: deal tạo từ kịch bản mẫu nào
  product: z.string(),
  price: z.number().nullable(),
  deposit: z.number().nullable(),
  deadline: z.string().nullable(),
  terms: z.array(TermViewSchema),
  confirmed: z.object({ buyer: z.boolean(), seller: z.boolean() }),
  warnings: z.array(z.string()),
  canXemKy: z.array(TermKeySchema),
  missingInfo: z.array(z.string()),
  // Số lượt chụp lại còn lại theo từng mục đã chụp lại (mục chưa chụp lại: còn đủ MAX_RETAKES, không có trong bảng).
  retakesLeft: z.record(z.string(), z.number()).optional(),
  refusedEscrow: z.boolean(),
  priceQuote: z.string().optional(),
  // Dấu hiệu lừa đảo AI tìm thấy trong chat, kèm câu trích. Chỉ để cảnh báo trước khi đặt tiền.
  riskSignals: z.array(z.object({ kind: z.string(), label: z.string(), quote: z.string() })).optional(),
  secretCode: z.string().optional(), // chỉ bên bán nhận mã chụp ảnh gói hàng (docs/deal-link-contract.md)
  // Mỗi bên chỉ thấy ví của mình và khoản đang giữ hộ; ví bên kia là null (nhân viên và bàn mô phỏng thấy đủ).
  balances: z.object({ buyer: z.number().nullable(), escrow: z.number(), seller: z.number().nullable() }),
  deadlines: z.object({
    ship: z.number().nullable(), delivery: z.number().nullable(), inspection: z.number().nullable(),
    dispute: z.number().nullable(), offer: z.number().nullable(), return: z.number().nullable(),
    returnReceive: z.number().nullable(),
  }),
  shippedIds: z.object({ imei_4_cuoi: z.array(z.string()), serial_cuoi: z.string().nullable() }).nullable(),
  goodsWith: z.enum(['seller', 'carrier', 'buyer']).nullable(),
  discountOffer: z.number().nullable(),
  gate: GateSchema.nullable(),
  shipments: z.array(ShipmentSchema),
  events: z.array(z.object({
    at: z.number(), actor: ActorSchema, type: z.string(), note: z.string().optional(),
    // Kết quả của sự kiện để nhật ký nói rõ: INSPECT_RESULT là dispute (báo hàng không đúng) hoặc accept; ARBITER_DECIDE là release, refund hoặc split.
    detail: z.string().optional(),
    source: z.literal('simulated').optional(),
  })),
  disputeSummary: z.string().optional(),
  // Danh tính theo link riêng từng bên (docs/ban-dung-that.md). Máy chủ cũ chưa có thì giao diện về chế độ một người xem cả hai bên.
  viewerRole: z.enum(['buyer', 'seller']).optional(),
  /** Bên tạo giao dịch: để màn chào biết ai là người mời. */
  creatorRole: z.enum(['buyer', 'seller']).optional(),
  /** Uy tín của bên kia, chỉ là số đếm; null khi bên kia chưa đăng nhập. */
  counterparty: z.object({ reputation: z.object({ completed: z.number(), refunded: z.number(), split: z.number(), joined: z.string() }).nullable() }).optional(),
  parties: z.object({ buyer: z.boolean(), seller: z.boolean() }).optional(),
  // Chỉ có khi nhân viên đọc (bảng mô phỏng): phiên đích để tua giờ và đặt lại
  sessionId: z.string().optional(),
  clockNow: z.number(),
});
export type DealView = z.infer<typeof DealViewSchema>;
export type TermView = z.infer<typeof TermViewSchema>;
export type Shipment = z.infer<typeof ShipmentSchema>;
export type DealStateName = z.infer<typeof DealStateSchema>;
export type RoleName = z.infer<typeof RoleSchema>;
export type ShipStatusName = z.infer<typeof ShipStatusSchema>;
export type CarrierStatusName = z.infer<typeof CarrierStatusSchema>;
export type PresetId = z.infer<typeof PresetIdSchema>;

export const ApiErrorSchema = z.object({ error: z.string(), message: z.string() });
export type ApiError = z.infer<typeof ApiErrorSchema>;

// Kết quả kiểm hàng: máy chủ trả kèm DealView ở /evidence, /answer.
export const InspectionExtrasSchema = z.object({
  results: z.array(z.object({
    key: TermKeySchema, verdict: VerdictSchema, shown: z.string().nullable().optional(),
    source: z.enum(['code', 'buyer', 'buyer_after_unknown']).optional(), note: z.string().optional(),
  })).optional(),
  needsBuyer: z.array(TermKeySchema).optional(),
  idCheck: z.enum(['match', 'mismatch', 'unknown']).optional(), // /return-receive
});
export const DealResponseSchema = DealViewSchema.extend(InspectionExtrasSchema.shape);
export type DealResponse = z.infer<typeof DealResponseSchema>;

// Body gửi lên từng route (spec mục 10). Vai gửi trong body `{role}`.
export const Bodies = {
  session: z.object({ reset: z.literal(true).optional() }).strict(),
  advance: z.object({ hours: z.number().int().min(1).max(72) }).strict(),
  createDeal: z.object({ chat: z.string(), chatDate: z.string().optional(), preset: PresetIdSchema.optional(), role: z.enum(['buyer', 'seller']).optional() }).strict(),
  terms: z.object({
    role: z.enum(['buyer', 'seller']), termsVersion: z.number().int(),
    terms: z.array(z.object({ key: TermKeySchema, value: z.string() })),
    price: z.number().nullable(), deadline: z.string().nullable(),
  }).strict(),
  confirm: z.object({ role: z.enum(['buyer', 'seller']), termsVersion: z.number().int() }).strict(),
  decline: z.object({ role: z.literal('seller') }).strict(),
  fund: z.object({ role: z.literal('buyer') }).strict(),
  cancel: z.object({ role: z.literal('buyer') }).strict(),
  ship: z.object({ role: z.literal('seller'), usePreset: z.literal(true) }).strict(),
  receive: z.object({ role: z.literal('buyer') }).strict(),
  notReceived: z.object({ role: z.literal('buyer') }).strict(),
  evidence: z.object({ role: z.literal('buyer'), usePreset: z.literal(true) }).strict(),
  answer: z.object({ role: z.literal('buyer'), key: TermKeySchema, verdict: z.enum(['pass', 'fail']), note: z.string().optional() }).strict(),
  inspect: z.object({ role: z.literal('buyer'), buyerAccepts: z.boolean() }).strict(),
  respond: z.object({ role: z.literal('seller'), kind: z.enum(['refund', 'discount', 'contest']), amount: z.number().int().optional() }).strict(),
  discountAnswer: z.object({ role: z.literal('buyer'), accept: z.boolean() }).strict(),
  decide: z.object({
    role: z.literal('arbiter'), reason: z.string(),
    outcome: z.union([z.enum(['release', 'refund']), z.object({ split: z.number().int() })]),
  }).strict(),
  returnShip: z.object({ role: z.literal('buyer') }).strict(),
  returnReceive: z.object({
    role: z.literal('seller'), usePreset: z.literal(true).optional(), match: z.boolean().optional(),
    damaged: z.boolean().optional(), note: z.string().optional(),
  }).strict(),
  carrierWebhook: z.object({ waybill: z.string(), status: CarrierStatusSchema, at: z.number().optional() }).strict(),
} as const;
