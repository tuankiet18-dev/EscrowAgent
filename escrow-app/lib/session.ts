import { randomUUID } from 'node:crypto';
import type { Db } from './db';
import type { LedgerTransaction } from './domain/ledger';
import { notFound } from './http';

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

export async function sessionOffset(tx: LedgerTransaction, id: string, exclusive = false) {
  const lock = exclusive ? 'FOR UPDATE' : 'FOR SHARE';
  const { rows } = await tx.query<{clock_offset_ms: number | string}>(
    'SELECT clock_offset_ms FROM sessions WHERE id=$1 ' + lock, [id]);
  if (!rows.length) throw notFound();
  return Number(rows[0].clock_offset_ms);
}

export async function startSession(db: Db, existing: string | null, reset = false) {
  return db.transaction(async tx => {
    if (existing) {
      const { rows } = await tx.query<{clock_offset_ms: string | number}>(
        'SELECT clock_offset_ms FROM sessions WHERE id=$1 FOR UPDATE', [existing]);
      if (rows.length) {
        if (reset) {
          // Answers have no cascading foreign key in the shared schema.
          await tx.query('DELETE FROM answers WHERE deal_id IN (SELECT id FROM deals WHERE session_id=$1)', [existing]);
          await tx.query('DELETE FROM deals WHERE session_id=$1', [existing]);
          await tx.query('UPDATE sessions SET clock_offset_ms=0 WHERE id=$1', [existing]);
        }
        return { sessionId: existing, clockNow: Date.now() + (reset ? 0 : Number(rows[0].clock_offset_ms)) };
      }
    }
    const sessionId = randomUUID();
    await tx.query('INSERT INTO sessions (id) VALUES ($1)', [sessionId]);
    return { sessionId, clockNow: Date.now() };
  });
}
