import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { POST as create } from '../../app/api/deals/route';
import { GET as read } from '../../app/api/deals/[id]/route';
import { POST as confirm } from '../../app/api/deals/[id]/confirm/route';
import { POST as fund } from '../../app/api/deals/[id]/fund/route';
import { POST as receiveReturn } from '../../app/api/deals/[id]/return-receive/route';
import * as extraction from '../../lib/ai/extract';
import * as database from '../../lib/db';
import { p1Chat, p1Extract } from '../../lib/presets/p1';

const db = new PGlite();
const origin = 'https://example.test';

beforeAll(async () => {
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../fixtures/deal-access.sql', import.meta.url), 'utf8'));
  vi.spyOn(database, 'openDb').mockReturnValue(db);
  vi.spyOn(extraction, 'extractTerms').mockImplementation(async () => p1Extract(Date.now()));
  vi.stubEnv('LLM_DISABLED', '');
  vi.stubEnv('OPENAI_API_KEY', 'fixture-only');
  vi.stubEnv('IP_SALT', 'fixture-only');
});

afterAll(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await db.close();
});

function request(path: string, token?: string, body?: object, cookie?: string) {
  const headers = new Headers();
  if (token) headers.set('authorization', 'Bearer ' + token);
  if (cookie) headers.set('cookie', cookie);
  if (body === undefined) return new Request(origin + path, { headers });
  headers.set('content-type', 'application/json');
  return new Request(origin + path, { method: 'POST', headers, body: JSON.stringify(body) });
}

async function newDraft(role: 'buyer' | 'seller' = 'buyer', preset = false) {
  const response = await create(request('/api/deals', undefined, { chat: p1Chat, role, ...(preset ? {preset:'p1'} : {}) }));
  expect(response.status).toBe(201);
  expectPrivate(response);
  const draft = await response.json();
  expect(draft).toMatchObject({ dealId: expect.any(String), state: 'DRAFT', termsVersion: expect.any(Number) });
  const id: string = draft.dealId;
  return { draft, id, path: '/api/deals/' + id, ctx: { params: Promise.resolve({ id }) },
    cookie: response.headers.get('set-cookie')?.split(';')[0] };
}

function expectPrivate(response: Response) {
  const directives = response.headers.get('cache-control')?.toLowerCase().split(',').map(value => value.trim());
  expect(directives).toEqual(expect.arrayContaining(['private', 'no-store']));
}

async function partyView(response: Response, role: 'buyer' | 'seller') {
  expect(response.status).toBe(200);
  expectPrivate(response);
  const view = await response.json();
  expect(view.viewerRole).toBe(role);
  expect('accessLinks' in view).toBe(false);
  if (role === 'seller') expect(view.secretCode).toMatch(/^\d{4}$/);
  else expect('secretCode' in view).toBe(false);
  return view;
}

function tokens(draft: { dealId: string; viewerRole: string; accessLinks?: { self: string; invite: string } }) {
  const links = draft.accessLinks;
  if (!links?.self || !links.invite) throw new Error('Creation must return the buyer link and seller invitation');
  function fragment(value: string) {
    const link = new URL(value, origin);
    expect(link.origin).toBe(origin);
    expect(link.pathname).toBe('/d/' + draft.dealId);
    expect(link.search).toBe('');
    expect(link.hash.length).toBeGreaterThan(1);
    const token = new URLSearchParams(link.hash.slice(1)).get('t');
    if (!token || token.length < 32) throw new Error('Missing party credential');
    return token;
  }
  const self = fragment(links.self);
  const invite = fragment(links.invite);
  const [buyer, seller] = draft.viewerRole === 'buyer' ? [self, invite] : [invite, self];
  expect(buyer === seller).toBe(false);
  return { buyer, seller };
}

async function writes(id: string) {
  const counts = await db.query(
    'SELECT (SELECT count(*) FROM events WHERE deal_id=$1) AS events, ' +
    '(SELECT count(*) FROM ledger WHERE deal_id=$1) AS entries', [id]);
  return counts.rows[0];
}

it('hides the deal from an unknown or missing credential, including its creation session', async () => {
  const { id, path, ctx, cookie } = await newDraft();
  const before = await writes(id);
  for (const token of [randomUUID(), undefined]) {
    const response = await read(request(path, token, undefined, cookie), ctx);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'NotFound', message: expect.any(String) });
  }
  const other = await newDraft();
  const unrelated = await read(request(path, tokens(other.draft).buyer), ctx);
  expect(unrelated.status).toBe(404);
  expect(await unrelated.json()).toEqual({ error: 'NotFound', message: expect.any(String) });
  expect(await writes(id)).toEqual(before);
});

it('shows each party only its own wallet and the held amount, never the other wallet', async () => {
  const { draft, path, ctx } = await newDraft();
  const { buyer, seller } = tokens(draft);
  const version = { termsVersion: draft.termsVersion };
  await confirm(request(path + '/confirm', seller, { ...version, role: 'seller' }), ctx);
  await confirm(request(path + '/confirm', buyer, version), ctx);
  await fund(request(path + '/fund', buyer, {}), ctx);
  const asBuyer = await (await read(request(path, buyer), ctx)).json();
  const asSeller = await (await read(request(path, seller), ctx)).json();
  expect(asBuyer.balances).toEqual({ buyer: 35_000_000, escrow: 15_000_000, seller: null });
  expect(asSeller.balances).toEqual({ buyer: null, escrow: 15_000_000, seller: 0 });
  expect(JSON.stringify(asBuyer)).not.toContain('"seller":0');
});

it('records each confirmation for its own party and reserves funding for the buyer', async () => {
  const { draft, id, path, ctx } = await newDraft();
  const { buyer, seller } = tokens(draft);
  const version = { termsVersion: draft.termsVersion };
  const rejected = await confirm(request(path + '/confirm', seller, { ...version, role: 'buyer' }), ctx);
  expect(await partyView(rejected, 'seller')).toMatchObject({ confirmed: { buyer: false, seller: true } });

  const buyerResponse = await confirm(request(path + '/confirm', buyer, version), ctx);
  const ready = await partyView(buyerResponse, 'buyer');
  expect(ready).toMatchObject({ state: 'AWAITING_FUNDS', confirmed: { buyer: true, seller: true } });
  const before = await writes(id);
  const forbidden = await fund(request(path + '/fund', seller, {}), ctx);
  expect(forbidden.status).toBe(403);
  expect(await forbidden.json()).toMatchObject({ error: 'Forbidden' });
  const returnPath = path + '/return-receive';
  const form = new FormData();
  const image = readFileSync(new URL('../../lib/presets/images/device.png', import.meta.url));
  form.set('image', new Blob([new Uint8Array(image)], { type: 'image/png' }), 'device.png');
  const upload = new Request(origin + returnPath, {
    method: 'POST', headers: { authorization: 'Bearer ' + buyer }, body: form,
  });
  for (const wrongParty of [request(returnPath, buyer, { damaged: false }), upload]) {
    const denied = await receiveReturn(wrongParty, ctx);
    expect(denied.status).toBe(403);
    expect(await denied.json()).toMatchObject({ error: 'Forbidden' });
  }
  const after = await read(request(path, buyer), ctx);
  expect(await partyView(after, 'buyer')).toMatchObject({ state: ready.state, balances: ready.balances });
  expect(await writes(id)).toEqual(before);
  const locked = await partyView(await fund(request(path + '/fund', buyer, {}), ctx), 'buyer');
  expect(locked).toMatchObject({ state: 'LOCKED', price: 15_000_000, balances: {
    buyer: ready.balances.buyer - 15_000_000, escrow: ready.balances.escrow + 15_000_000,
    seller: ready.balances.seller,
  } });
  expect(locked.events.filter((event: { type: string }) => event.type === 'FUND'))
    .toEqual([expect.objectContaining({ actor: 'buyer' })]);
  const locks = await db.query("SELECT amount::text FROM ledger WHERE deal_id=$1 AND kind='LOCK'", [id]);
  expect(locks.rows).toEqual([{ amount: '15000000' }]);
});

it('reopens one seller invitation across fresh clients without a second credit or confirmation', async () => {
  const { draft, id, path, ctx } = await newDraft();
  const { buyer, seller } = tokens(draft);
  expect(draft.viewerRole).toBe('buyer');
  expect('secretCode' in draft).toBe(false);
  const first = await read(request(path, seller), ctx);
  const initial = await partyView(first, 'seller');
  expect(initial.dealId).toBe(id);
  const saved = await confirm(request(path + '/confirm', seller, { termsVersion: draft.termsVersion }), ctx);
  expect(await partyView(saved, 'seller')).toMatchObject({ confirmed: { buyer: false, seller: true } });
  const before = await writes(id);
  // An opening credit for a participant may have no deal_id.
  const ledgerBefore = await db.query('SELECT count(*) AS entries FROM ledger');
  const reopened = await read(request(path, seller), ctx);
  const view = await partyView(reopened, 'seller');
  expect(view).toMatchObject({ dealId: id, viewerRole: 'seller', state: 'DRAFT',
    confirmed: { buyer: false, seller: true }, balances: initial.balances });
  expect(view.secretCode === initial.secretCode).toBe(true);
  const buyerView = await read(request(path, buyer), ctx);
  expect(await partyView(buyerView, 'buyer')).toMatchObject({ dealId: id, confirmed: view.confirmed });
  expect(await writes(id)).toEqual(before);
  expect((await db.query('SELECT count(*) AS entries FROM ledger')).rows).toEqual(ledgerBefore.rows);
});

it('rotates only an unopened invitation and joins once for a seller-created preset', async () => {
  const { draft, id, path, ctx } = await newDraft('seller', true);
  expect(draft).toMatchObject({ viewerRole: 'seller', parties: { buyer: false, seller: true } });
  const { buyer, seller } = tokens(draft);
  const { POST: rotate } = await import('../../app/api/deals/[id]/invite/rotate/route');
  const { POST: join } = await import('../../app/api/deals/[id]/join/route');
  expect((await rotate(request(path + '/invite/rotate', buyer, {}), ctx)).status).toBe(403);
  const replacement = await rotate(request(path + '/invite/rotate', seller, {}), ctx);
  expect(replacement.status).toBe(200);
  const { invite } = await replacement.json();
  const newToken = new URLSearchParams(new URL(invite, origin).hash.slice(1)).get('t')!;
  expect(newToken.length).toBeGreaterThanOrEqual(32);
  expect((await read(request(path, buyer), ctx)).status).toBe(404);
  const hashes = await db.query<{ token_hash: string }>('SELECT token_hash FROM deal_access WHERE deal_id=$1', [id]);
  expect(new Set(hashes.rows.map(row => row.token_hash))).toEqual(new Set(
    [newToken, seller].map(token => createHash('sha256').update(token).digest('hex'))));
  const before = await partyView(await read(request(path, newToken), ctx), 'buyer');
  expect(before.parties).toEqual({buyer:false,seller:true});
  expect('secretCode' in before).toBe(false);
  const opened = await partyView(await join(request(path + '/join', newToken, {}), ctx), 'buyer');
  expect(opened.parties).toEqual({buyer:true,seller:true});
  const timestamps = () => db.query('SELECT role,first_seen_at::text FROM deal_access WHERE deal_id=$1 ORDER BY role', [id]);
  const first = await timestamps();
  expect((await join(request(path + '/join', newToken, {}), ctx)).status).toBe(200);
  expect((await timestamps()).rows).toEqual(first.rows);
  expect((await rotate(request(path + '/invite/rotate', seller, {}), ctx)).status).toBe(409);
  expect(opened.balances).toEqual({ buyer:50_000_000, escrow:0, seller:null });
});
it('requires a configured staff key for arbitration, clock advance and reset', async () => {
  const { POST: decide } = await import('../../app/api/deals/[id]/decide/route');
  const { POST: advance } = await import('../../app/api/session/advance/route');
  const { POST: session } = await import('../../app/api/session/route');
  vi.stubEnv('STAFF_KEY', 'staff-fixture');
  const { path, ctx, cookie } = await newDraft();
  for (const key of [null, 'incorrect']) {
    const staffRequest = (body: object) => {
      const req = request(path, undefined, body, cookie);
      if (key) req.headers.set('x-staff-key', key);
      return req;
    };
    for (const response of [
      await decide(staffRequest({outcome:'release',reason:'Review completed'}),ctx),
      await advance(staffRequest({hours:1})), await session(staffRequest({reset:true})),
    ]) {
      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({ error:'Forbidden' });
    }
  }
});

it('tells each party who created the deal so the invited side can be welcomed', async () => {
  for (const creator of ['buyer', 'seller'] as const) {
    const { draft, id, path, ctx } = await newDraft(creator, creator === 'seller');
    const { buyer, seller } = tokens(draft);
    for (const [role, token] of [['buyer', buyer], ['seller', seller]] as const) {
      const view = await partyView(await read(request(path, token), ctx), role);
      expect(view.dealId).toBe(id);
      expect(view.creatorRole).toBe(creator);
    }
  }
});

it('gives each party the other side reputation as counts only, null while that side has no account', async () => {
  const { draft, path, ctx } = await newDraft();
  const { buyer } = tokens(draft);
  const view = await partyView(await read(request(path, buyer), ctx), 'buyer');
  expect(view.counterparty).toEqual({ reputation: null });
});
