import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { GET as reload } from '../../app/api/deals/[id]/route';
import { createDeal } from '../../lib/service';
import { startSession } from '../../lib/session';
import { p1Extract } from '../../lib/presets/p1';
import * as database from '../../lib/db';

const db = new PGlite();
beforeAll(async () => {
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  vi.spyOn(database,'openDb').mockReturnValue(db);
  vi.stubEnv('OPENAI_API_KEY','unit-test-only'); vi.stubEnv('IP_SALT','test-only'); vi.stubEnv('LLM_DISABLED','');
});
afterAll(async () => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); await db.close(); });

it('returns the neutral summary only for the arbiter, reuses it, and leaves the ledger unchanged', async () => {

  const summary = 'The shipment was reported damaged. The seller requested a review.';
  const provider = vi.fn(async () => Response.json({choices:[{message:{content:JSON.stringify({tom_tat:summary})}}]}));
  vi.stubGlobal('fetch',provider);
  const {sessionId} = await startSession(db,null);
  const {dealId} = await createDeal(db,sessionId,{extract:{...p1Extract(Date.now()),can_xem_ky:[]},maskedChat:'Deal'});
  const cookie='sid='+sessionId;
  await db.query("UPDATE deals SET state='ARBITER' WHERE id=$1",[dealId]);
  const ledger=() => db.query('SELECT * FROM ledger WHERE deal_id=$1 ORDER BY id',[dealId]);
  const before=await ledger();
  const get=async (role:string) => (await reload(new Request('https://example.test/deal?role='+role,
    {headers:{cookie}}),{params:Promise.resolve({id:dealId})})).json();

  expect(await get('seller')).not.toHaveProperty('disputeSummary');
  expect(await get('arbiter')).toMatchObject({state:'ARBITER',disputeSummary:summary});
  expect(await get('arbiter')).toMatchObject({disputeSummary:summary});
  expect(await get('buyer')).not.toHaveProperty('disputeSummary');
  expect(provider).toHaveBeenCalledTimes(1);
  expect(await ledger()).toEqual(before);
});

it('retains packing and unboxing warnings on reload and in the arbiter dossier', async () => {
  const { cachedRead } = await import('../../lib/presets/p1');
  const provider = vi.fn<typeof fetch>(async () => Response.json({
    choices: [{ message: { content: JSON.stringify({ tom_tat: 'Hồ sơ thiếu mã xác thực.' }) } }],
  }));
  vi.stubGlobal('fetch', provider);
  const { sessionId } = await startSession(db, null);
  const { dealId } = await createDeal(db, sessionId, { extract: p1Extract(Date.now()), maskedChat: 'Điện thoại' });
  await db.query("UPDATE deals SET state='ARBITER' WHERE id=$1", [dealId]);
  for (const [stage, kind] of [[1, 'package'], [2, 'inspect']] as const) {
    await db.query('INSERT INTO evidence (id,deal_id,stage,kind,image_sha256,read_value,at) VALUES ($1,$2,$3,$4,$5,$6,0)',
      [dealId + kind, dealId, stage, kind, 'a'.repeat(64), JSON.stringify(cachedRead({}))]);
  }
  const context = { params: Promise.resolve({ id: dealId }) };
  const request = (suffix = '') => new Request('https://example.test/deal' + suffix, { headers: { cookie: 'sid=' + sessionId } });
  const view = await (await reload(request(), context)).json();
  expect(view.warnings).toEqual(expect.arrayContaining([
    expect.stringContaining('mã xác thực trong ảnh.'), expect.stringContaining('mã nhận diện'), expect.stringContaining('ảnh mở hộp'),
  ]));
  await reload(request('?role=arbiter'), context);
  const outbound = JSON.parse(String(provider.mock.calls[0][1]?.body));
  expect(JSON.parse(outbound.messages[1].content).warnings).toEqual(view.warnings);
});
