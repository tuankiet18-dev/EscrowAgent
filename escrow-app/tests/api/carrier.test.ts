import { accessSchema, partyHeaders, partyRequest, staffFixture, wireView } from './party-client';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { POST as webhook } from '../../app/api/carrier/webhook/route';
import { POST as confirm } from '../../app/api/deals/[id]/confirm/route';
import { POST as fund } from '../../app/api/deals/[id]/fund/route';
import { GET as get } from '../../app/api/deals/[id]/route';
import { POST as ship } from '../../app/api/deals/[id]/ship/route';
import { POST as create } from '../../app/api/deals/route';
import * as database from '../../lib/db';

const db = new PGlite();

beforeAll(async () => {
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  await db.exec(accessSchema);
  vi.stubEnv('STAFF_KEY', staffFixture);
  vi.spyOn(database, 'openDb').mockReturnValue(db);
});

afterAll(async () => {
  vi.restoreAllMocks();
  await db.close();
});

function post(body: unknown, cookie = '') {
  return new Request('https://example.test/api', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(body),
  });
}

it('rejects fractional and unsafe timestamps without changing the deal or shipment', async () => {
  const created = await create(post({ preset: 'p1', chat: '' }));
  expect(created.status).toBe(201);
  const cookie = created.headers.get('set-cookie')!.split(';')[0];
  const draft = await created.json();
  const { dealId } = wireView.parse(draft);
  const context = { params: Promise.resolve({ id: dealId }) };
  for (const role of ['buyer', 'seller']) {
    expect((await confirm(partyRequest(draft, {role,termsVersion:1}), context)).status).toBe(200);
  }
  expect((await fund(partyRequest(draft, {role:'buyer'}), context)).status).toBe(200);
  const sent = await ship(partyRequest(draft, {role:'seller',usePreset:true}), context);
  expect(sent.status).toBe(200);
  const before = wireView.parse(await sent.json());
  const { waybill, history } = before.shipments[0];
  const at = history[0].at;
  const pickup = { waybill, status: 'picked' };

  for (const invalidAt of [at + 0.5, Number.MAX_SAFE_INTEGER + 1]) {
    const response = await webhook(post({ ...pickup, at: invalidAt }, cookie));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: 'InvalidInput' });
  }

  const read = await get(new Request(`https://example.test/api/deals/${dealId}`, { headers: partyHeaders(draft) }), context);
  expect(read.status).toBe(200);
  expect(wireView.parse(await read.json())).toMatchObject({
    state: 'SHIPPED', shipments: before.shipments, events: before.events, balances: expect.objectContaining({ escrow: before.balances.escrow }),
  });

  const valid = await webhook(post({ ...pickup, at }, cookie));
  expect(valid.status).toBe(200);
  expect(await valid.json()).toEqual(pickup);
  const after = wireView.parse(await (await get(partyRequest(draft),context)).json());
  expect(after.state).toBe('IN_TRANSIT');
  expect(after.shipments[0].history.at(-1)).toEqual({ status: 'picked', at, source: 'simulated' });
});
