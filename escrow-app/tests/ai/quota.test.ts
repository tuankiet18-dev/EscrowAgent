import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { AI_CALLS_PER_IP_HOUR, AI_CALLS_PER_SESSION } from '../../lib/config';
import { reserveAiCalls } from '../../lib/ai/quota';

const db = new PGlite();
const req = new Request('https://example.test/api', { headers: {'x-vercel-forwarded-for':'192.0.2.10'} });
beforeAll(() => db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8')));
afterEach(() => vi.unstubAllEnvs());
afterAll(() => db.close());

it('reserves calls atomically across sessions and rolls back both counters on refusal', async () => {
  vi.stubEnv('OPENAI_API_KEY', 'unit-test-only');
  vi.stubEnv('IP_SALT', 'test-salt');
  vi.stubEnv('LLM_DISABLED', '');
  vi.stubEnv('VERCEL', '1');
  const id = randomUUID();
  await db.query('INSERT INTO sessions (id,ai_calls) VALUES ($1,$2)', [id, AI_CALLS_PER_SESSION - 2]);
  const result = await Promise.allSettled([reserveAiCalls(db,req,id,2), reserveAiCalls(db,req,id,2)]);
  expect(result.filter(r => r.status === 'fulfilled')).toHaveLength(1);
  const rate = await db.query<{ip_hash:string;calls:number}>('SELECT * FROM rate_ip');
  expect(rate.rows).toHaveLength(1);
  expect(rate.rows[0]).toMatchObject({ip_hash:expect.stringMatching(/^[a-f0-9]{64}$/),calls:2});
  await db.query('UPDATE rate_ip SET calls=$1', [AI_CALLS_PER_IP_HOUR]);
  const second = randomUUID();
  await db.query('INSERT INTO sessions (id) VALUES ($1)',[second]);
  await expect(reserveAiCalls(db,req,second,1)).rejects.toMatchObject({status:429});
  expect((await db.query('SELECT ai_calls FROM sessions WHERE id=$1',[second])).rows).toEqual([{ai_calls:0}]);
});
