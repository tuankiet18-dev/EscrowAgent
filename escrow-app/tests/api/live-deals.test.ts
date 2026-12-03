import { accessSchema, partyRequest, staffFixture, staffPost } from './party-client';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { POST as create } from '../../app/api/deals/route';
import { GET as reload } from '../../app/api/deals/[id]/route';
import { POST as session } from '../../app/api/session/route';
import { startSession } from '../../lib/session';
import * as database from '../../lib/db';

const db = new PGlite();
beforeAll(async () => {
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  await db.exec(accessSchema);
  vi.stubEnv('STAFF_KEY', staffFixture);
  vi.spyOn(database,'openDb').mockReturnValue(db);
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
afterAll(async () => { vi.restoreAllMocks(); await db.close(); });

const chat = 'Email buyer@example.test. Phone iPhone 15 Pro, 15tr.';
const extraction = {san_pham:'iPhone 15 Pro', gia_vnd:15000000, coc_vnd:null, han_ban_giao:null,
  tieu_chi:[{key:'model',value:'iPhone 15 Pro'}], thong_tin_con_thieu:[], tu_choi_ky_quy:false};
function post(body:object, cookie='') {
  return new Request('https://example.test/api/deals',{method:'POST', headers:{'content-type':'application/json',cookie},body:JSON.stringify(body)});
}
function enable() {
  vi.stubEnv('OPENAI_API_KEY','unit-test-only'); vi.stubEnv('IP_SALT','test-only'); vi.stubEnv('LLM_DISABLED','');
}
function reply(content: object) {
  return Response.json({choices:[{message:{content:JSON.stringify(content)}}]});
}
it('creates and reloads a live draft using two masked reads and a persistent four-digit code', async () => {
  enable();
  const provider = vi.fn(async () => reply(extraction));
  vi.stubGlobal('fetch',provider);
  const res = await create(post({chat,chatDate:'2026-11-30',role:'seller'}));
  expect(res.status).toBe(201);
  const view=await res.json();
  expect(view).toMatchObject({state:'DRAFT',preset:null,price:15000000,secretCode:expect.stringMatching(/^\d{4}$/)});
  expect(provider).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(provider.mock.calls)).not.toContain('buyer@example.test');
  const stored=await db.query<{extract:Record<string,unknown>}>('SELECT extract FROM deals WHERE id=$1',[view.dealId]);
  expect(stored.rows[0].extract).toMatchObject({chat:expect.stringContaining('[EMAIL]')});
  expect(JSON.stringify(stored.rows)).not.toContain('buyer@example.test');
  const got=await reload(partyRequest(view,{},'seller'),{params:Promise.resolve({id:view.dealId})});
  expect(await got.json()).toMatchObject({state:'DRAFT',secretCode:view.secretCode,terms:view.terms});
});
it('keeps sample evidence and code when a preset comes with a pasted chat, but reads the terms from that chat', async () => {
  enable();
  const provider = vi.fn(async () => reply(extraction));
  vi.stubGlobal('fetch',provider);
  const res = await create(post({chat,chatDate:'2026-11-30',role:'seller',preset:'p1'}));
  expect(res.status).toBe(201);
  const view=await res.json();
  expect(view).toMatchObject({state:'DRAFT',preset:'p1',secretCode:'4821',price:15000000});
  expect(view.terms).toHaveLength(1);
  expect(provider).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(provider.mock.calls)).not.toContain('buyer@example.test');
});
it('still creates a preset deal without any model call when the chat is empty', async () => {
  const provider = vi.fn();
  vi.stubGlobal('fetch',provider);
  const res = await create(post({chat:'',preset:'p1',role:'buyer'}));
  expect(res.status).toBe(201);
  expect(provider).not.toHaveBeenCalled();
});
it('shows each term with its quote from the chat and the scam signals the AI found', async () => {
  enable();
  const quoted = {...extraction, tieu_chi:[{key:'model',value:'iPhone 15 Pro',trich_dan:'iPhone 15 Pro'}], trich_dan_gia:'15tr',
    dau_hieu_rui_ro:[{loai:'chuyen_truoc',trich_dan:'Phone iPhone 15 Pro'}]};
  vi.stubGlobal('fetch',vi.fn(async () => reply(quoted)));
  const view=await (await create(post({chat,chatDate:'2026-11-30',role:'buyer'}))).json();
  expect(view.terms[0]).toMatchObject({key:'model',quote:'iPhone 15 Pro'});
  expect(view.priceQuote).toBe('15tr');
  expect(view.riskSignals).toEqual([{kind:'chuyen_truoc',label:'Đòi chuyển khoản hoặc đặt cọc trước',quote:'Phone iPhone 15 Pro'}]);
});
it('leaves no deal or ledger entry when the live model fails', async () => {
  enable();
  vi.stubGlobal('fetch',vi.fn(async () => new Response(null,{status:503})));
  const count=() => db.query('SELECT (SELECT count(*) FROM deals) AS deals, (SELECT count(*) FROM ledger) AS ledger');
  const before=await count();
  const failed = await create(post({chat}));
  expect(failed.status).toBe(503);
  expect(failed.headers.get('set-cookie')).toMatch(/^sid=[a-f0-9-]+;/);
  expect(await count()).toEqual(before);
});

it('respects the provider-call ceiling when both extraction passes need a fallback', async () => {
  enable();
  const { startSession } = await import('../../lib/session');
  const { AI_CALLS_PER_SESSION } = await import('../../lib/config');
  const { sessionId } = await startSession(db, null);
  await db.query('UPDATE sessions SET ai_calls=$1 WHERE id=$2', [AI_CALLS_PER_SESSION - 2, sessionId]);
  const provider = vi.fn(async () => new Response(null, { status: 503 }));
  vi.stubGlobal('fetch', provider);
  expect((await create(post({ chat }, 'sid=' + sessionId))).status).toBe(429);
  expect(provider).toHaveBeenCalledTimes(2);
});

it('accepts a chat at the input limit even when a redaction marker is longer than the address', async () => {
  enable();
  const { CHAT_MAX_CHARS } = await import('../../lib/config');
  vi.stubGlobal('fetch', vi.fn(async () => reply(extraction)));
  const chat = 'a@b.co máy điện thoại '.padEnd(CHAT_MAX_CHARS, 'x');
  expect((await create(post({ chat }))).status).toBe(201);
});

it('discards extraction that crossed a reset while preserving quota and accepting fresh requests', async () => {
  enable();
  const { sessionId } = await startSession(db, null);
  const cookie = 'sid=' + sessionId;
  let notify!: () => void;
  let resume!: () => void;
  const started = new Promise<void>(resolve => { notify = resolve; });
  const waiting = new Promise<void>(resolve => { resume = resolve; });
  vi.stubGlobal('fetch', vi.fn(async () => { notify(); await waiting; return reply(extraction); }));
  const pending = create(post({ chat }, cookie));
  try {
    await Promise.race([started, pending.then(r => { throw new Error('Extraction did not start: ' + r.status); })]);
    vi.stubEnv('STAFF_KEY',staffFixture);
    const reset = await session(staffPost({reset:true,sessionId}));
    expect(await reset.json()).toEqual({sessionId, clockNow:expect.any(Number)});
  } finally { resume(); }
  expect((await pending).status).toBe(409);
  expect((await db.query('SELECT id FROM deals WHERE session_id=$1', [sessionId])).rows).toEqual([]);
  expect((await db.query('SELECT ai_calls FROM sessions WHERE id=$1', [sessionId])).rows).toEqual([{ai_calls:2}]);
  expect((await create(post({chat}, cookie))).status).toBe(201);
});
