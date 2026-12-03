import { accessSchema, partyRequest, staffFixture, staffPost, wireView, balancesLike } from './party-client';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { POST as create } from '../../app/api/deals/route';
import { POST as advance } from '../../app/api/session/advance/route';
import { GET as reload } from '../../app/api/deals/[id]/route';
import { POST as respond } from '../../app/api/deals/[id]/respond/route';
import { POST as discount } from '../../app/api/deals/[id]/discount-answer/route';
import { POST as decide } from '../../app/api/deals/[id]/decide/route';
import { POST as reportMissing } from '../../app/api/deals/[id]/not-received/route';
import { POST as shipReturn } from '../../app/api/deals/[id]/return-ship/route';
import { POST as receiveReturn } from '../../app/api/deals/[id]/return-receive/route';
import { POST as carrier } from '../../app/api/carrier/webhook/route';
import { DISPUTE_MS, HOUR } from '../../lib/config';
import * as database from '../../lib/db';
import { act } from '../../lib/service';

const db = new PGlite();
beforeAll(async () => {
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  await db.exec(accessSchema);
  vi.stubEnv('STAFF_KEY', staffFixture);
  vi.spyOn(database, 'openDb').mockReturnValue(db);
});
afterAll(async () => { vi.restoreAllMocks(); await db.close(); });

function request(body: object, cookie = '') {
  return new Request('https://example.test/api', {
    method:'POST', headers:{'content-type':'application/json',cookie}, body:JSON.stringify(body),
  });
}
type Handler = typeof respond;

// Start at the specified decision point with a funded ledger. The smoke script drives the whole deal.
async function funded(state: 'DISPUTED' | 'RETURN_DELIVERED' | 'IN_TRANSIT', tail: string | null = '8824') {
  const response = await create(request({preset:'p2',chat:''}));
  expect(response.status).toBe(201);
  const cookie = response.headers.get('set-cookie')!.split(';')[0];
  const sid = cookie.slice(4);
  const draft = await response.json();
  const { dealId } = wireView.parse(draft);
  for (const party of ['buyer','seller'] as const) {
    await act(db,sid,dealId,{type:'CONFIRM',actor:party,party,termsVersion:1});
  }
  await act(db,sid,dealId,{type:'FUND',actor:'buyer'});
  const deadline = Date.now() + DISPUTE_MS;
  await db.query(`UPDATE deals SET state=$2, shipped_ids=$3, goods_with=$4, delivery_deadline=$5,
    dispute_deadline=$5, return_receive_deadline=$5 WHERE id=$1`,
    [dealId,state,tail ? JSON.stringify({imei_4_cuoi:[tail],serial_cuoi:null}) : null,
      state === 'IN_TRANSIT' ? 'carrier' : state === 'DISPUTED' ? 'buyer' : 'seller',deadline]);
  const ctx = {params:Promise.resolve({id:dealId})};
  return {dealId,cookie, call:(handler:Handler,body:object) => handler(partyRequest(draft,body),ctx),
    get:async () => wireView.parse(await (await reload(partyRequest(draft),ctx)).json())};
}
const held = {buyer:35_000_000,escrow:15_000_000,seller:0};
const sellerRead = {role:'seller',usePreset:true};
const sellerConfirm = {role:'seller',damaged:false};

it('keeps escrow through return delivery, a repeated identity read and reload, then refunds once', async () => {
  const d = await funded('DISPUTED');
  expect((await d.call(receiveReturn,sellerRead)).status).toBe(409);
  expect(await (await d.call(respond,{role:'seller',kind:'refund'})).json()).toMatchObject({state:'RETURNING',balances: balancesLike(held)});
  const sent = await (await d.call(shipReturn,{role:'buyer'})).json();
  expect(sent.waybill).toMatch(/^VD-\d{5}$/);
  expect(sent).toMatchObject({state:'RETURN_SHIPPED',shipments:[{leg:'return',waybill:sent.waybill}]});
  for (const status of ['picked','delivered']) {
    expect((await carrier(request({waybill:sent.waybill,status},d.cookie))).status).toBe(200);
  }
  expect((await d.call(receiveReturn,{...sellerConfirm,match:true})).status).toBe(409);
  expect((await d.call(receiveReturn,{...sellerRead,role:'buyer'})).status).toBe(403);
  expect((await d.call(receiveReturn,{...sellerRead,damaged:false})).status).toBe(400);
  for (let i=0;i<2;i++) {
    expect(await (await d.call(receiveReturn,sellerRead)).json()).toMatchObject({state:'RETURN_DELIVERED',idCheck:'match',balances: balancesLike(held)});
  }
  expect(await d.get()).toMatchObject({idCheck:'match',balances: balancesLike(held)});
  const completed = await Promise.all([d.call(receiveReturn,sellerConfirm),d.call(receiveReturn,sellerConfirm)]);
  expect(completed.map(r=>r.status).sort()).toEqual([200,409]);
  expect(await d.get()).toMatchObject({state:'REFUNDED',balances: balancesLike({buyer:50_000_000,escrow:0,seller:0})});
  expect((await db.query("SELECT id FROM ledger WHERE deal_id=$1 AND kind='REFUND'",[d.dealId])).rows).toHaveLength(1);
});

it.each([
  {tail:'8842',idCheck:'mismatch',damaged:false,match:true},
  {tail:'8824',idCheck:'match',damaged:true,match:true},
  {tail:null,idCheck:'unknown',damaged:false,match:false},
])('requires a note and holds money on unresolved return ($idCheck, damage=$damaged)', async ({tail,idCheck,damaged,match}) => {
  const d = await funded('RETURN_DELIVERED',tail);
  expect(await (await d.call(receiveReturn,sellerRead)).json()).toMatchObject({idCheck});
  if (idCheck === 'unknown') expect((await d.call(receiveReturn,sellerConfirm)).status).toBe(400);
  const body = {role:'seller',match,damaged};
  expect((await d.call(receiveReturn,{...body,note:'  '})).status).toBe(400);
  expect(await (await d.call(receiveReturn,{...body,note:'Return needs review'})).json()).toMatchObject({state:'ARBITER',balances: balancesLike(held)});
  expect((await d.get()).events.at(-1)?.note).toBe('Return needs review');
  expect((await d.call(decide,{role:'arbiter',outcome:'refund',reason:' '})).status).toBe(400);
  expect(await (await d.call(decide,{role:'arbiter',outcome:'refund',reason:'Both parties agreed'})).json())
    .toMatchObject({state:'REFUNDED'});
  expect((await d.get()).events.at(-1)?.note).toBe('Both parties agreed');
});

it('holds the offered discount until the buyer accepts and splits the ledger', async () => {
  const d = await funded('DISPUTED');
  expect((await d.call(respond,{role:'seller',kind:'discount'})).status).toBe(400);
  expect(await (await d.call(respond,{role:'seller',kind:'discount',amount:2_000_000})).json())
    .toMatchObject({state:'DISCOUNT_OFFERED',balances: balancesLike(held),discountOffer:2_000_000});
  expect(await (await d.call(discount,{role:'buyer',accept:true})).json())
    .toMatchObject({state:'PARTIAL_RELEASE',balances: balancesLike({buyer:37_000_000,escrow:0,seller:13_000_000})});
});

it('records what the buyer and the staff decided so the timeline can say it', async () => {
  const d = await funded('DISPUTED');
  await d.call(respond,{role:'seller',kind:'contest'});
  const arbiter = await (await d.call(decide,{role:'arbiter',reason:'Seller was right',outcome:'release'})).json();
  const view = wireView.parse(arbiter);
  expect(view.events.find(e => e.type === 'ARBITER_DECIDE')).toMatchObject({ detail: 'release', note: 'Seller was right' });
});

it('escalates a missing delivery only when the buyer reports it after the deadline', async () => {
  const d = await funded('IN_TRANSIT');
  expect((await d.call(reportMissing,{role:'buyer'})).status).toBe(409);
  await db.query('UPDATE deals SET delivery_deadline=1 WHERE id=$1',[d.dealId]);
  expect(await d.get()).toMatchObject({state:'IN_TRANSIT',balances: balancesLike(held)});
  expect(await (await d.call(reportMissing,{role:'buyer'})).json()).toMatchObject({state:'ARBITER',balances: balancesLike(held)});
});

it('keeps a replaced return waybill closed when the buyer creates a new one after arbitration', async () => {
  const d = await funded('DISPUTED');
  await d.call(respond,{role:'seller',kind:'refund'});
  const first = await (await d.call(shipReturn,{role:'buyer'})).json();
  const incident = {waybill:first.waybill,status:'damaged'};
  expect((await carrier(request(incident,d.cookie))).status).toBe(200);
  expect(await d.get()).toMatchObject({state:'ARBITER',balances: balancesLike(held)});
  await d.call(decide,{role:'arbiter',outcome:'refund',reason:'Buyer will return the parcel'});
  const second = await (await d.call(shipReturn,{role:'buyer'})).json();
  expect(second.waybill).not.toBe(first.waybill);
  expect((await carrier(request(incident,d.cookie))).status).toBe(200);
  expect((await carrier(request({waybill:first.waybill,status:'picked'},d.cookie))).status).toBe(409);
  expect(await d.get()).toMatchObject({state:'RETURN_SHIPPED',balances: balancesLike(held)});
  expect((await carrier(request({waybill:second.waybill,status:'picked'},d.cookie))).status).toBe(200);
});

it('rejects an excessive requested discount or arbitration split as invalid input', async () => {
  const d = await funded('DISPUTED');
  const amount = 15_000_001;
  expect((await d.call(respond,{role:'seller',kind:'discount',amount})).status).toBe(400);
  expect(await d.get()).toMatchObject({state:'DISPUTED',balances: balancesLike(held)});
  await d.call(respond,{role:'seller',kind:'contest'});
  expect((await d.call(decide,{role:'arbiter',outcome:{split:amount},reason:'Allocate refund'})).status).toBe(400);
  expect(await d.get()).toMatchObject({state:'ARBITER',balances: balancesLike(held)});
});

it('opens the return after seller silence and preserves escrow while the return is in transit', async () => {
  const d = await funded('DISPUTED');
  expect((await advance(staffPost({hours:DISPUTE_MS / HOUR + 1,sessionId:d.cookie.slice(4)}))).status).toBe(200);
  expect(await d.get()).toMatchObject({state:'RETURNING',balances: balancesLike(held)});
  const shipped = await (await d.call(shipReturn,{role:'buyer'})).json();
  await carrier(request({waybill:shipped.waybill,status:'picked'},d.cookie));
  for (const hours of [72,72,56]) expect((await advance(staffPost({hours,sessionId:d.cookie.slice(4)}))).status).toBe(200);
  expect(await d.get()).toMatchObject({state:'RETURN_IN_TRANSIT',balances: balancesLike(held)});
});
