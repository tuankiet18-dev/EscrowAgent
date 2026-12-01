import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { DomainError, type Party } from './domain/types';
import type { LedgerTransaction } from './domain/ledger';
import { HttpError, notFound } from './http';

type Sql = LedgerTransaction;
export interface PartyAccess { sessionId: string; role: Party; digest: string }
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const mint = () => randomBytes(32).toString('base64url');
const link = (id: string, token: string) => '/d/' + encodeURIComponent(id) + '#t=' + token;

export function requireStaff(request: Request) {
  const expected = process.env.STAFF_KEY;
  const supplied = request.headers.get('x-staff-key');
  if (!expected || !supplied || !timingSafeEqual(Buffer.from(digest(expected)), Buffer.from(digest(supplied)))) {
    throw new DomainError('Forbidden');
  }
}

export async function sessionForDeal(db: Sql, id: string) {
  const { rows: [deal] } = await db.query<{session_id:string}>('SELECT session_id FROM deals WHERE id=$1', [id]);
  if (!deal) throw notFound();
  return deal.session_id;
}

export async function readAccess(db: Sql, request: Request, id: string): Promise<PartyAccess> {
  const match = /^Bearer ([A-Za-z0-9_-]{32,128})$/i.exec(request.headers.get('authorization') ?? '');
  if (!match) throw notFound();
  const hash = digest(match[1]);
  const { rows: [row] } = await db.query<{session_id:string; role:Party}>(
    'SELECT d.session_id, a.role FROM deals d JOIN deal_access a ON a.deal_id=d.id WHERE d.id=$1 AND a.token_hash=$2',
    [id, hash]);
  if (!row) throw notFound();
  return {sessionId:row.session_id, role:row.role, digest:hash};
}

// Call while holding the deal lock, which also serializes join and rotation.
export async function verifyAccess(tx: Sql, id: string, access: PartyAccess) {
  const {rows} = await tx.query('SELECT 1 FROM deal_access WHERE deal_id=$1 AND role=$2 AND token_hash=$3',
    [id, access.role, access.digest]);
  if (!rows.length) throw notFound();
}

export async function issueAccess(tx: Sql, id: string, creator: Party) {
  const self = mint(), invite = mint();
  const other = creator === 'buyer' ? 'seller' : 'buyer';
  await tx.query(
    'INSERT INTO deal_access(deal_id,role,token_hash,first_seen_at) VALUES ($1,$2,$3,now()),($1,$4,$5,NULL)',
    [id, creator, digest(self), other, digest(invite)]);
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

export async function joinParty(tx: Sql, id: string, role: Party) {
  await tx.query('UPDATE deal_access SET first_seen_at=now() WHERE deal_id=$1 AND role=$2 AND first_seen_at IS NULL', [id, role]);
}

export function privateJson(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control':'private, no-store' } });
}

export function withoutPhotoCode<T extends object>(view: T) {
  const {secretCode: _code, ...safe} = view as T & { secretCode?: string };
  return safe;
}

export async function partyView<T extends object>(tx: Sql, id: string, role: Party, view: T) {
  const {rows} = await tx.query<{role:Party; seen:boolean}>(
    'SELECT role, first_seen_at IS NOT NULL AS seen FROM deal_access WHERE deal_id=$1', [id]);
  const parties = {buyer:false, seller:false};
  for (const row of rows) parties[row.role] = row.seen;
  return { ...(role === 'seller' ? view : withoutPhotoCode(view)), viewerRole:role, parties };
}
