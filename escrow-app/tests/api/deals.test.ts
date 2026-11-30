import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as database from '../../lib/db';
import { DealResponseSchema } from '../../lib/api-types';
import { presets } from '../../lib/presets';
import { POST as session } from '../../app/api/session/route';
import { POST as create } from '../../app/api/deals/route';
import { POST as edit } from '../../app/api/deals/[id]/terms/route';
import { POST as confirm } from '../../app/api/deals/[id]/confirm/route';
import { POST as decline } from '../../app/api/deals/[id]/decline/route';
import { POST as fund } from '../../app/api/deals/[id]/fund/route';
import { POST as ship } from '../../app/api/deals/[id]/ship/route';
import { POST as webhook } from '../../app/api/carrier/webhook/route';
import { GET as get } from '../../app/api/deals/[id]/route';
import { POST as advance } from '../../app/api/session/advance/route';
import { CHAT_MAX_CHARS, HOUR } from '../../lib/config';

const db = new PGlite();
beforeAll(async () => {
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  vi.spyOn(database, 'openDb').mockReturnValue(db);
});
afterAll(async () => { vi.restoreAllMocks(); await db.close(); });
function request(body: unknown, cookie = '') {
  return new Request('https://example.test/api', {method:'POST', headers:{ 'content-type':'application/json', cookie }, body:JSON.stringify(body)});
}
const params = (id: string) => ({ params: Promise.resolve({id}) });

it('enforces the chat length limit before creating a preset deal', async () => {
  const chat = 'a'.repeat(CHAT_MAX_CHARS);
  const oversized = await create(request({preset:'p3',chat:chat + 'a'}));
  expect(oversized.status).toBe(400);
  expect(await oversized.json()).toMatchObject({error:'ChatTooLong'});
  expect(oversized.headers.get('set-cookie')).toBeNull();
  expect((await create(request({preset:'p3',chat}))).status).toBe(201);
});

it('creates a session on first use, isolates deals and only resets the requesting session', async () => {
  const response = await create(request({preset:'p1',chat:''}));
  expect(response.status).toBe(201);
  const header = response.headers.get('set-cookie')!;
  for (const attr of ['HttpOnly', 'Secure', 'SameSite=Lax']) expect(header).toContain(attr);
  const cookie = header.split(';')[0];
  const a = await response.json();
  expect(a).toMatchObject({state:'DRAFT', secretCode:'4821', gate:null});
  const b = await create(request({preset:'p1',chat:''}));
  const other = b.headers.get('set-cookie')!.split(';')[0];
  const otherId = (await b.json()).dealId;
  expect((await get(request({}, other), params(a.dealId))).status).toBe(404);
  const before = (await (await session(request({},cookie))).json()).clockNow;
  const shifted = await (await advance(request({hours:24},cookie))).json();
  expect(shifted.clockNow - before).toBeGreaterThanOrEqual(24 * HOUR);
  expect((await advance(request({hours:73},cookie))).status).toBe(400);
  await session(request({reset:true},cookie));
  expect((await get(request({}, cookie), params(a.dealId))).status).toBe(404);
  expect((await get(request({}, other), params(otherId))).status).toBe(200);
});

it('invalidates previous confirmations on edit, rejects stale edits, and enforces role and price', async () => {
  const res = await create(request({preset:'p1',chat:''}));
  const cookie = res.headers.get('set-cookie')!.split(';')[0];
  const ctx = params((await res.json()).dealId);
  await confirm(request({role:'buyer',termsVersion:1},cookie), ctx);
  const body = {role:'seller',termsVersion:1,terms:[{key:'model',value:'Other phone'}],price:null,deadline:null};
  const edited = await (await edit(request(body,cookie),ctx)).json();
  expect(edited).toMatchObject({termsVersion:2, confirmed:{buyer:false,seller:false}, price:null});
  expect((await edit(request(body,cookie),ctx)).status).toBe(409);
  expect((await confirm(request({role:'seller',termsVersion:2},cookie),ctx)).status).toBe(422);
  expect((await decline(request({role:'buyer'},cookie),ctx)).status).toBe(403);
  expect(await (await decline(request({role:'seller'},cookie),ctx)).json()).toMatchObject({
    state:'CANCELLED', balances:{buyer:50_000_000,escrow:0,seller:0},
  });
});

it('binds cached observations to the shipped preset images', () => {
  for (const asset of Object.values(presets).flatMap(preset => preset.evidence)) {
    const image = readFileSync(new URL('../../lib/presets/images/' + asset.file, import.meta.url));
    expect(createHash('sha256').update(image).digest('hex')).toBe(asset.imageSha256);
  }
});

it('uses five-digit waybills, scopes them to a session and ignores replayed pickup', async () => {
  const res = await create(request({preset:'p1',chat:''}));
  const cookie = res.headers.get('set-cookie')!.split(';')[0];
  const ctx = params((await res.json()).dealId);
  for (const role of ['buyer','seller']) await confirm(request({role,termsVersion:1},cookie),ctx);
  await fund(request({role:'buyer'},cookie),ctx);
  const sent = await (await ship(request({role:'seller',usePreset:true},cookie),ctx)).json();
  expect(sent.waybill).toMatch(/^VD-\d{5}$/);
  const other = (await session(request({}))).headers.get('set-cookie')!.split(';')[0];
  const pickup = {waybill:sent.waybill,status:'picked'};
  expect((await webhook(request(pickup,other))).status).toBe(404);
  await webhook(request(pickup,cookie));
  const replay = await (await webhook(request(pickup,cookie))).json();
  expect(replay.state).toBe('IN_TRANSIT');
  expect(replay.shipments[0].history.map((e: {status: string}) => e.status)).toEqual(['created','picked']);
});

it('reloads the last shipment progress alongside failed attempts in the timeline', async () => {
  const res = await create(request({preset:'p1',chat:''}));
  const cookie = res.headers.get('set-cookie')!.split(';')[0];
  const ctx = params((await res.json()).dealId);
  for (const role of ['buyer','seller']) await confirm(request({role,termsVersion:1},cookie),ctx);
  await fund(request({role:'buyer'},cookie),ctx);
  const sent = DealResponseSchema.parse(await (await ship(request({role:'seller',usePreset:true},cookie),ctx)).json());
  const waybill = sent.shipments[0].waybill;
  const milestones = ['picked', 'delivering', 'failed', 'failed'];
  for (const status of milestones) {
    expect((await webhook(request({waybill,status},cookie))).status).toBe(200);
  }
  // Older webhook writes also saved the failed attempt as the shipment's current status.
  await db.query("UPDATE shipments SET status='failed' WHERE waybill=$1", [waybill]);

  const view = DealResponseSchema.parse(await (await get(request({},cookie),ctx)).json());
  expect({
    state: view.state,
    status: view.shipments[0].status,
    history: view.shipments[0].history.map(event => event.status),
    timeline: view.events.filter(event => event.type === 'CARRIER').map(({ note, source }) => ({ note, source })),
  }).toEqual({
    state: 'IN_TRANSIT',
    status: 'delivering',
    history: ['created', ...milestones],
    timeline: milestones.map(note => ({ note, source: 'simulated' })),
  });
});

it('creates the refusal preset from the agreed chat and cancels without a transfer', async () => {
  const response = await create(request({preset:'p3',chat:''}));
  expect(response.status).toBe(201);
  const view = DealResponseSchema.parse(await response.json());
  expect(view).toMatchObject({preset:'p3', product:'iPhone 13', price:6_000_000, deposit:null, deadline:null, refusedEscrow:true});
  const closed = await decline(request({role:'seller'}, response.headers.get('set-cookie')!.split(';')[0]), params(view.dealId));
  expect(await closed.json()).toMatchObject({state:'CANCELLED',balances:{buyer:50_000_000,escrow:0,seller:0}});
});

it('stores the wrong-device preset with the original agreement and the actual shipped identity', async () => {
  const response = await create(request({preset:'p2',chat:''}));
  expect(response.status).toBe(201);
  const view = DealResponseSchema.parse(await response.json());
  expect(view.terms.find(term => term.key === 'imei_4_so_cuoi')?.value).toBe('8842');
  const cookie = response.headers.get('set-cookie')!.split(';')[0];
  const ctx = params(view.dealId);
  for (const role of ['buyer','seller']) await confirm(request({role,termsVersion:1},cookie),ctx);
  await fund(request({role:'buyer'},cookie),ctx);
  const sent = await ship(request({role:'seller',usePreset:true},cookie),ctx);
  expect(await sent.json()).toMatchObject({state:'SHIPPED', shippedIds:{imei_4_cuoi:['8824']}});
});
