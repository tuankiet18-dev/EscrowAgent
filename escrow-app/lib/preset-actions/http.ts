import { z } from 'zod';
import { CONF_MIN } from '../config';
import { idsOf, tierOf } from '../domain/terms';
import { DomainError, type ErrorCode, type TermKey } from '../domain/types';
import type { LockedPresetDeal, PresetRunner } from './contract';
import { recordEvidence, inspection, saveCodeResults } from './evidence';

const roles = { ship: 'seller', evidence: 'buyer', answer: 'buyer', inspect: 'buyer' } as const;
type Action = keyof typeof roles;
const presetBody = z.object({ role: z.string(), usePreset: z.literal(true) }).strict();
const answerBody = z.object({ role: z.string(), key: z.string(), verdict: z.enum(['pass', 'fail']), note: z.string().trim().optional() }).strict();
const inspectBody = z.object({ role: z.string(), buyerAccepts: z.boolean() }).strict();

export class PresetHttpError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}

const domainErrors: Record<ErrorCode, [number, string]> = {
  IllegalTransition: [409, 'Hành động chưa phù hợp với trạng thái giao dịch.'],
  StaleTerms: [409, 'Bảng cam kết đã thay đổi. Hãy xem lại trước khi xác nhận.'],
  InsufficientFunds: [422, 'Số dư không đủ để thực hiện giao dịch.'],
  InvalidAmount: [422, 'Số tiền không hợp lệ.'],
  NotYet: [409, 'Giao dịch chưa đến hạn.'],
  Forbidden: [403, 'Vai hiện tại không được thực hiện hành động này.'],
  MissingNote: [400, 'Hãy bổ sung lý do.'],
};

function conflict() { return new PresetHttpError(409, 'IllegalTransition', 'Hành động chưa phù hợp với trạng thái giao dịch.'); }
function invalid() { return new PresetHttpError(400, 'InvalidInput', 'Dữ liệu gửi lên chưa hợp lệ.'); }

async function ship(deal: LockedPresetDeal) {
  if (deal.state !== 'LOCKED' || !deal.presetEvidence) throw conflict();
  const assets = deal.presetEvidence.filter(a => a.stage === 1 && (a.kind === 'package' || a.kind === 'id'));
  const label = assets.find(a => a.kind === 'package')?.cachedRead;
  if (!label) throw conflict();
  const identity = assets.find(a => a.kind === 'id')?.cachedRead;
  const codeFound = label.do_tin_cay >= CONF_MIN && label.ma_xac_thuc === deal.secretCode;
  const shippedIds = identity ? idsOf(identity) : null;
  const warnings: string[] = [];
  if (!codeFound) warnings.push('Chưa thấy mã xác thực trong ảnh. Hãy đặt mã cạnh sản phẩm và chụp lại.');
  if (!shippedIds) warnings.push('Chưa ghi nhận mã nhận diện sản phẩm (IMEI hoặc serial nếu có). Hãy bổ sung để đối chiếu khi giao và trả hàng.');
  await recordEvidence(deal, 1, assets);
  const waybill = await deal.createOutboundShipment();
  await deal.act({ type: 'SHIP_EVIDENCE', actor: 'seller' }, { shippedIds });
  const view = await deal.view();
  return { ...view, codeFound, shippedIds, waybill, warnings: [...new Set([...view.warnings, ...warnings])] };
}

async function evidence(deal: LockedPresetDeal) {
  if (deal.state !== 'INSPECTION' || !deal.presetEvidence) throw conflict();
  const assets = deal.presetEvidence.filter(a => a.stage === 2 && (a.kind === 'inspect' || a.kind === 'unbox'));
  if (!assets.some(a => a.kind === 'inspect')) throw conflict();
  await recordEvidence(deal, 2, assets);
  const { results, gate, needsBuyer, flags } = await inspection(deal);
  const warnings: string[] = [];
  if (!assets.some(a => a.kind === 'unbox' && a.cachedRead.do_tin_cay >= CONF_MIN && a.cachedRead.ma_xac_thuc === deal.secretCode))
    warnings.push('Chưa thấy mã xác thực trong ảnh mở hộp.');
  if (flags.idMismatch) warnings.push('Mã nhận diện không khớp với thông tin lúc gửi. Tiền vẫn được giữ; hãy kiểm tra lại hoặc mở tranh chấp.');
  await saveCodeResults(deal, results);
  await deal.saveInspection(flags);
  const view = await deal.view();
  return { ...view, results, needsBuyer, gate, warnings: [...new Set([...view.warnings, ...warnings])] };
}

async function answer(deal: LockedPresetDeal, body: z.infer<typeof answerBody>) {
  if (deal.state !== 'INSPECTION') throw conflict();
  const term = deal.terms.find(t => t.key === body.key);
  if (!term) throw invalid();
  const previous = await inspection(deal);
  const result = previous.results.find(r => r.key === term.key);
  if (!previous.hasReads || result?.source === 'code') throw conflict();
  if (body.verdict === 'fail' && !body.note) throw new PresetHttpError(400, 'MissingNote', 'Hãy ghi lý do cho tiêu chí không đạt.');
  await deal.tx.query(
    `INSERT INTO answers (deal_id, key, verdict, source, note) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (deal_id,key) DO UPDATE SET verdict=EXCLUDED.verdict, source=EXCLUDED.source, note=EXCLUDED.note`,
    [deal.dealId, term.key, body.verdict, tierOf(term.key) === 1 ? 'buyer_after_unknown' : 'buyer', body.note ?? null]);
  const { results, gate, flags } = await inspection(deal);
  await deal.saveInspection(flags);
  return { results, gate };
}

async function inspect(deal: LockedPresetDeal, buyerAccepts: boolean) {
  if (deal.state !== 'INSPECTION') throw conflict();
  const { results, needsBuyer, hasReads } = await inspection(deal);
  if (!hasReads || needsBuyer.length) throw conflict();
  const failedKeys: TermKey[] = results.filter(r => r.verdict === 'fail').map(r => r.key);
  await deal.act({ type: 'INSPECT_RESULT', actor: 'buyer', failedKeys, buyerAccepts });
  return deal.view();
}

export function presetPost(action: Action, run: PresetRunner) {
  return async (request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> => {
    try {
      if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
        throw new PresetHttpError(415, 'UnsupportedMediaType', 'Yêu cầu này cần dữ liệu JSON.');
      }
      const body: unknown = await request.json().catch(() => { throw invalid(); });
      const { id } = await context.params;
      const result = await run(request, id, async deal => {
        const role = z.object({ role: z.string() }).safeParse(body);
        if (!role.success) throw invalid();
        if (role.data.role !== roles[action]) throw new PresetHttpError(403, 'Forbidden', 'Vai hiện tại không được thực hiện hành động này.');
        if (action === 'ship' || action === 'evidence') {
          if (!presetBody.safeParse(body).success) throw invalid();
          return action === 'ship' ? ship(deal) : evidence(deal);
        }
        if (action === 'answer') {
          const parsed = answerBody.safeParse(body);
          if (!parsed.success) throw invalid();
          return answer(deal, parsed.data);
        }
        const parsed = inspectBody.safeParse(body);
        if (!parsed.success) throw invalid();
        return inspect(deal, parsed.data.buyerAccepts);
      });
      return result instanceof Response ? result : Response.json(result);
    } catch (error) {
      if (error instanceof PresetHttpError) {
        return Response.json({ error: error.code, message: error.message }, { status: error.status });
      }
      if (error instanceof DomainError) {
        const [status, message] = domainErrors[error.code];
        return Response.json({ error: error.code, message }, { status });
      }
      throw error;
    }
  };
}
