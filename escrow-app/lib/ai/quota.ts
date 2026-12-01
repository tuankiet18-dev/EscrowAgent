import { attachSession, sessionCookieId, startSession } from '../session';
import { createHmac } from 'node:crypto';
import { AI_CALLS_PER_IP_HOUR, AI_CALLS_PER_SESSION, HOUR } from '../config';
import type { Db } from '../db';
import { HttpError } from '../http';

export function requireLiveAi() {
  if (process.env.LLM_DISABLED === '1' || !process.env.OPENAI_API_KEY || !process.env.IP_SALT) {
    throw new HttpError(503, 'AiUnavailable', 'AI chưa sẵn sàng. Hãy thử lại sau hoặc chọn một kịch bản mẫu.');
  }
}

export async function reserveAiCalls(db: Db, request: Request, sessionId: string, count: number) {
  requireLiveAi();
  if (!Number.isSafeInteger(count) || count < 1 || count > AI_CALLS_PER_SESSION) throw new RangeError('Invalid reservation size');
  // Vercel supplies the client address. A direct local server shares one bucket.
  const address = process.env.VERCEL === '1' ? request.headers.get('x-vercel-forwarded-for') : null;
  const ipHash = createHmac('sha256', process.env.IP_SALT!).update(address || 'local').digest('hex');
  const hour = Math.floor(Date.now() / HOUR);
  const limited = () => new HttpError(429, 'AiLimit', 'Đã hết lượt gọi AI. Bạn vẫn có thể dùng kịch bản mẫu.');
  await db.transaction(async tx => {
    const session = await tx.query(`UPDATE sessions SET ai_calls=ai_calls+$2
      WHERE id=$1 AND ai_calls+$2 <= $3 RETURNING id`, [sessionId, count, AI_CALLS_PER_SESSION]);
    if (!session.rows.length) throw limited();
    const ip = await tx.query(`INSERT INTO rate_ip (ip_hash,hour_bucket,calls) VALUES ($1,$2,$3)
      ON CONFLICT (ip_hash,hour_bucket) DO UPDATE SET calls=rate_ip.calls+EXCLUDED.calls
      WHERE rate_ip.calls+EXCLUDED.calls <= $4 RETURNING calls`, [ipHash, hour, count, AI_CALLS_PER_IP_HOUR]);
    if (!ip.rows.length) throw limited();
  });
}

// The visitor paying for a model call may be using a deal created on another device.
export function requestQuota(db: Db, request: Request) {
  let sessionId: string | undefined;
  return {
    async reserve(count = 1) {
      requireLiveAi();
      sessionId ??= (await startSession(db, sessionCookieId(request))).sessionId;
      await reserveAiCalls(db, request, sessionId, count);
    },
    respond(response: Response) {
      return sessionId ? attachSession(response, sessionId) : response;
    },
  };
}
