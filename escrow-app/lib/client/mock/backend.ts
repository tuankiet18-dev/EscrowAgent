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
type Party = 'buyer' | 'seller';
/** Danh tính theo link riêng: mỗi bên một mã. Mã dùng chung giữa các tab (localStorage) nên mở hai tab là hai người. */
interface MockState {
  clock: number; seq: number; deals: Record<string, MockDeal>;
  tokens: Record<string, { dealId: string; role: Party }>; joined: Record<string, Record<Party, boolean>>;
  creators: Record<string, { role: Party; inviteToken: string }>;
}
const fresh = (): MockState => ({ clock: Date.now(), seq: 0, deals: {}, tokens: {}, joined: {}, creators: {} });
const rid = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);

const STORAGE_KEY = 'dealmate-mock-v2';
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

  /** Người đang gọi (nếu có): mã link riêng của một bên. Không có thì là công cụ mô phỏng hoặc test, được làm mọi việc. */
  private viewerToken: string | null = null;

  constructor(private readonly persist = true) {
    this.s = this.load() ?? fresh();
  }

  // ---------- lưu trong localStorage: tải lại trang không mất giao dịch, mở hai tab là hai người ----------
  private load(): MockState | null {
    try {
      if (!this.persist || typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as MockState) : null;
    } catch { return null; }
  }
  private save() {
    try { if (this.persist && typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, JSON.stringify(this.s)); } catch { /* bỏ qua */ }
  }
  /** Đọc lại trạng thái mới nhất từ kho chung, vì tab kia có thể vừa thay đổi. */
  private sync() { const next = this.load(); if (next) this.s = next; }

  /** Chạy một việc với danh tính của một mã link. Mã sai hoặc của giao dịch khác thì 404 như máy chủ thật. */
  asViewer<T>(token: string | null, fn: () => T): T {
    this.viewerToken = token;
    try { return fn(); } finally { this.viewerToken = null; }
  }
  private viewerRole(dealId: string): Party | null {
    const t = this.viewerToken ? this.s.tokens[this.viewerToken] : undefined;
    return t && t.dealId === dealId ? t.role : null;
  }
  /** Đăng nhập bằng link: đánh dấu bên này đã vào, trả vai. */
  join(dealId: string, token: string): Party {
    this.sync();
    const t = this.s.tokens[token];
    if (!t || t.dealId !== dealId) throw new ApiException(404, 'NotFound', 'Link không đúng hoặc đã hết hạn.');
    this.s.joined[dealId] = { ...(this.s.joined[dealId] ?? { buyer: false, seller: false }), [t.role]: true };
    this.save();
    return t.role;
  }
  /** Mở trang bằng link: ghi lần đầu mở link của vai này (lần sau giữ nguyên), trả view theo vai. */
  joinAs(id: string): DealResponse {
    this.sync();
    const d = this.need(id);
    const me = this.viewerRole(id);
    if (!me) throw new ApiException(404, 'NotFound', 'Không tìm thấy giao dịch.');
    this.s.joined[id] = { ...(this.s.joined[id] ?? { buyer: false, seller: false }), [me]: true };
    this.settle(d);
    this.save();
    return this.view(d);
  }
  /** Người tạo đổi link mời khi bên kia chưa vào; link cũ mất hiệu lực ngay. */
  rotateInvite(id: string): { inviteToken: string } {
    this.sync();
    this.need(id);
    const me = this.viewerRole(id);
    const c = this.s.creators[id];
    if (!me || !c || c.role !== me) throw new ApiException(403, 'Forbidden', DOMAIN_ERRORS.Forbidden[1]);
    const other: Party = me === 'buyer' ? 'seller' : 'buyer';
    if (this.s.joined[id]?.[other]) throw new ApiException(409, 'InviteAlreadyUsed', 'Người kia đã vào giao dịch, không đổi link được nữa.');
    delete this.s.tokens[c.inviteToken];
    const inviteToken = rid() + rid();
    this.s.tokens[inviteToken] = { dealId: id, role: other };
    this.s.creators[id] = { role: me, inviteToken };
    this.save();
    return { inviteToken };
  }
  listAll(): { id: string; product: string; state: DealState; price: number | null }[] {
    this.sync();
    return Object.values(this.s.deals).map(d => ({ id: d.id, product: d.product, state: d.state, price: d.price }));
  }

  // ---------- phiên ----------
  reset() { this.s = fresh(); this.save(); }
  advance(hours: number): number {
    this.sync();
    Bodies.advance.parse({ hours });
    this.s.clock += hours * 3_600_000;
    for (const d of Object.values(this.s.deals)) this.settle(d);
    this.save();
    return this.s.clock;
  }
  get clock() { return this.s.clock; }
  hasDeal() { this.sync(); return Object.keys(this.s.deals).length > 0; }

  // ---------- tạo giao dịch ----------
  createDeal(body: Body<'createDeal'>): DealResponse {
    const r = this.createDealAs(body, 'buyer');
    return this.asViewer(null, () => this.view(this.s.deals[r.view.dealId]));
  }

  /** Tạo giao dịch với một vai: trả mã của người tạo và mã mời cho bên kia (link riêng từng bên). */
  createDealAs(body: Body<'createDeal'>, role: Party): { view: DealResponse; token: string; inviteToken: string } {
    this.sync();
    if (!body.preset) {
      if (!body.chat.trim()) throw new ApiException(400, 'InvalidInput', 'Hãy dán đoạn chat mua bán, hoặc chọn một kịch bản mẫu.');
      if (body.chat.length > 6000) throw new ApiException(400, 'InvalidInput', 'Đoạn chat dài quá 6.000 ký tự. Hãy giữ lại phần trao đổi về hàng và giá.');
      throw new ApiException(503, 'AiUnavailable', 'AI chưa được nối ở chế độ mô phỏng. Hãy chọn một kịch bản mẫu để xem toàn bộ luồng.');
    }
    const p: MockPreset = MOCK_PRESETS[body.preset];
    const now = this.s.clock;
    const agreed = p.deliveryDays ? now + p.deliveryDays * DAY : null;
    this.s.seq += 1;
    const id = `d${this.s.seq}-${rid().slice(0, 6)}`;
    const deal: MockDeal = {
      id, preset: p.id, state: 'DRAFT', ctx: newCtx(p.price, now, agreed),
      terms: p.terms.map(t => ({ ...t })), product: p.product, price: p.price,
      deadline: agreed ? new Date(agreed).toISOString() : null, shippedIds: null, secretCode: p.secretCode,
      warnings: [...p.warnings], missingInfo: [...p.missingInfo], refusedEscrow: p.refusedEscrow,
      inspectReads: [], answers: {}, shipments: [], events: [],
      bal: { buyer: START_BALANCE, escrow: 0, seller: 0 }, idCheck: null,
    };
    this.s.deals[id] = deal;
    const other: Party = role === 'buyer' ? 'seller' : 'buyer';
    const token = rid() + rid(), inviteToken = rid() + rid();
    this.s.tokens[token] = { dealId: id, role };
    this.s.tokens[inviteToken] = { dealId: id, role: other };
    this.s.joined[id] = { buyer: role === 'buyer', seller: role === 'seller' };
    this.s.creators[id] = { role, inviteToken };
    this.log(deal, 'system', 'DEAL_CREATED');
    this.save();
    return { view: this.asViewer(token, () => this.view(deal)), token, inviteToken };
  }

  getDeal(id: string): DealResponse {
    this.sync();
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
    this.sync();
    const d = Object.values(this.s.deals).find(x => x.shipments.some(sh => sh.waybill === b.waybill));
    const sp = d?.shipments.find(x => x.waybill === b.waybill);
    if (!d || !sp) throw new ApiException(404, 'NotFound', 'Không tìm thấy vận đơn này.');
    return this.do(d.id, deal => {
      // do() đã đọc lại kho chung nên dùng bản mới của vận đơn, không dùng bản tìm trước đó
      const ship = deal.shipments.find(x => x.waybill === b.waybill);
      if (!ship) throw new ApiException(404, 'NotFound', 'Không tìm thấy vận đơn này.');
      const repeatable = b.status === 'delivering' || b.status === 'failed';
      if (!repeatable && ship.history.some(h => h.status === b.status)) return; // webhook gửi trùng: bỏ qua
      this.run(deal, { type: 'CARRIER', leg: ship.leg, status: b.status, actor: 'carrier' });
      ship.history.push({ status: b.status, at: this.s.clock, source: 'simulated' });
      if (!repeatable || b.status === 'delivering') ship.status = b.status;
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
      if (flags.idMismatch) d.warnings.push('Mã nhận diện không khớp với thông tin lúc gửi. Tiền vẫn được giữ; hãy kiểm tra lại hoặc báo hàng không đúng.');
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
    const d = this.s.deals[id];
    if (!d) throw new ApiException(404, 'NotFound', 'Không tìm thấy giao dịch.');
    // Có danh tính thì mã phải đúng giao dịch này: người lạ không xem được
    if (this.viewerToken !== null && this.viewerRole(id) === null) throw new ApiException(404, 'NotFound', 'Không tìm thấy giao dịch.');
    return d;
  }
  /** Mỗi hành động chạy trong một "giao dịch": lỗi thì hoàn tác toàn bộ, như máy chủ thật. */
  private do(id: string, work: (d: MockDeal) => void): DealResponse {
    this.sync();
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
    const me = this.viewerRole(d.id);
    if (this.viewerToken !== null && ev.actor !== 'system' && ev.actor !== me) {
      throw new ApiException(403, 'Forbidden', DOMAIN_ERRORS.Forbidden[1]);
    }
    const ctx: DealCtx = { ...d.ctx, now: this.s.clock, buyerBalance: d.bal.buyer };
    const r = transition(d.state, ev, ctx);
    for (const e of r.effects) this.money(d, e);
    d.state = r.next;
    d.ctx = r.ctx;
    const detail = ev.type === 'INSPECT_RESULT' ? (ev.failedKeys.length && !ev.buyerAccepts ? 'dispute' : 'accept')
      : ev.type === 'ARBITER_DECIDE' ? (typeof ev.outcome === 'object' ? 'split' : ev.outcome) : undefined;
    this.log(d, ev.actor, ev.type, ev.type === 'CARRIER' ? ev.status : ev.type === 'ARBITER_DECIDE' ? ev.reason : undefined, ev.type === 'CARRIER', detail);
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
  private log(d: MockDeal, actor: DealView['events'][number]['actor'], type: string, note?: string, simulated = false, detail?: string) {
    d.events.push({ at: this.s.clock, actor, type, ...(note ? { note } : {}), ...(detail ? { detail } : {}), ...(simulated ? { source: 'simulated' as const } : {}) });
  }
  private newShipment(d: MockDeal, leg: 'out' | 'return'): Shipment {
    // Mã duy nhất cho từng vận đơn: chuyến trả thay thế phải có mã khác chuyến đã đóng, để mốc không ghi nhầm.
    // Mã vận đơn duy nhất toàn kho (nhiều giao dịch dùng chung một kho): chuyến sau luôn có mã khác chuyến trước.
    const used = Object.values(this.s.deals).reduce((n, x) => n + x.shipments.filter(sh => sh.leg === leg).length, 0);
    const waybill = (leg === 'out' ? 'VD-48213' : 'VD-50927').replace(/\d+$/, n => String(Number(n) + used));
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
  /** Phần riêng của người xem: vai và bên nào đã mở link. Mã mời không nằm trong view (chỉ có ở lần tạo và khi đổi link). */
  private identityFields(d: MockDeal) {
    const viewerRole = this.viewerRole(d.id)!;
    const joined = this.s.joined[d.id] ?? { buyer: false, seller: false };
    const creatorRole = this.s.creators[d.id]?.role;
    return { viewerRole, parties: { ...joined }, ...(creatorRole ? { creatorRole } : {}) };
  }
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
        const preset = MOCK_PRESETS[d.preset];
        const original = preset.terms.find(x => x.key === t.key && x.value === t.value);
        const quote = original ? preset.quotes?.[t.key] : undefined;
        return { ...t, ...(quote ? { quote } : {}), ...(r ? { result: r.verdict, shown: r.shown, ...(r.source ? { source: r.source } : {}), ...(r.note ? { note: r.note } : {}) } : {}) };
      }),
      confirmed: { ...c.confirmed }, warnings: [...d.warnings], canXemKy: [], missingInfo: [...d.missingInfo],
      refusedEscrow: d.refusedEscrow,
      ...(MOCK_PRESETS[d.preset].quotes?.gia_vnd && d.price === MOCK_PRESETS[d.preset].price ? { priceQuote: MOCK_PRESETS[d.preset].quotes!.gia_vnd } : {}),
      riskSignals: [...(MOCK_PRESETS[d.preset].riskSignals ?? [])], ...(this.viewerRole(d.id) === 'buyer' ? {} : { secretCode: d.secretCode }), balances: { ...d.bal },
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
      ...(this.viewerRole(d.id) ? this.identityFields(d) : {}),
      ...(showResults ? {
        results: ins.results.map(r => ({ key: r.key, verdict: r.verdict, shown: r.shown, source: r.source, note: r.note })),
        needsBuyer: ins.results.filter(r => r.verdict === 'unknown').map(r => r.key),
      } : {}),
      ...(d.idCheck && d.state === 'RETURN_DELIVERED' ? { idCheck: d.idCheck } : {}),
    };
  }
}
