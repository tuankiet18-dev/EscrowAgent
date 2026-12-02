import { randomInt, randomUUID } from 'node:crypto';
import { FINAL_STATES, type DealView, type PresetId } from './api-types';
import { HOUR } from './config';
import { openDb, type Db } from './db';
import { applyEffect, balances, createWallets, type LedgerTransaction } from './domain/ledger';
import { transition } from './domain/machine';
import { ROLE_OF } from './domain/roles';
import { DomainError, type DealCtx, type DealEvent, type DealState, type ExtractResult, type ItemIds, type Term } from './domain/types';
import { HttpError, notFound } from './http';
import type { LockedPresetDeal, PresetRunner } from './preset-actions/contract';
import { inspection } from './preset-actions/evidence';
import { finishUpload, uploadLease } from './preset-actions/upload-lease';
import { presets } from './presets';
import { sessionOffset } from './session';
import { readAccess, verifyAccess, issueAccess, partyView, type PartyAccess } from './deal-access';
import type { Party } from './domain/types';
import { buildView, domainContext, type DealRow } from './view';

interface DealPatch {
  shippedIds?: ItemIds | null;
  edit?: { termsVersion: number; terms: Term[]; price: number | null; deadline: number | null };
  carrierAt?: number;
}

interface ReturnPickup {
  waybill: string;
  at?: number;
}

export class DealTransaction implements LockedPresetDeal {
  constructor(readonly tx: LedgerTransaction, private row: DealRow, readonly now: number,
    private readonly observedState: DealState) {}
  get dealId() { return this.row.id; }
  get state() { return this.row.state; }
  get secretCode() { return this.row.secret_code; }
  get shippedIds() { return this.row.shipped_ids; }
  get terms() { return this.row.terms; }
  get presetEvidence() { return this.row.preset ? presets[this.row.preset].evidence : null; }
  view() { return buildView(this.tx, this.row, this.now); }

  async act(event: DealEvent, patch: DealPatch = {}) {
    if (!['buyer', 'seller', 'carrier', 'system', 'arbiter'].includes(event.actor)) throw new DomainError('IllegalTransition');
    if (!ROLE_OF[event.type]?.includes(event.actor)) throw new DomainError('Forbidden');
    if (event.type === 'FUND' && this.state !== 'AWAITING_FUNDS') {
      const replay = await this.tx.query('SELECT id FROM ledger WHERE deal_id=$1 AND idem_key=$2',
        [this.dealId, 'fund:' + this.dealId]);
      if (replay.rows.length) return;
    }
    // A cancellation waiting behind pickup preparation must be retried against the new state.
    if (event.type === 'CANCEL_LATE' && this.observedState === 'LOCKED' && this.state === 'SHIPPED') {
      throw new DomainError('IllegalTransition');
    }
    const edit = patch.edit;
    if (edit && (event.type !== 'EDIT_TERMS' || edit.termsVersion !== this.row.terms_version)) {
      throw new DomainError('StaleTerms');
    }
    const previous = this.state;
    const occurredAt = event.type === 'CARRIER' ? patch.carrierAt ?? this.now : this.now;
    if (previous === 'INSPECTION' && event.type === 'TICK' && this.row.inspection_deadline !== null &&
        occurredAt >= Number(this.row.inspection_deadline)) {
      const pending = await uploadLease(this, 'evidence');
      // Give an initial upload accepted before the deadline time to complete its OCR.
      if (pending?.active) throw new DomainError('NotYet');
      if (pending) {
        await this.holdInspectionOpen();
        await finishUpload(this, pending.token);
      }
      // Older inspections cached the identity gate before all retakes were considered.
      if (this.shippedIds && !this.row.inspect_flags.idMismatch && (await inspection(this)).flags.idMismatch) {
        await this.saveInspection({ ...this.row.inspect_flags, idMismatch: true });
      }
    }
    // Chỉ lệnh đặt tiền cần số dư ví người mua; các lệnh khác (kể cả TICK khi đọc) khỏi tốn một lượt hỏi sổ cái.
    const buyerBalance = event.type === 'FUND' ? (await balances(this.tx, this.dealId)).buyer : 0;
    const result = transition(previous, event, domainContext(this.row, occurredAt, buyerBalance));
    for (const effect of result.effects) {
      const key = event.type === 'TICK' ? 'tick:' + this.dealId + ':' + previous
        : (effect.op === 'LOCK' ? 'fund' : effect.op.toLowerCase()) + ':' + this.dealId;
      await applyEffect(this.tx, this.dealId, effect, key);
    }
    const c = result.ctx;
    const shippedIds = patch.shippedIds === undefined ? this.shippedIds : patch.shippedIds;
    const { rows } = await this.tx.query<DealRow>(
      `UPDATE deals SET state=$2, terms_version=$3, confirmed_buyer=$4, confirmed_seller=$5,
        ship_deadline=$6, delivery_deadline=$7, inspection_deadline=$8, dispute_deadline=$9, offer_deadline=$10,
        return_deadline=$11, return_receive_deadline=$12, goods_with=$13, discount_offer=$14,
        shipped_ids=$15, terms=$16, price=$17, agreed_deadline=$18 WHERE id=$1 RETURNING *`,
      [this.dealId, result.next, c.termsVersion, c.confirmed.buyer, c.confirmed.seller, c.shipDeadline,
        c.deliveryDeadline, c.inspectionDeadline, c.disputeDeadline, c.offerDeadline, c.returnDeadline,
        c.returnReceiveDeadline, c.goodsWith, c.discountOffer,
        shippedIds === null ? null : JSON.stringify(shippedIds),
        JSON.stringify(edit ? edit.terms : this.terms), edit ? edit.price : this.row.price,
        edit ? edit.deadline : this.row.agreed_deadline]);
    const payload = event.type === 'CARRIER' ? { ...event, source: 'simulated' } : event;
    await this.tx.query('INSERT INTO events (deal_id,at,actor,type,payload) VALUES ($1,$2,$3,$4,$5)',
      [this.dealId, occurredAt, event.actor, event.type, JSON.stringify(payload)]);
    this.row = rows[0];
  }

  async settleDue(pickup?: ReturnPickup) {
    if (pickup && this.state === 'RETURN_SHIPPED' && this.row.return_deadline !== null) {
      const deadline = Number(this.row.return_deadline);
      const pickedAt = pickup.at ?? this.now;
      if (pickedAt <= deadline && deadline <= this.now) {
        // A valid pickup on the waiting waybill takes precedence over its uncommitted timeout.
        const { rows } = await this.tx.query(
          `SELECT 1 FROM shipments WHERE deal_id=$1 AND waybill=$2 AND leg='return'
           AND status='created' AND created_at <= $3`, [this.dealId, pickup.waybill, pickedAt]);
        if (rows.length) return false;
      }
    }
    let changed = false;
    while (!FINAL_STATES.some(state => state === this.state)) {
      try {
        await this.act({ type: 'TICK', actor: 'system' });
      } catch (error) {
        if (error instanceof DomainError && error.code === 'NotYet') break;
        throw error;
      }
      changed = true;
    }
    return changed;
  }

  /** Đơn vị vận chuyển MÔ PHỎNG chạy phía máy chủ: bật bằng CARRIER_AUTO_MS (mili giây giữa hai mốc), mặc định tắt.
   *  Mỗi lần giao dịch được đọc hay thao tác, các mốc đã tới hạn (đã lấy, đang giao, giao xong) được áp dụng bằng đúng
   *  đường đi của webhook (act CARRIER) và đánh dấu raw.auto (nguồn vẫn là 'simulated' theo hợp đồng). Không có hẹn giờ nền: mọi thứ tính theo đồng hồ giao dịch.
   *  Nếu đã có ai gửi mốc bằng tay qua webhook (màn mô phỏng) thì dừng, để người vận hành toàn quyền. Sự cố luôn bấm tay. */
  async advanceSimulatedCarrier() {
    const gap = Number(process.env.CARRIER_AUTO_MS ?? 0);
    if (!Number.isFinite(gap) || gap <= 0) return false;
    // Nhân viên hoặc đơn vị vận chuyển bật "chế độ bấm tay" để dựng sự cố: máy chủ không tự gửi mốc nữa.
    const { rows: [flag] } = await this.tx.query<{ value: string }>("SELECT value FROM app_flags WHERE key='carrier_manual'");
    if (flag?.value === '1') return false;
    const next = { created: 'picked', picked: 'delivering', delivering: 'delivered' } as const;
    let changed = false;
    let deliveredAt: number | null = null;
    for (let guard = 0; guard < 4; guard++) {
      const leg = ['SHIPPED', 'IN_TRANSIT'].includes(this.state) ? 'out'
        : ['RETURN_SHIPPED', 'RETURN_IN_TRANSIT'].includes(this.state) ? 'return' : null;
      if (!leg) break;
      const { rows: [sp] } = await this.tx.query<{ waybill: string; status: keyof typeof next; last_at: string | number; manual: boolean }>(
        `SELECT s.waybill, s.status,
                (SELECT max(e.at) FROM shipment_events e WHERE e.waybill=s.waybill) AS last_at,
                EXISTS(SELECT 1 FROM shipment_events e WHERE e.waybill=s.waybill AND e.status<>'created'
                       AND coalesce(e.raw->>'auto','') <> 'true') AS manual
           FROM shipments s WHERE s.deal_id=$1 AND s.leg=$2 AND s.status IN ('created','picked','delivering')
          ORDER BY s.created_at DESC LIMIT 1`, [this.dealId, leg]);
      if (!sp || sp.manual) break;
      const status = next[sp.status];
      const at = Number(sp.last_at) + gap;
      if (at > this.now) break;
      try {
        await this.act({ type: 'CARRIER', actor: 'carrier', leg, status }, { carrierAt: at });
      } catch (error) {
        if (error instanceof DomainError) break;
        throw error;
      }
      await this.tx.query(
        "INSERT INTO shipment_events(waybill,status,at,source,idem_key,raw) VALUES ($1,$2,$3,'simulated',$4,$5)",
        [sp.waybill, status, at, status === 'delivering' ? null : `carrier:${sp.waybill}:${status}`, JSON.stringify({ auto: true })]);
      await this.tx.query('UPDATE shipments SET status=$2 WHERE waybill=$1', [sp.waybill, status]);
      changed = true;
      if (status === 'delivered') deliveredAt = at;
    }
    // Giao xong muộn có thể làm cửa sổ kiểm hàng đã hết: xử lý ngay như webhook.
    if (deliveredAt !== null && deliveredAt < this.now) await this.settleDue();
    return changed;
  }

  async createShipment(leg: 'out' | 'return') {
    for (let attempt = 0; attempt < 10; attempt++) {
      const waybill = 'VD-' + String(randomInt(100_000)).padStart(5, '0');
      const inserted = await this.tx.query(
        "INSERT INTO shipments(waybill,deal_id,leg,created_at) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING waybill",
        [waybill, this.dealId, leg, this.now]);
      if (!inserted.rows.length) continue;
      await this.tx.query("INSERT INTO shipment_events(waybill,status,at,source) VALUES ($1,'created',$2,'simulated')",
        [waybill, this.now]);
      return waybill;
    }
    throw new HttpError(503, 'WaybillUnavailable', 'Chưa cấp được mã vận đơn. Vui lòng thử lại.');
  }
  async saveInspection(flags: DealCtx['inspect']) {
    await this.tx.query('UPDATE deals SET inspect_flags=$2 WHERE id=$1', [this.dealId, JSON.stringify(flags)]);
    this.row.inspect_flags = flags;
  }

  async holdInspectionOpen() {
    if (!this.row.inspect_flags.hasOpenIssue) {
      await this.saveInspection({ ...this.row.inspect_flags, hasOpenIssue: true });
    }
  }
}

async function lockDeal(tx: LedgerTransaction, sessionId: string, id: string, offset: number | Promise<number>) {
  // The statement snapshot captures the pre-wait state; the locked row is the latest committed version.
  const query = tx.query<DealRow & { observed_state: DealState }>(
    `SELECT d.*, (SELECT before_lock.state FROM deals before_lock WHERE before_lock.id=d.id) AS observed_state
       FROM deals d WHERE d.id=$1 AND d.session_id=$2 FOR UPDATE OF d`, [id, sessionId]);
  // Hỏi đồng hồ phiên và khóa giao dịch cùng lúc (pipeline), thứ tự gửi vẫn là khóa phiên rồi khóa giao dịch.
  const [{ rows }, clock] = await Promise.all([query, offset]);
  if (!rows.length) throw notFound();
  return new DealTransaction(tx, rows[0], Date.now() + clock, rows[0].observed_state);
}

export async function withDeal<T>(db: Db, scope: string | PartyAccess, id: string,
    work: (deal: DealTransaction) => Promise<T>, pickup?: ReturnPickup) {
  const sessionId = typeof scope === 'string' ? scope : scope.sessionId;
  const result = await db.transaction(async tx => {
    // Ba truy vấn độc lập (đồng hồ phiên, khóa giao dịch, quyền truy cập) gửi cùng lúc thay vì nối tiếp.
    const [deal] = await Promise.all([
      lockDeal(tx, sessionId, id, sessionOffset(tx, sessionId)),
      typeof scope !== 'string' ? verifyAccess(tx, id, scope) : undefined,
    ]);
    const settled = await deal.settleDue(pickup);
    const moved = await deal.advanceSimulatedCarrier();
    if (!settled && !moved) return { value: await work(deal) };
    // Preserve already-due settlement if the requested action is no longer legal.
    await tx.query('SAVEPOINT requested_action');
    try {
      return { value: await work(deal) };
    } catch (error) {
      if (!(error instanceof DomainError || error instanceof HttpError)) throw error;
      await tx.query('ROLLBACK TO SAVEPOINT requested_action');
      return { error };
    }
  });
  if ('error' in result) throw result.error;
  return result.value;
}

export function act(db: Db, sessionId: string, id: string, event: DealEvent, patch?: DealPatch): Promise<DealView> {
  return withDeal(db, sessionId, id, async deal => {
    await deal.act(event, patch);
    return deal.view();
  });
}

export const withLockedPresetDeal: PresetRunner = async (request, id, work) => {
  const db = openDb();
  const access = await readAccess(db, request, id);
  return withDeal(db, access, id, async deal =>
    partyView(deal.tx, id, access.role, await work(deal, access.role)));
};

export function createPresetDeal(db: Db, sessionId: string, presetId: PresetId = 'p1') {
  return createDeal(db, sessionId, { preset: presetId });
}

type DealInput = {preset: PresetId} | {extract: ExtractResult; maskedChat: string};

export function createDeal(db: Db, sessionId: string, input: DealInput, expectedStart?: string) {
  return insertDeal(db, sessionId, input, expectedStart, undefined, view => Promise.resolve(view));
}

export function createPartyDeal(db: Db, sessionId: string, input: DealInput, role: Party, expectedStart?: string, accountId: string | null = null) {
  return insertDeal(db, sessionId, input, expectedStart, role, async (view, tx) => {
    const accessLinks = await issueAccess(tx, view.dealId, role, accountId);
    return { ...await partyView(tx, view.dealId, role, view), accessLinks };
  });
}

function insertDeal<T>(db: Db, sessionId: string, input: DealInput, expectedStart: string | undefined,
    creator: Party | undefined, finish: (view: Awaited<ReturnType<typeof buildView>>, tx: LedgerTransaction) => Promise<T>) {
  return db.transaction(async tx => {
    const offset = await sessionOffset(tx, sessionId, false, expectedStart);
    const now = Date.now() + offset;
    const presetId = 'preset' in input ? input.preset : null;
    const extract = 'extract' in input ? { ...input.extract, chat: input.maskedChat } : presets[input.preset].extract(now);
    const code = presetId ? presets[presetId].code : String(randomInt(10_000)).padStart(4, '0');
    const id = randomUUID();
    const { rows } = await tx.query<DealRow>(
      `INSERT INTO deals(id, session_id, state, preset, extract, terms, price, deposit, agreed_deadline, secret_code)
       VALUES ($1,$2,'DRAFT',$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [id, sessionId, presetId, JSON.stringify(extract), JSON.stringify(extract.tieu_chi), extract.gia_vnd, extract.coc_vnd,
        extract.han_ban_giao === null ? null : Date.parse(extract.han_ban_giao), code]);
    await createWallets(tx, sessionId, id);
    await tx.query("INSERT INTO events(deal_id,at,actor,type,payload) VALUES ($1,$2,'system','DEAL_CREATED',$3)",
      [id, now, creator ? JSON.stringify({creatorRole:creator}) : null]);
    return finish(await buildView(tx, rows[0], now), tx);
  });
}

export async function advanceClock(db: Db, sessionId: string, hours: number) {
  return db.transaction(async tx => {
    const offset = await sessionOffset(tx, sessionId, true) + hours * HOUR;
    await tx.query('UPDATE sessions SET clock_offset_ms=clock_offset_ms+$2 WHERE id=$1', [sessionId, hours * HOUR]);
    const { rows } = await tx.query<{id: string}>('SELECT id FROM deals WHERE session_id=$1 ORDER BY id', [sessionId]);
    for (const row of rows) await (await lockDeal(tx, sessionId, row.id, offset)).settleDue();
    return { clockNow: Date.now() + offset };
  });
}
