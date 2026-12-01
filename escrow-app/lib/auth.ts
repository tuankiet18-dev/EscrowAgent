// Tài khoản đăng nhập. Người mua và người bán vẫn vào giao dịch bằng link riêng; tài khoản chỉ giúp họ mở lại
// giao dịch của mình ở thiết bị khác và cho nhân viên DealMate vào bàn làm việc mà không dán mã vận hành.
// Mật khẩu: scrypt kèm muối. Phiên: mã ngẫu nhiên trong cookie HttpOnly, trong cơ sở dữ liệu chỉ có băm SHA-256.
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import type { LedgerTransaction } from './domain/ledger';
import { HttpError } from './http';

type Sql = Pick<LedgerTransaction, 'query'>;
export type AccountRole = 'user' | 'staff' | 'carrier';
export interface Account { id: string; email: string; name: string; role: AccountRole }

export const SESSION_DAYS = 7;
const COOKIE = 'acct';
const sha = (v: string) => createHash('sha256').update(v).digest('hex');
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password, salt, 64, (e, key) => (e ? reject(e) : resolve(key))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return { salt: salt.toString('hex'), hash: (await derive(password, salt)).toString('hex') };
}

export async function verifyPassword(password: string, saltHex: string, hashHex: string) {
  const got = await derive(password, Buffer.from(saltHex, 'hex'));
  const want = Buffer.from(hashHex, 'hex');
  return got.length === want.length && timingSafeEqual(got, want);
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function accountCookieToken(request: Request): string | null {
  return request.headers.get('cookie')?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]{43})(?=;|$)`))?.[1] ?? null;
}

export async function accountFromRequest(db: Sql, request: Request): Promise<Account | null> {
  const token = accountCookieToken(request);
  if (!token) return null;
  const { rows: [row] } = await db.query<Account>(
    `SELECT a.id, a.email, a.name, a.role FROM account_sessions s JOIN accounts a ON a.id=s.account_id
      WHERE s.token_hash=$1 AND s.expires_at > now()`, [sha(token)]);
  return row ?? null;
}

/** Tài khoản người dùng thường đang đăng nhập (nhân viên và đơn vị vận chuyển không gắn vào giao dịch). */
export async function claimantId(db: Sql, request: Request) {
  const account = await accountFromRequest(db, request);
  return account?.role === 'user' ? account.id : null;
}

export async function requireAccount(db: Sql, request: Request) {
  const account = await accountFromRequest(db, request);
  if (!account) throw new HttpError(401, 'NotSignedIn', 'Bạn cần đăng nhập để làm việc này.');
  return account;
}

export async function startAccountSession(db: Sql, accountId: string) {
  await db.query('DELETE FROM account_sessions WHERE expires_at < now()');
  const token = randomBytes(32).toString('base64url');
  await db.query(
    `INSERT INTO account_sessions(token_hash, account_id, expires_at) VALUES ($1,$2, now() + make_interval(days => $3))`,
    [sha(token), accountId, SESSION_DAYS]);
  return token;
}

export async function endAccountSession(db: Sql, request: Request) {
  const token = accountCookieToken(request);
  if (token) await db.query('DELETE FROM account_sessions WHERE token_hash=$1', [sha(token)]);
}

export function withAccountCookie(response: Response, token: string | null) {
  const attrs = 'Path=/; HttpOnly; SameSite=Lax; Secure';
  response.headers.append('Set-Cookie', token
    ? `${COOKIE}=${token}; ${attrs}; Max-Age=${SESSION_DAYS * 86400}`
    : `${COOKIE}=; ${attrs}; Max-Age=0`);
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export async function createAccount(db: Sql, input: { email: string; name: string; password: string; role?: AccountRole }) {
  const email = normalizeEmail(input.email);
  const { salt, hash } = await hashPassword(input.password);
  const id = randomUUID();
  const { rows } = await db.query(
    `INSERT INTO accounts(id,email,name,role,pw_salt,pw_hash) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (email) DO NOTHING RETURNING id`, [id, email, input.name.trim(), input.role ?? 'user', salt, hash]);
  if (!rows.length) throw new HttpError(409, 'EmailTaken', 'Email này đã có tài khoản. Hãy đăng nhập.');
  return { id, email, name: input.name.trim(), role: input.role ?? 'user' } satisfies Account;
}

/** Sai email hay sai mật khẩu đều trả cùng một lỗi và cùng một thời gian xử lý, để không dò được email nào đã đăng ký. */
export async function checkLogin(db: Sql, emailRaw: string, password: string): Promise<Account> {
  const { rows: [row] } = await db.query<Account & { pw_salt: string; pw_hash: string }>(
    'SELECT id,email,name,role,pw_salt,pw_hash FROM accounts WHERE email=$1', [normalizeEmail(emailRaw)]);
  const salt = row?.pw_salt ?? '00'.repeat(16);
  const hash = row?.pw_hash ?? '00'.repeat(64);
  const ok = await verifyPassword(password, salt, hash);
  if (!row || !ok) throw new HttpError(401, 'BadLogin', 'Email hoặc mật khẩu chưa đúng.');
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}
