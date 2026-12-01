import { accessSchema, partyHeaders, staffFixture } from './party-client';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { GET as reload } from '../../app/api/deals/[id]/route';
import { createPartyDeal } from '../../lib/service';
import { AI_CALLS_PER_SESSION } from '../../lib/config';
import { startSession } from '../../lib/session';
import { p1Extract, cachedRead } from '../../lib/presets/p1';
import * as database from '../../lib/db';

const db = new PGlite();
beforeAll(async () => {
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  await db.exec(accessSchema);
  vi.stubEnv('STAFF_KEY', staffFixture);
  vi.spyOn(database,'openDb').mockReturnValue(db);
  vi.stubEnv('OPENAI_API_KEY','unit-test-only'); vi.stubEnv('IP_SALT','test-only'); vi.stubEnv('LLM_DISABLED','');
});
afterAll(async () => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); await db.close(); });

it('returns the neutral summary only for the arbiter, reuses it, and leaves the ledger unchanged', async () => {

  const summary = 'The shipment was reported damaged. The seller requested a review.';
  const provider = vi.fn(async () => Response.json({choices:[{message:{content:JSON.stringify({tom_tat:summary})}}]}));
  vi.stubGlobal('fetch',provider);
  const {sessionId} = await startSession(db,null);
  const draft = await createPartyDeal(db,sessionId,{extract:{...p1Extract(Date.now()),can_xem_ky:[]},maskedChat:'Deal'}, 'buyer');
  const {dealId} = draft;
  const cookie='sid='+sessionId;
  await db.query("UPDATE deals SET state='ARBITER' WHERE id=$1",[dealId]);
  const ledger=() => db.query('SELECT * FROM ledger WHERE deal_id=$1 ORDER BY id',[dealId]);
  const before=await ledger();
  const get=async (role:string) => (await reload(new Request('https://example.test/deal?role='+role,
    {headers:role==='arbiter'?{'x-staff-key':staffFixture, cookie:'sid='+sessionId}:partyHeaders(draft,role)}),{params:Promise.resolve({id:dealId})})).json();

  expect(await get('seller')).not.toHaveProperty('disputeSummary');
  expect(await get('arbiter')).toMatchObject({state:'ARBITER',disputeSummary:summary,arbiterDossier:{maskedChat:'Deal',evidence:[]}});
  expect(await get('arbiter')).toMatchObject({disputeSummary:summary,arbiterDossier:{maskedChat:'Deal',evidence:[]}});
  expect(await get('buyer')).not.toHaveProperty('disputeSummary');
  expect(provider).toHaveBeenCalledTimes(1);
  expect(await ledger()).toEqual(before);
});

it('retains packing and unboxing warnings on reload and in the arbiter dossier', async () => {
  const provider = vi.fn<typeof fetch>(async () => Response.json({
    choices: [{ message: { content: JSON.stringify({ tom_tat: 'Hồ sơ thiếu mã xác thực.' }) } }],
  }));
  vi.stubGlobal('fetch', provider);
  const { sessionId } = await startSession(db, null);
  const draft = await createPartyDeal(db, sessionId, { extract: p1Extract(Date.now()), maskedChat: 'Điện thoại' }, 'buyer');
  const {dealId} = draft;
  await db.query("UPDATE deals SET state='ARBITER' WHERE id=$1", [dealId]);
  for (const [stage, kind] of [[1, 'package'], [2, 'inspect']] as const) {
    await db.query('INSERT INTO evidence (id,deal_id,stage,kind,image_sha256,read_value,at) VALUES ($1,$2,$3,$4,$5,$6,0)',
      [dealId + kind, dealId, stage, kind, 'a'.repeat(64), JSON.stringify(cachedRead({}))]);
  }
  const context = { params: Promise.resolve({ id: dealId }) };
  const request = (suffix = '') => new Request('https://example.test/deal' + suffix, { headers: suffix ? {'x-staff-key':staffFixture, cookie:'sid='+sessionId} : partyHeaders(draft) });
  const view = await (await reload(request(), context)).json();
  expect(view.warnings).toEqual(expect.arrayContaining([
    expect.stringContaining('mã xác thực trong ảnh.'), expect.stringContaining('mã nhận diện'), expect.stringContaining('ảnh mở hộp'),
  ]));
  await reload(request('?role=arbiter'), context);
  const outbound = JSON.parse(String(provider.mock.calls[0][1]?.body));
  expect(JSON.parse(outbound.messages[1].content).warnings).toEqual(view.warnings);
});

it.each(['disabled', 'quota'])('returns evidence and masked chat only on arbiter reads with unavailable AI (%s)', async reason => {
  vi.stubEnv('LLM_DISABLED', reason === 'disabled' ? '1' : '');
  const {sessionId} = await startSession(db,null);
  const draft = await createPartyDeal(db,sessionId,{extract:p1Extract(Date.now()),maskedChat:'Contact [EMAIL]'}, 'buyer');
  const {dealId} = draft;
  if (reason === 'quota') await db.query('UPDATE sessions SET ai_calls=$1 WHERE id=$2', [AI_CALLS_PER_SESSION, sessionId]);
  const shippedIds = {imei_4_cuoi:['8842'],serial_cuoi:null};
  await db.query("UPDATE deals SET state='ARBITER',shipped_ids=$2 WHERE id=$1",[dealId,JSON.stringify(shippedIds)]);
  const read = cachedRead({imei_4_cuoi:['9917'],serial_cuoi:'SYNTH'});
  await db.query("INSERT INTO evidence(id,deal_id,stage,kind,image_sha256,read_value,at) VALUES($1,$2,3,'return',$3,$4,0)",
    [dealId+'r',dealId,'a'.repeat(64),JSON.stringify(read)]);
  const get = async (role:string) => {
    const r = await reload(new Request('https://example.test/deal?role='+role,{headers:role==='arbiter'?{'x-staff-key':staffFixture, cookie:'sid='+sessionId}:partyHeaders(draft,role)}),
      {params:Promise.resolve({id:dealId})});
    expect(r.status).toBe(200);
    return r.json();
  };
  for (let n=0; n<2; n++) {
    const v=await get('arbiter');
    expect(v).toMatchObject({shippedIds,arbiterDossier:{maskedChat:'Contact [EMAIL]',evidence:[{stage:3,kind:'return',read}]}});
    expect(v).not.toHaveProperty('disputeSummary');
  }
  expect(await get('buyer')).not.toHaveProperty('arbiterDossier');
  expect(await get('seller')).not.toHaveProperty('arbiterDossier');
  await db.query("UPDATE deals SET state='RETURNING' WHERE id=$1", [dealId]);
  expect(await get('arbiter')).not.toHaveProperty('arbiterDossier');
  vi.stubEnv('LLM_DISABLED','');
});
