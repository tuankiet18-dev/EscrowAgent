import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { DomainError, type Party } from './domain/types';
import type { LedgerTransaction } from './domain/ledger';
import { accountFromRequest, claimantId } from './auth';
import { openDb } from './db';
import { HttpError, notFound } from './http';
import { reputationOf } from './reputation';

type Sql = LedgerTransaction;
export interface PartyAccess { sessionId: string; role: Party; digest: string }
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const mint = () => randomBytes(32).toString('base64url');
const link = (id: string, token: string) => '/d/' + encodeURIComponent(id) + '#t=' + token;

/** Nhân viên được xác thực bằng một trong hai cách: mã vận hành STAFF_KEY trong header, hoặc đăng nhập tài khoản nhân viên. */
export async function requireStaff(request: Request) {
  const supplied = request.headers.get('x-staff-key');
  if (supplied !== null) {
    const expected = process.env.STAFF_KEY;
    if (expected && timingSafeEqual(Buffer.from(digest(expected)), Buffer.from(digest(supplied)))) return;
    throw new DomainError('Forbidden');
  }
  const account = await accountFromRequest(openDb(), request);
  if (account?.role !== 'staff') throw new DomainError('Forbidden');
}

/** Có phải yêu cầu của nhân viên không (không ném lỗi nếu chỉ là người dùng thường). Header sai mã thì vẫn bị từ chối. */
export async function isStaff(request: Request) {
  if (request.headers.has('x-staff-key')) { await requireStaff(request); return true; }
  if (!request.headers.get('cookie')?.includes('acct=')) return false;
  return (await accountFromRequest(openDb(), request))?.role === 'staff';
}

export async function sessionForDeal(db: Sql, id: string) {
  const { rows: [deal] } = await db.query<{session_id:string}>('SELECT session_id FROM deals WHERE id=$1', [id]);
  if (!deal) throw notFound();
  return deal.session_id;
}

/** REQUIRE_LOGIN=1: tạo giao dịch và mọi thao tác của người mua, người bán đều cần đăng nhập, để biết ai là ai. */
export const loginRequired = () => process.env.REQUIRE_LOGIN === '1';
export const notSignedIn = () => new HttpError(401, 'NotSignedIn', 'Bạn cần đăng nhập để làm việc này.');

export async function readAccess(db: Sql, request: Request, id: string): Promise<PartyAccess> {
  const match = /^Bearer ([A-Za-z0-9_-]{32,128})$/i.exec(request.headers.get('authorization') ?? '');
  if (match) {
    const hash = digest(match[1]);
    const { rows: [row] } = await db.query<{session_id:string; role:Party}>(
      'SELECT d.session_id, a.role FROM deals d JOIN deal_access a ON a.deal_id=d.id WHERE d.id=$1 AND a.token_hash=$2',
      [id, hash]);
    if (row) {
      let usable = true;
      if (loginRequired()) {
        // Link chỉ cho biết vai; người dùng phải đăng nhập, và vai đó thuộc về đúng một tài khoản.
        const claimant = await claimantId(db, request);
        if (!claimant) throw notSignedIn();
        const { rows: [owner] } = await db.query<{account_id:string|null}>(
          'SELECT account_id FROM deal_access WHERE deal_id=$1 AND role=$2', [id, row.role]);
        if (owner?.account_id && owner.account_id !== claimant) {
          // Trình duyệt còn link của bên kia (hai tài khoản dùng chung một máy): bỏ link, xét vai của chính tài khoản này.
          usable = false;
        } else if (!owner?.account_id) {
          await db.query('UPDATE deal_access SET account_id=$3 WHERE deal_id=$1 AND role=$2 AND account_id IS NULL', [id, row.role, claimant]);
        }
      }
      if (usable) return {sessionId:row.session_id, role:row.role, digest:hash};
    }
  }
  // Không có link hợp lệ: người đã đăng nhập và đã nhận vai trong giao dịch này vẫn vào được từ thiết bị khác.
  const claimant = await claimantId(db, request);
  if (!claimant) throw notFound();
  const { rows: [owned] } = await db.query<{session_id:string; role:Party; token_hash:string}>(
    'SELECT d.session_id, a.role, a.token_hash FROM deals d JOIN deal_access a ON a.deal_id=d.id WHERE d.id=$1 AND a.account_id=$2 ORDER BY a.role LIMIT 1',
    [id, claimant]);
  if (!owned) throw notFound();
  return {sessionId:owned.session_id, role:owned.role, digest:owned.token_hash};
}

// Call while holding the deal lock, which also serializes join and rotation.
export async function verifyAccess(tx: Sql, id: string, access: PartyAccess) {
  const {rows} = await tx.query('SELECT 1 FROM deal_access WHERE deal_id=$1 AND role=$2 AND token_hash=$3',
    [id, access.role, access.digest]);
  if (!rows.length) throw notFound();
}

export async function issueAccess(tx: Sql, id: string, creator: Party, accountId: string | null = null) {
  const self = mint(), invite = mint();
  const other = creator === 'buyer' ? 'seller' : 'buyer';
  await tx.query(
    'INSERT INTO deal_access(deal_id,role,token_hash,first_seen_at,account_id) VALUES ($1,$2,$3,now(),$6),($1,$4,$5,NULL,NULL)',
    [id, creator, digest(self), other, digest(invite), accountId]);
  return { self: link(id, self), invite: link(id, invite) };
}

export async function rotateInvite(tx: Sql, id: string, role: Party) {
  const {rows} = await tx.query(
    "SELECT 1 FROM events WHERE deal_id=$1 AND type='DEAL_CREATED' AND payload->>'creatorRole'=$2", [id, role]);
  if (!rows.length) throw new DomainError('Forbidden');
  const token = mint();
  const updated = await tx.query(
    'UPDATE deal_access SET token_hash=$3 WHERE deal_id=$1 AND role<>$2 AND first_seen_at IS NULL RETURNING role',
    [id, role, digest(token)]);
  if (!updated.rows.length) throw new HttpError(409, 'InviteAlreadyUsed', 'The other party has already joined.');
  return { invite: link(id, token) };
}

/** Ghi lần đầu mở link, và gắn vai này với tài khoản đang đăng nhập nếu vai chưa thuộc về ai. */
export async function joinParty(tx: Sql, id: string, role: Party, accountId: string | null = null) {
  await tx.query('UPDATE deal_access SET first_seen_at=now() WHERE deal_id=$1 AND role=$2 AND first_seen_at IS NULL', [id, role]);
  if (accountId) await tx.query('UPDATE deal_access SET account_id=$3 WHERE deal_id=$1 AND role=$2 AND account_id IS NULL', [id, role, accountId]);
}

export function privateJson(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control':'private, no-store' } });
}

export function withoutPhotoCode<T extends object>(view: T) {
  const {secretCode: _code, ...safe} = view as T & { secretCode?: string };
  return safe;
}

/** Ví của bên kia không thuộc về người xem: giấu ở máy chủ, không chỉ trên giao diện. */
export function hideOtherWallet<T extends object>(view: T, role: Party): T {
  const funds = (view as { balances?: { buyer: number | null; escrow: number; seller: number | null } }).balances;
  if (!funds) return view;
  return { ...view, balances: { ...funds, [role === 'buyer' ? 'seller' : 'buyer']: null } };
}

export async function partyView<T extends object>(tx: Sql, id: string, role: Party, view: T) {
  const {rows} = await tx.query<{role:Party; seen:boolean; account:string|null}>(
    'SELECT role, first_seen_at IS NOT NULL AS seen, account_id AS account FROM deal_access WHERE deal_id=$1', [id]);
  const parties = {buyer:false, seller:false};
  for (const row of rows) parties[row.role] = row.seen;
  // Chỉ số đếm của bên kia (không tên, không mã giao dịch khác); null khi bên kia chưa đăng nhập.
  const otherAccount = rows.find(row => row.role !== role)?.account;
  const counterparty = { reputation: otherAccount ? await reputationOf(tx, otherAccount) : null };
  const made = await tx.query<{ creator: Party | null }>(
    "SELECT payload->>'creatorRole' AS creator FROM events WHERE deal_id=$1 AND type='DEAL_CREATED' LIMIT 1", [id]);
  const creatorRole = made.rows[0]?.creator ?? undefined;
  const visible = role === 'seller' ? view : withoutPhotoCode(view);
  return { ...hideOtherWallet(visible, role), viewerRole:role, parties, counterparty, ...(creatorRole ? { creatorRole } : {}) };
}
