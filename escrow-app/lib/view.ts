import { DealResponseSchema, type DealResponse, type Shipment, type PresetId } from './api-types';
import { balances, type LedgerTransaction } from './domain/ledger';
import type { Actor, DealCtx, DealState, ExtractResult, ItemIds, Term } from './domain/types';
import { returnIdentity } from './preset-actions/return-identity';
import { riskSignals, termQuote } from './domain/risk';
import { inspection, photoWarnings } from './preset-actions/evidence';
import { MAX_RETAKES } from './config';

type SqlNumber = number | string | null;
export function numeric(value: SqlNumber): number | null {
  return value === null ? null : Number(value);
}
export interface DealRow {
  id: string; preset: PresetId | null; state: DealState; terms_version: number; terms: Term[];
  price: SqlNumber; deposit: SqlNumber; agreed_deadline: SqlNumber; ship_deadline: SqlNumber;
  delivery_deadline: SqlNumber; inspection_deadline: SqlNumber; dispute_deadline: SqlNumber;
  offer_deadline: SqlNumber; return_deadline: SqlNumber; return_receive_deadline: SqlNumber;
  confirmed_buyer: boolean; confirmed_seller: boolean; shipped_ids: ItemIds | null;
  goods_with: DealCtx['goodsWith']; discount_offer: SqlNumber; inspect_flags: DealCtx['inspect'];
  extract: ExtractResult; secret_code: string;
}

export function domainContext(row: DealRow, now: number, buyerBalance: number): DealCtx {
  return {
    now, buyerBalance, price: numeric(row.price) ?? 0, termsVersion: row.terms_version,
    confirmed: {buyer: row.confirmed_buyer, seller: row.confirmed_seller},
    agreedDeadline: numeric(row.agreed_deadline), shipDeadline: numeric(row.ship_deadline),
    deliveryDeadline: numeric(row.delivery_deadline), inspectionDeadline: numeric(row.inspection_deadline),
    disputeDeadline: numeric(row.dispute_deadline), offerDeadline: numeric(row.offer_deadline),
    returnDeadline: numeric(row.return_deadline), returnReceiveDeadline: numeric(row.return_receive_deadline),
    goodsWith: row.goods_with, discountOffer: numeric(row.discount_offer), inspect: row.inspect_flags,
  };
}

// The caller has established ownership and locked this deal for the duration of the read.
export async function buildView(tx: LedgerTransaction, row: DealRow, now: number): Promise<DealResponse> {
  const funds = await balances(tx, row.id);
  const ctx = domainContext(row, now, funds.buyer);
  const inspected = await inspection({ tx, dealId: row.id, terms: row.terms, shippedIds: row.shipped_ids });
  const {rows: storedShipments} = await tx.query<Shipment>(`
    SELECT s.leg, s.waybill, s.carrier, s.status,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('status', e.status, 'at', e.at, 'source', e.source)
          ORDER BY e.id) FROM shipment_events e WHERE e.waybill=s.waybill), '[]'::jsonb) AS history
    FROM shipments s WHERE s.deal_id=$1 ORDER BY s.created_at, s.waybill`, [row.id]);
  const shipments = storedShipments.map(shipment => {
    // Older webhook writes saved the failed attempt as the shipment's current status.
    if (shipment.status !== 'failed') return shipment;
    const progress = shipment.history.findLast(event => event.status !== 'failed');
    return progress ? { ...shipment, status: progress.status } : shipment;
  });
  const {rows: events} = await tx.query<{
    at: number | string; actor: Actor; type: string; source: string | null; note: string | null; detail: string | null;
  }>(`
    SELECT at, actor, type, payload->>'source' AS source,
      CASE WHEN type='CARRIER' THEN payload->>'status'
           WHEN type='RETURN_RECEIVED' THEN payload->>'note'
           WHEN type='ARBITER_DECIDE' THEN payload->>'reason' END AS note,
      CASE WHEN type='INSPECT_RESULT' THEN CASE WHEN jsonb_array_length(COALESCE(payload->'failedKeys','[]'::jsonb)) > 0 AND NOT COALESCE((payload->>'buyerAccepts')::boolean,false) THEN 'dispute' ELSE 'accept' END
           WHEN type='ARBITER_DECIDE' THEN CASE WHEN jsonb_typeof(payload->'outcome')='object' THEN 'split' ELSE payload->>'outcome' END END AS detail
    FROM events WHERE deal_id=$1 ORDER BY id`, [row.id]);
  const warnings = await photoWarnings(tx, row.id, row.secret_code, row.shipped_ids, inspected.hasReads);
  if (row.extract.tu_choi_ky_quy) warnings.push('Đoạn chat có dấu hiệu đề nghị chuyển tiền trước hoặc không dùng ký quỹ. Hãy cân nhắc rủi ro trước khi thanh toán. Bạn vẫn có thể gửi đề nghị ký quỹ.');
  if (row.extract.can_xem_ky.includes('gia_vnd')) warnings.push('Giá trong đoạn chat cần được hai bên kiểm tra lại trước khi xác nhận.');
  if (numeric(row.deposit)) warnings.push('Khoản đã chuyển ngoài hệ thống không được bảo vệ.');
  const idMismatch = ctx.inspect.idMismatch || inspected.flags.idMismatch;
  if (idMismatch) warnings.push('Mã nhận diện không khớp với thông tin lúc gửi. Tiền vẫn được giữ; hãy kiểm tra lại hoặc báo hàng không đúng.');
  const { rows: retaken } = await tx.query<{ kind: string; n: number }>(
    "SELECT kind, count(*)::int AS n FROM evidence WHERE deal_id=$1 AND stage=2 AND kind LIKE 'retake:%' GROUP BY kind", [row.id]);
  const retakesLeft = Object.fromEntries(retaken.map(r => [r.kind.slice('retake:'.length), Math.max(0, MAX_RETAKES - r.n)]));
  const idCheck = row.return_receive_deadline === null ? undefined : await returnIdentity(tx, row.id, row.shipped_ids);
  return DealResponseSchema.parse({
    idCheck,
    dealId: row.id, preset: row.preset, state: row.state, termsVersion: ctx.termsVersion,
    product: row.extract.san_pham, price: numeric(row.price), deposit: numeric(row.deposit),
    deadline: ctx.agreedDeadline === null ? null : new Date(ctx.agreedDeadline).toISOString(),
    terms: row.terms.map((term, i) => {
      const quote = termQuote(row.extract, term.key, term.value);
      const cited = quote ? { ...term, quote } : term;
      if (!inspected.hasReads) return cited;
      const { verdict, shown, source, note } = inspected.results[i];
      return { ...cited, result: verdict, shown, source, note };
    }),
    results: inspected.hasReads ? inspected.results : [],
    needsBuyer: inspected.hasReads ? inspected.needsBuyer : [],
    confirmed: ctx.confirmed, warnings, canXemKy: row.extract.can_xem_ky.filter(key => key !== 'gia_vnd'),
    missingInfo: row.extract.thong_tin_con_thieu, retakesLeft, refusedEscrow: row.extract.tu_choi_ky_quy,
    priceQuote: row.extract.trich_dan?.gia_vnd && numeric(row.price) === row.extract.gia_vnd ? row.extract.trich_dan.gia_vnd : undefined,
    riskSignals: riskSignals(row.extract),
    secretCode: row.secret_code, balances: funds, shippedIds: row.shipped_ids,
    goodsWith: ctx.goodsWith, discountOffer: ctx.discountOffer,
    deadlines: { ship: ctx.shipDeadline, delivery: ctx.deliveryDeadline, inspection: ctx.inspectionDeadline,
      dispute: ctx.disputeDeadline, offer: ctx.offerDeadline, return: ctx.returnDeadline, returnReceive: ctx.returnReceiveDeadline },
    gate: row.state === 'INSPECTION' ? { delivered: true, noDispute: true, noOpenIssue: !ctx.inspect.hasOpenIssue, noIdMismatch: !idMismatch } : null,
    shipments, events: events.map(e => ({ ...e, at: Number(e.at), source: e.source ?? undefined, note: e.note ?? undefined, detail: e.detail ?? undefined })), clockNow: now,
  });
}
