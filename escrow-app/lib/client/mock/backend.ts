// MockBackend: máy chủ giả chạy trong trình duyệt để giao diện làm việc khi chưa có máy chủ thật.
// Dùng MÁY TRẠNG THÁI THẬT (lib/domain/machine.ts) và so sánh thật (lib/domain/terms.ts), chỉ thay cơ sở dữ liệu
// bằng bộ nhớ. Nhờ vậy giao diện bị bắt đúng các lỗi trạng thái thật; mỗi khi Trí thêm nhánh mới vào máy trạng thái,
// mock nhận ngay. Sự kiện máy trạng thái chưa hỗ trợ trả lỗi 409 như máy chủ thật.
import { z } from 'zod';
import { DAY, START_BALANCE } from '../../config';
import { transition } from '../../domain/machine';
import { compareTerm, idsOf, sameItem, tierOf } from '../../domain/terms';
import { DomainError } from '../../domain/types';
import type { DealCtx, DealEvent, DealState, Effect, ItemIds, ReadValue, Term, TermKey } from '../../domain/types';
import { Bodies, type DealResponse, type DealView, type PresetId, type Shipment } from '../../api-types';
import { MOCK_PRESETS, type MockPreset } from './presets';

export class ApiException extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}

const DOMAIN_ERRORS = {
  IllegalTransition: [409, 'Hành động chưa phù hợp với trạng thái giao dịch.'],
  StaleTerms: [409, 'Bảng cam kết đã thay đổi. Hãy xem lại trước khi xác nhận.'],
  InsufficientFunds: [422, 'Số dư không đủ để thực hiện giao dịch.'],
  InvalidAmount: [422, 'Số tiền không hợp lệ.'],
  NotYet: [409, 'Giao dịch chưa đến hạn.'],
  Forbidden: [403, 'Vai hiện tại không được thực hiện hành động này.'],
  MissingNote: [400, 'Hãy bổ sung lý do.'],
} as const;

type Body<K extends keyof typeof Bodies> = z.infer<(typeof Bodies)[K]>;
type Answer = { verdict: 'pass' | 'fail'; source: 'buyer' | 'buyer_after_unknown'; note?: string };

interface MockDeal {
  id: string;
  preset: PresetId;
  state: DealState;
  ctx: DealCtx;
  terms: Term[];
  product: string;
  price: number | null;
  deadline: string | null;
  shippedIds: ItemIds | null;
  secretCode: string;
  warnings: string[];
  missingInfo: string[];
  refusedEscrow: boolean;
  inspectReads: ReadValue[];
  answers: Partial<Record<TermKey, Answer>>;
  shipments: Shipment[];
  events: DealView['events'];
  bal: { buyer: number; escrow: number; seller: number };
  idCheck: 'match' | 'mismatch' | 'unknown' | null;
}
interface MockState { clock: number; seq: number; deal: MockDeal | null }

const STORAGE_KEY = 'dealmate-mock-v1';
const READ_FIELD = {
  model: 'model', dung_luong: 'dung_luong_gb', pin_toi_thieu_pct: 'pin_pct', imei_4_so_cuoi: 'imei_4_cuoi',
  serial_cuoi: 'serial_cuoi', chu_ky_sac_toi_da: 'chu_ky_sac',
} as const;

function newCtx(price: number, now: number, agreed: number | null): DealCtx {
  return {
    price, termsVersion: 1, confirmed: { buyer: false, seller: false }, buyerBalance: START_BALANCE, now,
    agreedDeadline: agreed, shipDeadline: null, deliveryDeadline: null, inspectionDeadline: null, disputeDeadline: null,
    offerDeadline: null, discountOffer: null, returnDeadline: null, returnReceiveDeadline: null, goodsWith: null,
    inspect: { hasOpenIssue: false, idMismatch: false },
  };
}

export class MockBackend {
  private s: MockState;

  constructor(private readonly persist = true) {
    this.s = this.load() ?? { clock: Date.now(), seq: 0, deal: null };
  }

  // ---------- lưu trong sessionStorage để tải lại trang không mất giao dịch ----------
  private load(): MockState | null {
    try {
      if (!this.persist || typeof sessionStorage === 'undefined') return null;
      const raw = sessionStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as MockState) : null;
    } catch { return null; }
  }
  private save() {
    try { if (this.persist && typeof sessionStorage !== 'undefined') sessionStorage.setItem(STORAGE_KEY, JSON.stringify(this.s)); } catch { /* bỏ qua */ }
  }

  // ---------- phiên ----------
  reset() { this.s = { clock: Date.now(), seq: 0, deal: null }; this.save(); }
  advance(hours: number): number {
    Bodies.advance.parse({ hours });
    this.s.clock += hours * 3_600_000;
    if (this.s.deal) this.settle(this.s.deal);
    this.save();
    return this.s.clock;
  }
  get clock() { return this.s.clock; }
  hasDeal() { return this.s.deal !== null; }

  // ---------- tạo giao dịch ----------
  createDeal(body: Body<'createDeal'>): DealResponse {
    if (!body.preset) {
      if (!body.chat.trim()) throw new ApiException(400, 'InvalidInput', 'Hãy dán đoạn chat mua bán, hoặc chọn một kịch bản mẫu.');
      if (body.chat.length > 6000) throw new ApiException(400, 'InvalidInput', 'Đoạn chat dài quá 6.000 ký tự. Hãy giữ lại phần trao đổi về hàng và giá.');
      throw new ApiException(503, 'AiUnavailable', 'AI chưa được nối ở chế độ mô phỏng. Hãy chọn một kịch bản mẫu để xem toàn bộ luồng.');
    }
    const p: MockPreset = MOCK_PRESETS[body.preset];
    const now = this.s.clock;
    const agreed = p.deliveryDays ? now + p.deliveryDays * DAY : null;
    this.s.seq += 1;
    this.s.deal = {
      id: `mock-${this.s.seq}`, preset: p.id, state: 'DRAFT', ctx: newCtx(p.price, now, agreed),
      terms: p.terms.map(t => ({ ...t })), product: p.product, price: p.price,
      deadline: agreed ? new Date(agreed).toISOString() : null, shippedIds: null, secretCode: p.secretCode,
      warnings: [...p.warnings], missingInfo: [...p.missingInfo], refusedEscrow: p.refusedEscrow,
      inspectReads: [], answers: {}, shipments: [], events: [],
      bal: { buyer: START_BALANCE, escrow: 0, seller: 0 }, idCheck: null,
    };
    this.log(this.s.deal, 'system', 'DEAL_CREATED');
    this.save();
    return this.view(this.s.deal);
  }

  getDeal(id: string): DealResponse {
    const d = this.need(id);
    this.settle(d);
    this.save();
    return this.view(d);
  }

  // ---------- hành động: mỗi hàm gọi act() như máy chủ thật ----------
  editTerms(id: string, b: Body<'terms'>): DealResponse {
    return this.do(id, d => {
      this.run(d, { type: 'EDIT_TERMS', actor: b.role });
      d.terms = b.terms.map(t => ({ key: t.key, value: t.value, tier: tierOf(t.key) }));
      d.price = b.price; d.ctx.price = b.price ?? 0; d.deadline = b.deadline;
    });
  }
  confirm(id: string, b: Body<'confirm'>): DealResponse {
    return this.do(id, d => this.run(d, { type: 'CONFIRM', party: b.role, termsVersion: b.termsVersion, actor: b.role }));
  }
  decline(id: string, _b: Body<'decline'>): DealResponse { return this.do(id, d => this.run(d, { type: 'DECLINE', actor: 'seller' })); }
  fund(id: string, _b: Body<'fund'>): DealResponse {
    return this.do(id, d => {
      if (d.state === 'LOCKED') return; // bấm hai lần: chỉ khóa một lần
      this.run(d, { type: 'FUND', actor: 'buyer' });
    });
  }
  cancel(id: string, _b: Body<'cancel'>): DealResponse {
    return this.do(id, d => {
      const late = d.state === 'LOCKED' || d.state === 'SHIPPED';
      this.run(d, { type: late ? 'CANCEL_LATE' : 'CANCEL', actor: 'buyer' });
    });
  }
  ship(id: string, _b: Body<'ship'>): DealResponse {
    return this.do(id, d => {
      if (d.state !== 'LOCKED') throw new ApiException(409, 'IllegalTransition', DOMAIN_ERRORS.IllegalTransition[1]);
      const p = MOCK_PRESETS[d.preset];
      const codeFound = p.package.do_tin_cay >= 0.8 && p.package.ma_xac_thuc === d.secretCode;
      d.shippedIds = idsOf(p.idShip);
      if (!codeFound) d.warnings.push('Chưa thấy mã xác thực trong ảnh. Hãy đặt mã cạnh sản phẩm và chụp lại.');
      if (!d.shippedIds) d.warnings.push('Chưa ghi nhận mã nhận diện sản phẩm (IMEI hoặc serial nếu có). Hãy bổ sung để đối chiếu khi giao và trả hàng.');
      this.run(d, { type: 'SHIP_EVIDENCE', actor: 'seller' });
      d.shipments.push(this.newShipment(d, 'out'));
    });
  }
  receive(id: string, _b: Body<'receive'>): DealResponse { return this.do(id, d => this.run(d, { type: 'RECEIVE', actor: 'buyer' })); }
  notReceived(id: string, _b: Body<'notReceived'>): DealResponse { return this.do(id, d => this.run(d, { type: 'NOT_RECEIVED', actor: 'buyer' })); }

  carrierWebhook(b: Body<'carrierWebhook'>): DealResponse {
    const d = this.s.deal;
    const sp = d?.shipments.find(x => x.waybill === b.waybill);
    if (!d || !sp) throw new ApiException(404, 'NotFound', 'Không tìm thấy vận đơn trong phiên này.');
    return this.do(d.id, deal => {
      const repeatable = b.status === 'delivering' || b.status === 'failed';
      if (!repeatable && sp.history.some(h => h.status === b.status)) return; // webhook gửi trùng: bỏ qua
      this.run(deal, { type: 'CARRIER', leg: sp.leg, status: b.status, actor: 'carrier' });
      sp.history.push({ status: b.status, at: this.s.clock, source: 'simulated' });
      if (!repeatable || b.status === 'delivering') sp.status = b.status;
    });
  }

  evidence(id: string, _b: Body<'evidence'>): DealResponse {
    return this.do(id, d => {
      if (d.state !== 'INSPECTION') throw new ApiException(409, 'IllegalTransition', DOMAIN_ERRORS.IllegalTransition[1]);
      const p = MOCK_PRESETS[d.preset];
      d.inspectReads = [p.inspect];
      const unboxOk = p.unbox.do_tin_cay >= 0.8 && p.unbox.ma_xac_thuc === d.secretCode;
      if (!unboxOk) d.warnings.push('Chưa thấy mã xác thực trong ảnh mở hộp.');
      const flags = this.inspection(d).flags;
      d.ctx.inspect = flags;
      if (flags.idMismatch) d.warnings.push('Mã nhận diện không khớp với thông tin lúc gửi. Tiền vẫn được giữ; hãy kiểm tra lại hoặc mở tranh chấp.');
    });
  }
  answer(id: string, b: Body<'answer'>): DealResponse {
    return this.do(id, d => {
      if (d.state !== 'INSPECTION' || !d.inspectReads.length) throw new ApiException(409, 'IllegalTransition', DOMAIN_ERRORS.IllegalTransition[1]);
      const cur = this.inspection(d).results.find(r => r.key === b.key);
      if (!cur) throw new ApiException(400, 'InvalidInput', 'Dữ liệu gửi lên chưa hợp lệ.');
      if (cur.source === 'code') throw new ApiException(409, 'IllegalTransition', 'Tiêu chí này hệ thống đã chấm, không sửa được.');
      if (b.verdict === 'fail' && !b.note?.trim()) throw new ApiException(400, 'MissingNote', 'Hãy ghi lý do cho tiêu chí không đạt.');
      d.answers[b.key] = { verdict: b.verdict, source: tierOf(b.key) === 1 ? 'buyer_after_unknown' : 'buyer', note: b.note?.trim() || undefined };
      d.ctx.inspect = this.inspection(d).flags;
    });
  }
  inspect(id: string, b: Body<'inspect'>): DealResponse {
    return this.do(id, d => {
      const ins = this.inspection(d);
      if (d.state !== 'INSPECTION' || !d.inspectReads.length || ins.results.some(r => r.verdict === 'unknown')) {
        throw new ApiException(409, 'IllegalTransition', DOMAIN_ERRORS.IllegalTransition[1]);
      }
      const failedKeys = ins.results.filter(r => r.verdict === 'fail').map(r => r.key);
      this.run(d, { type: 'INSPECT_RESULT', failedKeys, buyerAccepts: b.buyerAccepts, actor: 'buyer' });
    });
  }
  respond(id: string, b: Body<'respond'>): DealResponse {
    return this.do(id, d => {
      if (b.kind === 'refund') this.run(d, { type: 'SELLER_REFUND', actor: 'seller' });
      else if (b.kind === 'contest') this.run(d, { type: 'SELLER_CONTEST', actor: 'seller' });
      else {
        this.run(d, { type: 'SELLER_DISCOUNT', amount: b.amount ?? 0, actor: 'seller' });
        d.ctx.discountOffer = b.amount ?? null;
      }
    });
  }
  discountAnswer(id: string, b: Body<'discountAnswer'>): DealResponse {
    return this.do(id, d => this.run(d, { type: 'BUYER_DISCOUNT', accept: b.accept, actor: 'buyer' }));
  }
  decide(id: string, b: Body<'decide'>): DealResponse {
    return this.do(id, d => this.run(d, { type: 'ARBITER_DECIDE', outcome: b.outcome, reason: b.reason.trim(), actor: 'arbiter' }));
  }
  returnShip(id: string, _b: Body<'returnShip'>): DealResponse {
    return this.do(id, d => {
      this.run(d, { type: 'RETURN_SHIP', actor: 'buyer' });
      d.shipments.push(this.newShipment(d, 'return'));
    });
  }
  returnReceive(id: string, b: Body<'returnReceive'>): DealResponse {
    return this.do(id, d => {
      if (d.state !== 'RETURN_DELIVERED') throw new ApiException(409, 'IllegalTransition', DOMAIN_ERRORS.IllegalTransition[1]);
      if (b.usePreset) { d.idCheck = sameItem(d.shippedIds, MOCK_PRESETS[d.preset].idReturn); return; }
      const check = d.idCheck;
      const match = check === 'match' || check === 'mismatch' ? check === 'match' : b.match;
      if (match === undefined || b.damaged === undefined) throw new ApiException(400, 'InvalidInput', 'Hãy xác nhận mã định danh và tình trạng hàng.');
      this.run(d, { type: 'RETURN_RECEIVED', match, damaged: b.damaged, note: b.note?.trim() || undefined, actor: 'seller' });
    });
  }

  // ---------- lõi ----------
  private need(id: string): MockDeal {
    if (!this.s.deal || this.s.deal.id !== id) throw new ApiException(404, 'NotFound', 'Không tìm thấy giao dịch.');
    return this.s.deal;
  }
  /** Mỗi hành động chạy trong một "giao dịch": lỗi thì hoàn tác toàn bộ, như máy chủ thật. */
  private do(id: string, work: (d: MockDeal) => void): DealResponse {
    const d = this.need(id);
    const snapshot = JSON.stringify(this.s);
    try {
      this.settle(d);
      work(d);
      this.save();
      return this.view(d);
    } catch (e) {
      this.s = JSON.parse(snapshot) as MockState;
      if (e instanceof DomainError) {
        const [status, message] = DOMAIN_ERRORS[e.code];
        throw new ApiException(status, e.code, message);
      }
      throw e;
    }
  }
  private run(d: MockDeal, ev: DealEvent) {
    const ctx: DealCtx = { ...d.ctx, now: this.s.clock, buyerBalance: d.bal.buyer };
    const r = transition(d.state, ev, ctx);
    for (const e of r.effects) this.money(d, e);
    d.state = r.next;
    d.ctx = r.ctx;
    this.log(d, ev.actor, ev.type, ev.type === 'CARRIER' ? ev.status : ev.type === 'ARBITER_DECIDE' ? ev.reason : undefined, ev.type === 'CARRIER');
  }
  private settle(d: MockDeal) {
    for (let i = 0; i < 12; i++) {
      try { this.run(d, { type: 'TICK', actor: 'system' }); } catch { return; }
    }
  }
  private money(d: MockDeal, e: Effect) {
    if (e.op === 'SPLIT') { d.bal.escrow -= e.toBuyer + e.toSeller; d.bal.buyer += e.toBuyer; d.bal.seller += e.toSeller; }
    else if (e.op === 'LOCK') { d.bal.buyer -= e.amount; d.bal.escrow += e.amount; }
    else if (e.op === 'RELEASE') { d.bal.escrow -= e.amount; d.bal.seller += e.amount; }
    else { d.bal.escrow -= e.amount; d.bal.buyer += e.amount; }
  }
  private log(d: MockDeal, actor: DealView['events'][number]['actor'], type: string, note?: string, simulated = false) {
    d.events.push({ at: this.s.clock, actor, type, ...(note ? { note } : {}), ...(simulated ? { source: 'simulated' as const } : {}) });
  }
  private newShipment(d: MockDeal, leg: 'out' | 'return'): Shipment {
    // Mã duy nhất cho từng vận đơn: chuyến trả thay thế phải có mã khác chuyến đã đóng, để mốc không ghi nhầm.
    const waybill = (leg === 'out' ? 'VD-48213' : 'VD-50927').replace(/\d+$/, n => String(Number(n) + d.shipments.filter(s => s.leg === leg).length));
    return { leg, waybill, carrier: 'simulated', status: 'created', history: [{ status: 'created', at: this.s.clock, source: 'simulated' }] };
  }

  // ---------- kiểm hàng: so sánh bằng code (lib/domain/terms.ts) ----------
  private inspection(d: MockDeal) {
    const read = d.inspectReads[0] ?? null;
    const results = d.terms.map(t => {
      let verdict: 'pass' | 'fail' | 'unknown' = read ? compareTerm(t, read) : 'unknown';
      let shown: string | null = null;
      const field = (READ_FIELD as Record<string, keyof ReadValue>)[t.key];
      if (read && field) {
        const v = read[field];
        shown = Array.isArray(v) ? (v.join(', ') || null) : v === null || v === undefined ? null : String(v);
      } else if (read && tierOf(t.key) === 2) shown = read.mo_ta;
      let source: 'code' | 'buyer' | 'buyer_after_unknown' | undefined = verdict !== 'unknown' ? 'code' : undefined;
      const a = d.answers[t.key];
      if (verdict === 'unknown' && a) { verdict = a.verdict; source = a.source; }
      return { key: t.key, verdict, shown, source, note: a?.note };
    });
    const flags = {
      hasOpenIssue: !!read && results.some(r => r.verdict !== 'pass'),
      idMismatch: !!read && sameItem(d.shippedIds, read) === 'mismatch',
    };
    return { results, flags };
  }

  // ---------- DealView ----------
  private view(d: MockDeal): DealResponse {
    const ins = this.inspection(d);
    const showResults = d.inspectReads.length > 0 && !['DRAFT', 'AWAITING_FUNDS', 'LOCKED', 'SHIPPED', 'IN_TRANSIT'].includes(d.state);
    const resultOf = new Map(ins.results.map(r => [r.key, r]));
    const c = d.ctx;
    return {
      dealId: d.id, state: d.state, termsVersion: c.termsVersion, preset: d.preset, product: d.product, price: d.price,
      deposit: null, deadline: d.deadline,
      terms: d.terms.map(t => {
        const r = showResults ? resultOf.get(t.key) : undefined;
        return { ...t, ...(r ? { result: r.verdict, shown: r.shown, ...(r.source ? { source: r.source } : {}), ...(r.note ? { note: r.note } : {}) } : {}) };
      }),
      confirmed: { ...c.confirmed }, warnings: [...d.warnings], canXemKy: [], missingInfo: [...d.missingInfo],
      refusedEscrow: d.refusedEscrow, secretCode: d.secretCode, balances: { ...d.bal },
      deadlines: {
        ship: c.shipDeadline, delivery: c.deliveryDeadline, inspection: c.inspectionDeadline, dispute: c.disputeDeadline,
        offer: c.offerDeadline, return: c.returnDeadline, returnReceive: c.returnReceiveDeadline,
      },
      shippedIds: d.shippedIds, goodsWith: c.goodsWith, discountOffer: c.discountOffer,
      gate: d.state === 'INSPECTION'
        ? { delivered: true, noDispute: true, noOpenIssue: !ins.flags.hasOpenIssue, noIdMismatch: !ins.flags.idMismatch }
        : null,
      shipments: d.shipments.map(s => ({ ...s, history: s.history.map(h => ({ ...h })) })),
      events: d.events.map(e => ({ ...e })), clockNow: this.s.clock,
      ...(showResults ? {
        results: ins.results.map(r => ({ key: r.key, verdict: r.verdict, shown: r.shown, source: r.source, note: r.note })),
        needsBuyer: ins.results.filter(r => r.verdict === 'unknown').map(r => r.key),
      } : {}),
      ...(d.idCheck && d.state === 'RETURN_DELIVERED' ? { idCheck: d.idCheck } : {}),
    };
  }
}
