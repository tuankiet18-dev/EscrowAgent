import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { POST as webhook } from '../../app/api/carrier/webhook/route';
import { POST as confirm } from '../../app/api/deals/[id]/confirm/route';
import { POST as fund } from '../../app/api/deals/[id]/fund/route';
import { GET as get } from '../../app/api/deals/[id]/route';
import { POST as ship } from '../../app/api/deals/[id]/ship/route';
import { POST as create } from '../../app/api/deals/route';
import { DealViewSchema } from '../../lib/api-types';
import * as database from '../../lib/db';

const db = new PGlite();

beforeAll(async () => {
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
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
  const { dealId } = DealViewSchema.parse(await created.json());
  const context = { params: Promise.resolve({ id: dealId }) };
  for (const role of ['buyer', 'seller']) {
    expect((await confirm(post({ role, termsVersion: 1 }, cookie), context)).status).toBe(200);
  }
  expect((await fund(post({ role: 'buyer' }, cookie), context)).status).toBe(200);
  const sent = await ship(post({ role: 'seller', usePreset: true }, cookie), context);
  expect(sent.status).toBe(200);
  const before = DealViewSchema.parse(await sent.json());
  const { waybill, history } = before.shipments[0];
  const at = history[0].at;
  const pickup = { waybill, status: 'picked' };

  for (const invalidAt of [at + 0.5, Number.MAX_SAFE_INTEGER + 1]) {
    const response = await webhook(post({ ...pickup, at: invalidAt }, cookie));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: 'InvalidInput' });
  }

  const read = await get(new Request(`https://example.test/api/deals/${dealId}`, { headers: { cookie } }), context);
  expect(read.status).toBe(200);
  expect(DealViewSchema.parse(await read.json())).toMatchObject({
    state: 'SHIPPED', shipments: before.shipments, events: before.events, balances: before.balances,
  });

  const valid = await webhook(post({ ...pickup, at }, cookie));
  expect(valid.status).toBe(200);
  const after = DealViewSchema.parse(await valid.json());
  expect(after.state).toBe('IN_TRANSIT');
  expect(after.shipments[0].history.at(-1)).toEqual({ status: 'picked', at, source: 'simulated' });
});
