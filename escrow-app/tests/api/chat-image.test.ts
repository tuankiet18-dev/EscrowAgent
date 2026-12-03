import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { POST } from '../../app/api/chat-image/route';
import * as database from '../../lib/db';
import { accessSchema } from './party-client';

const db = new PGlite();
beforeAll(async () => {
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  await db.exec(accessSchema);
  vi.spyOn(database, 'openDb').mockReturnValue(db);
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
afterAll(async () => { vi.restoreAllMocks(); await db.close(); });

const jpeg = new Uint8Array(readFileSync(new URL('../fixtures/ocr/images/I03.jpg', import.meta.url)));
function enable() {
  vi.stubEnv('OPENAI_API_KEY', 'unit-test-only'); vi.stubEnv('IP_SALT', 'test-only'); vi.stubEnv('LLM_DISABLED', '');
}
function upload(fields: [string, Uint8Array | string, string?][]) {
  const form = new FormData();
  for (const [name, data, mime] of fields) {
    if (typeof data === 'string') form.append(name, data);
    else form.append(name, new Blob([data as BlobPart], { type: mime }), 'chat.jpg');
  }
  return new Request('https://example.test/api/chat-image', { method: 'POST', body: form });
}
const reply = (content: object) => Response.json({ choices: [{ message: { content: JSON.stringify(content) } }] });

it('reads one screenshot into masked chat text with one AI call and keeps no copy', async () => {
  enable();
  const provider = vi.fn(async () => reply({ chat: 'Người bán: Máy 15tr, gọi 0912345678' }));
  vi.stubGlobal('fetch', provider);
  const res = await POST(upload([['image', jpeg, 'image/jpeg']]));
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ chat: 'Người bán: Máy 15tr, gọi [SĐT]' });
  expect(provider).toHaveBeenCalledTimes(1);
  expect(res.headers.get('set-cookie')).toBeTruthy();
  const sessions = await db.query<{ ai_calls: number }>('SELECT ai_calls FROM sessions');
  expect(sessions.rows.map(r => r.ai_calls)).toContain(1);
});

it('reads up to three screenshots in one AI call and counts one AI turn per screenshot', async () => {
  enable();
  const joined = ['Bên kia: phần 1', 'Tôi: phần 2'].join('\n');
  const provider = vi.fn(async () => reply({ chat: joined }));
  vi.stubGlobal('fetch', provider);
  const before = await db.query<{ n: number }>('SELECT COALESCE(SUM(ai_calls),0)::int AS n FROM sessions');
  const res = await POST(upload([['image', jpeg, 'image/jpeg'], ['image', jpeg, 'image/jpeg']]));
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ chat: joined });
  expect(provider).toHaveBeenCalledTimes(1);
  const after = await db.query<{ n: number }>('SELECT COALESCE(SUM(ai_calls),0)::int AS n FROM sessions');
  expect(after.rows[0].n - before.rows[0].n).toBe(2);
});

it.each([
  { name: 'missing image', form: () => upload([]), status: 400 },
  { name: 'four images', form: () => upload([['image', jpeg, 'image/jpeg'], ['image', jpeg, 'image/jpeg'], ['image', jpeg, 'image/jpeg'], ['image', jpeg, 'image/jpeg']]), status: 400 },
  { name: 'extra field', form: () => upload([['image', jpeg, 'image/jpeg'], ['note', 'x']]), status: 400 },
  { name: 'not an image', form: () => upload([['image', new Uint8Array([1, 2, 3]), 'image/png']]), status: 415 },
  { name: 'wrong type', form: () => upload([['image', jpeg, 'image/gif']]), status: 415 },
])('rejects $name without calling AI', async ({ form, status }) => {
  enable();
  const provider = vi.fn(async () => reply({ chat: 'x' }));
  vi.stubGlobal('fetch', provider);
  const res = await POST(form());
  expect(res.status).toBe(status);
  expect(provider).not.toHaveBeenCalled();
});

it('answers 503 when AI is turned off', async () => {
  vi.stubEnv('LLM_DISABLED', '1');
  const res = await POST(upload([['image', jpeg, 'image/jpeg']]));
  expect(res.status).toBe(503);
});

it('asks for sign-in when login is required', async () => {
  enable();
  vi.stubEnv('REQUIRE_LOGIN', '1');
  const provider = vi.fn(async () => reply({ chat: 'x' }));
  vi.stubGlobal('fetch', provider);
  const res = await POST(upload([['image', jpeg, 'image/jpeg']]));
  expect(res.status).toBe(401);
  expect(provider).not.toHaveBeenCalled();
});
