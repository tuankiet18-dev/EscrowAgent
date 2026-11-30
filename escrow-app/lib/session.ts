import { randomUUID } from 'node:crypto';
import type { Db } from './db';
import type { LedgerTransaction } from './domain/ledger';
import { HttpError, notFound } from './http';

export function sessionCookieId(request: Request): string | null {
  return request.headers.get('cookie')?.match(/(?:^|;\s*)sid=([a-f0-9-]{36})(?=;|$)/)?.[1] ?? null;
}
export function ownedSession(request: Request): string {
  const id = sessionCookieId(request);
  if (!id) throw notFound();
  return id;
}
export function sessionResponse(value: unknown, sid: string, status = 200) {
  return attachSession(Response.json(value, { status }), sid);
}

export function attachSession(response: Response, sid: string) {
  response.headers.set('Set-Cookie', `sid=${sid}; Path=/; HttpOnly; SameSite=Lax; Secure`);
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

// Keep database precision across pooled connections and across rapid resets of the same cookie.
const sessionFields = "clock_offset_ms, COALESCE(EXTRACT(EPOCH FROM created_at)::text,'') AS started";
type SessionRow = { clock_offset_ms: number | string; started: string };

export async function sessionOffset(tx: LedgerTransaction, id: string, exclusive = false, expectedStart?: string) {
  const lock = exclusive ? 'FOR UPDATE' : 'FOR SHARE';
  const { rows: [row] } = await tx.query<SessionRow>(
    'SELECT ' + sessionFields + ' FROM sessions WHERE id=$1 ' + lock, [id]);
  if (!row) throw notFound();
  if (expectedStart !== undefined && row.started !== expectedStart) {
    throw new HttpError(409, 'SessionReset', 'Phiên đã được đặt lại. Hãy tạo giao dịch mới.');
  }
  return Number(row.clock_offset_ms);
}

export async function startSession(db: Db, existing: string | null, reset = false) {
  return db.transaction(async tx => {
    if (existing) {
      const statement = reset
        ? "UPDATE sessions SET clock_offset_ms=0, created_at=GREATEST(clock_timestamp(), created_at + interval '1 microsecond') WHERE id=$1 RETURNING " + sessionFields
        : 'SELECT ' + sessionFields + ' FROM sessions WHERE id=$1 FOR UPDATE';
      const { rows: [row] } = await tx.query<SessionRow>(statement, [existing]);
      if (row) {
        if (reset) {
          // Answers have no cascading foreign key in the shared schema.
          await tx.query('DELETE FROM answers WHERE deal_id IN (SELECT id FROM deals WHERE session_id=$1)', [existing]);
          await tx.query('DELETE FROM deals WHERE session_id=$1', [existing]);
        }
        return { sessionId: existing, clockNow: Date.now() + Number(row.clock_offset_ms), started: row.started };
      }
    }
    const sessionId = randomUUID();
    const { rows: [row] } = await tx.query<SessionRow>('INSERT INTO sessions (id) VALUES ($1) RETURNING ' + sessionFields, [sessionId]);
    return { sessionId, clockNow: Date.now(), started: row.started };
  });
}
