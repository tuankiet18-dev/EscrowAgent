import { accessSchema, partyRequest, staffFixture, staffPost, wireView, balancesLike } from './party-client';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as database from '../../lib/db';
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
  await db.exec(accessSchema);
  vi.stubEnv('STAFF_KEY', staffFixture);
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
  expect(a).toMatchObject({state:'DRAFT',viewerRole:'buyer',gate:null});
  expect(a).not.toHaveProperty('secretCode');
  const b = await create(request({preset:'p1',chat:''}));
  const otherDeal = await b.json();
  const otherId = otherDeal.dealId;
  expect((await get(partyRequest(otherDeal), params(a.dealId))).status).toBe(404);
  const before = (await (await session(request({},cookie))).json()).clockNow;
  const shifted = await (await advance(staffPost({hours:24,sessionId:cookie.slice(4)}))).json();
  expect(shifted.clockNow - before).toBeGreaterThanOrEqual(24 * HOUR);
  expect((await advance(staffPost({hours:73,sessionId:cookie.slice(4)}))).status).toBe(400);
  await session(staffPost({reset:true,sessionId:cookie.slice(4)}));
  expect((await get(partyRequest(a), params(a.dealId))).status).toBe(404);
  expect((await get(partyRequest(otherDeal), params(otherId))).status).toBe(200);
});

it('invalidates previous confirmations on edit, rejects stale edits, and enforces role and price', async () => {
  const res = await create(request({preset:'p1',chat:''}));
  const draft = await res.json();
  const ctx = params(draft.dealId);
  await confirm(partyRequest(draft, {role:'buyer',termsVersion:1}), ctx);
  const body = {role:'seller',termsVersion:1,terms:[{key:'model',value:'Other phone'}],price:null,deadline:null};
  const edited = await (await edit(partyRequest(draft, body),ctx)).json();
  expect(edited).toMatchObject({termsVersion:2, confirmed:{buyer:false,seller:false}, price:null});
  expect((await edit(partyRequest(draft, body),ctx)).status).toBe(409);
  expect((await confirm(partyRequest(draft, {role:'seller',termsVersion:2}),ctx)).status).toBe(422);
  expect((await decline(partyRequest(draft, {role:'buyer'}),ctx)).status).toBe(403);
  expect(await (await decline(partyRequest(draft, {role:'seller'}),ctx)).json()).toMatchObject({
    state:'CANCELLED', balances: balancesLike({buyer:50_000_000,escrow:0,seller:0}),
  });
});

it('binds cached observations to the shipped preset images', () => {
  for (const asset of Object.values(presets).flatMap(preset => preset.evidence)) {
    const image = readFileSync(new URL('../../lib/presets/images/' + asset.file, import.meta.url));
    expect(createHash('sha256').update(image).digest('hex')).toBe(asset.imageSha256);
  }
});

it('uses five-digit waybills, acknowledges public updates and ignores replayed pickup', async () => {
  const res = await create(request({preset:'p1',chat:''}));
  const cookie = res.headers.get('set-cookie')!.split(';')[0];
  const draft = await res.json();
  const ctx = params(draft.dealId);
  for (const role of ['buyer','seller']) await confirm(partyRequest(draft, {role,termsVersion:1}),ctx);
  await fund(partyRequest(draft, {role:'buyer'}),ctx);
  const sent = await (await ship(partyRequest(draft, {role:'seller',usePreset:true}),ctx)).json();
  expect(sent.waybill).toMatch(/^VD-\d{5}$/);
  const other = (await session(request({}))).headers.get('set-cookie')!.split(';')[0];
  const pickup = {waybill:sent.waybill,status:'picked'};
  expect(await (await webhook(request(pickup,other))).json()).toEqual(pickup);
  await webhook(request(pickup,cookie));
  expect(await (await webhook(request(pickup))).json()).toEqual(pickup);
  const replay = await (await get(partyRequest(draft),ctx)).json();
  expect(replay.state).toBe('IN_TRANSIT');
  expect(replay.shipments[0].history.map((e: {status: string}) => e.status)).toEqual(['created','picked']);
});

it('reloads the last shipment progress alongside failed attempts in the timeline', async () => {
  const res = await create(request({preset:'p1',chat:''}));
  const cookie = res.headers.get('set-cookie')!.split(';')[0];
  const draft = await res.json();
  const ctx = params(draft.dealId);
  for (const role of ['buyer','seller']) await confirm(partyRequest(draft, {role,termsVersion:1}),ctx);
  await fund(partyRequest(draft, {role:'buyer'}),ctx);
  const sent = wireView.parse(await (await ship(partyRequest(draft, {role:'seller',usePreset:true}),ctx)).json());
  const waybill = sent.shipments[0].waybill;
  const milestones = ['picked', 'delivering', 'failed', 'failed'];
  for (const status of milestones) {
    expect((await webhook(request({waybill,status},cookie))).status).toBe(200);
  }
  // Older webhook writes also saved the failed attempt as the shipment's current status.
  await db.query("UPDATE shipments SET status='failed' WHERE waybill=$1", [waybill]);

  const view = wireView.parse(await (await get(partyRequest(draft),ctx)).json());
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
  const draft = await response.json();
  const view = wireView.parse(draft);
  expect(view).toMatchObject({preset:'p3', product:'iPhone 13', price:6_000_000, deposit:null, deadline:null, refusedEscrow:true});
  const closed = await decline(partyRequest(draft, {role:'seller'}), params(view.dealId));
  expect(await closed.json()).toMatchObject({state:'CANCELLED',balances: balancesLike({buyer:50_000_000,escrow:0,seller:0})});
});

it('stores the wrong-device preset with the original agreement and the actual shipped identity', async () => {
  const response = await create(request({preset:'p2',chat:''}));
  expect(response.status).toBe(201);
  const draft = await response.json();
  const view = wireView.parse(draft);
  expect(view.terms.find(term => term.key === 'imei_4_so_cuoi')?.value).toBe('8842');
  const ctx = params(view.dealId);
  for (const role of ['buyer','seller']) await confirm(partyRequest(draft, {role,termsVersion:1}),ctx);
  await fund(partyRequest(draft, {role:'buyer'}),ctx);
  const sent = await ship(partyRequest(draft, {role:'seller',usePreset:true}),ctx);
  expect(await sent.json()).toMatchObject({state:'SHIPPED', shippedIds:{imei_4_cuoi:['8824']}});
});
