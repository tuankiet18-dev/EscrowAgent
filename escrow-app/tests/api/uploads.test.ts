import { POST as rotate } from '../../app/api/deals/[id]/invite/rotate/route';
import { accessSchema, partyRequest, staffFixture, staffPost, wireView, balancesLike } from './party-client';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { POST as create } from '../../app/api/deals/route';
import { GET as reload } from '../../app/api/deals/[id]/route';
import { POST as ship } from '../../app/api/deals/[id]/ship/route';
import { POST as carrier } from '../../app/api/carrier/webhook/route';
import { POST as evidence } from '../../app/api/deals/[id]/evidence/route';
import { POST as retake } from '../../app/api/deals/[id]/evidence/retake/route';
import { POST as answer } from '../../app/api/deals/[id]/answer/route';
import { POST as inspect } from '../../app/api/deals/[id]/inspect/route';
import { POST as receiveReturn } from '../../app/api/deals/[id]/return-receive/route';
import { POST as advance } from '../../app/api/session/advance/route';
import { AI_CALLS_PER_SESSION, HOUR, IMAGE_MAX_BYTES, INSPECT_MS, REQUEST_MAX_BYTES, RETURN_RECEIVE_MS } from '../../lib/config';
import * as database from '../../lib/db';
import type { DealState, ReadValue } from '../../lib/domain/types';
import { act } from '../../lib/service';

const db = new PGlite();
const fetchProvider = vi.fn<typeof fetch>();
const emptyRead: ReadValue = {
  model: null, dung_luong_gb: null, pin_pct: null, imei_4_cuoi: [], serial_cuoi: null,
  chu_ky_sac: null, ma_xac_thuc: null, mo_ta: null, do_tin_cay: 0.95,
};
const held = { buyer: 35_000_000, escrow: 15_000_000, seller: 0 };

function providerRead(value: Partial<ReadValue>) {
  return Response.json({ choices: [{ message: { content: JSON.stringify({ ...emptyRead, ...value }) } }] });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}

beforeAll(async () => {
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  await db.exec(accessSchema);
  vi.stubEnv('STAFF_KEY', staffFixture);
  vi.spyOn(database, 'openDb').mockReturnValue(db);
});
beforeEach(() => {
  vi.stubEnv('STAFF_KEY', staffFixture);
  vi.stubEnv('LLM_DISABLED', '0');
  vi.stubEnv('OPENAI_API_KEY', 'test-upload-key');
  vi.stubEnv('IP_SALT', 'test-upload-salt');
  fetchProvider.mockReset().mockImplementation(async () => providerRead({}));
  vi.stubGlobal('fetch', fetchProvider);
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
afterAll(async () => { vi.restoreAllMocks(); await db.close(); });

function json(data: object, cookie = '') {
  return new Request('https://example.test/api', {
    method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(data),
  });
}

type Handler = typeof ship;
async function funded(state: DealState = 'LOCKED', creator: 'buyer' | 'seller' = 'buyer') {
  const response = await create(json({ preset: 'p1', chat: '', role: creator }));
  expect(response.status).toBe(201);
  const cookie = response.headers.get('set-cookie')!.split(';')[0];
  const sid = cookie.slice(4);
  const draft = await response.json();
  const { dealId } = wireView.parse(draft);
  for (const party of ['buyer', 'seller'] as const) {
    await act(db, sid, dealId, { type: 'CONFIRM', actor: party, party, termsVersion: 1 });
  }
  await act(db, sid, dealId, { type: 'FUND', actor: 'buyer' });
  // Live deals have no preset, including at the independently tested return entry point.
  await db.query(
    `UPDATE deals SET preset=NULL, state=$2, shipped_ids=$3, goods_with=$4,
     return_receive_deadline=$5 WHERE id=$1`,
    [dealId, state, state === 'RETURN_DELIVERED' ? JSON.stringify({ imei_4_cuoi: ['8842'], serial_cuoi: null }) : null,
      'seller', state === 'RETURN_DELIVERED' ? Date.now() + RETURN_RECEIVE_MS : null],
  );
  const context = { params: Promise.resolve({ id: dealId }) };
  return {
    draft, dealId, context, cookie, sid,
    call: (route: Handler, body: FormData | object, quotaCookie = cookie) => {
      const request = partyRequest(draft, body);
      if (quotaCookie) request.headers.set('cookie', quotaCookie);
      return route(request, context);
    },
    get: async () => wireView.parse(await (await reload(partyRequest(draft,{},'seller'), context)).json()),
  };
}

function photo(name: string) {
  return new Uint8Array(readFileSync(new URL(`../../lib/presets/images/${name}.png`, import.meta.url)));
}

function bytes(size: number) {
  const value = new Uint8Array(size);
  value.set(photo('device').subarray(0, 8));
  return value;
}

function upload(role: string, fields: Array<[string, Uint8Array<ArrayBuffer>, string?]>) {
  const form = new FormData();
  form.set('role', role);
  for (const [name, data, mime = 'image/png'] of fields) {
    form.append(name, new Blob([data], { type: mime }), 'photo');
  }
  return form;
}

async function sendWithImages(d: Awaited<ReturnType<typeof funded>>) {
  const current = await d.get();
  fetchProvider
    .mockResolvedValueOnce(providerRead({ ma_xac_thuc: current.secretCode }))
    .mockResolvedValueOnce(providerRead({ imei_4_cuoi: ['8842'] }));
  const send = await d.call(ship, upload('seller', [['image', photo('parcel')], ['idImage', photo('device')]]));
  expect(send.status).toBe(200);
  return send.json();
}

it('releases its own inspection claim when an invitation rotates during OCR', async () => {
  const d = await funded('INSPECTION','seller');
  const started = deferred<void>();
  const finish = deferred<void>();
  fetchProvider.mockImplementationOnce(async () => {
    started.resolve();
    await finish.promise;
    return providerRead({});
  });
  const pending = d.call(evidence, upload('buyer', [['images',photo('device')]]));
  try {
    await Promise.race([started.promise, pending.then(() => { throw new Error('OCR did not start'); })]);
    expect((await rotate(partyRequest(d.draft,{},'seller'), d.context)).status).toBe(200);
  } finally { finish.resolve(); }
  expect((await pending).status).toBe(404);
  const rows = await db.query('SELECT stage FROM evidence WHERE deal_id=$1 AND stage IN (0,2)', [d.dealId]);
  expect(rows.rows).toEqual([]);
  expect((await d.get()).balances).toEqual(balancesLike(held));
});

it('charges a visiting seller for OCR independently of the deal creator', async () => {
  const d = await funded();
  const sent = await d.call(ship, upload('seller', [['image',photo('parcel')]]), '');
  expect(sent.status).toBe(200);
  const cookie = sent.headers.get('set-cookie')?.match(/sid=([^;]+)/)?.[1];
  expect(cookie).toBeTruthy();
  expect(cookie).not.toBe(d.sid);
  const count = async (id: string) => (await db.query('SELECT ai_calls FROM sessions WHERE id=$1',[id])).rows;
  expect(await count(d.sid)).toEqual([{ai_calls:0}]);
  expect(await count(cookie!)).toEqual([{ai_calls:1}]);
});

it('checks shipping photos, creates one waybill and stores only digests and normalized reads', async () => {
  const d = await funded();
  const sent = await sendWithImages(d);
  expect(sent).toMatchObject({
    state: 'SHIPPED', waybill: expect.stringMatching(/^VD-\d{5}$/), codeFound: true,
    shippedIds: { imei_4_cuoi: ['8842'], serial_cuoi: null }, balances: balancesLike(held),
  });
  expect(sent.shipments).toMatchObject([{ leg: 'out', status: 'created', waybill: sent.waybill }]);
  expect((await db.query(`SELECT stage, kind, image_sha256, read_value FROM evidence WHERE deal_id=$1 ORDER BY kind`,
    [d.dealId])).rows).toEqual([
    { stage: 1, kind: 'id', image_sha256: createHash('sha256').update(photo('device')).digest('hex'),
      read_value: { ...emptyRead, imei_4_cuoi: ['8842'] } },
    { stage: 1, kind: 'package', image_sha256: createHash('sha256').update(photo('parcel')).digest('hex'),
      read_value: { ...emptyRead, ma_xac_thuc: (await d.get()).secretCode } },
  ]);
  expect(fetchProvider).toHaveBeenCalledTimes(2);
  vi.stubEnv('LLM_DISABLED', '1');
  const retry = await d.call(ship, upload('seller', [['image', photo('parcel')], ['idImage', photo('device')]]));
  expect(await retry.json()).toMatchObject({ state: 'SHIPPED', waybill: sent.waybill, codeFound: true });
  expect(fetchProvider).toHaveBeenCalledTimes(2);
});

it('validates actual multipart bytes, signature, role and ownership before calling AI', async () => {
  const d = await funded();
  const image = photo('parcel');
  const invalidCases = [
    { form: upload('seller', [['image', bytes(IMAGE_MAX_BYTES + 1)]]), status: 413 },
    { form: upload('seller', [['image', bytes(IMAGE_MAX_BYTES)], ['idImage', bytes(REQUEST_MAX_BYTES - IMAGE_MAX_BYTES)]]), status: 413 },
    { form: upload('seller', [['image', image, 'image/jpeg']]), status: 415 },
    { form: upload('seller', [['image', new Uint8Array([1, 2, 3]), 'image/png']]), status: 415 },
    { form: upload('seller', [['image', image, 'image/gif']]), status: 415 },
    { form: upload('seller', [['image', image], ['image', image]]), status: 400 },
    { form: upload('seller', [['unexpected', image]]), status: 400 },
    { form: upload('buyer', [['image', image]]), status: 403 },
  ];
  for (const { form, status } of invalidCases) expect((await d.call(ship, form)).status).toBe(status);
  const impostor = await funded();
  const foreign = new Request('https://example.test/api', { method: 'POST', headers: { cookie: impostor.cookie },
    body: upload('seller', [['image', image]]) });
  expect((await ship(foreign, d.context)).status).toBe(404);
  expect((await d.call(evidence, upload('buyer', [['images', image]]))).status).toBe(409);
  expect((await db.query('SELECT ai_calls FROM sessions WHERE id=$1', [d.sid])).rows).toEqual([{ ai_calls: 0 }]);
  expect(fetchProvider).not.toHaveBeenCalled();
});

it('recovers a stale upload and allows retry after the provider fails without saving partial evidence', async () => {
  const d = await funded();
  const jpeg = new Uint8Array(readFileSync(new URL('../fixtures/ocr/images/I03.jpg', import.meta.url)));
  const photos = () => upload('seller', [['image', jpeg, 'image/jpeg']]);
  await db.query(
    `INSERT INTO evidence (id,deal_id,stage,kind,image_sha256,read_value,at) VALUES ('stopped-worker',$1,0,'ship',$2,'{}',$3)`,
    [d.dealId, 'a'.repeat(64), Date.now() - 120_000]);
  fetchProvider.mockRejectedValue(new Error('Provider unavailable'));
  const failure = await d.call(ship, photos());
  expect(failure.status).toBe(503);
  expect((await d.get()).shipments).toEqual([]);
  expect((await db.query('SELECT id FROM evidence WHERE deal_id=$1', [d.dealId])).rows).toEqual([]);
  expect((await db.query('SELECT ai_calls FROM sessions WHERE id=$1', [d.sid])).rows).toEqual([{ ai_calls: 2 }]);
  fetchProvider.mockResolvedValueOnce(providerRead({}));
  const retry = await d.call(ship, photos());
  expect(await retry.json()).toMatchObject({
    state: 'SHIPPED', codeFound: false, shippedIds: null,
    warnings: expect.arrayContaining([expect.stringContaining('mã xác thực'), expect.stringContaining('mã nhận diện')]),
  });
});

it('merges live photos by criterion, records warnings and exercises deterministic buyer decisions', async () => {
  const d = await funded();
  const { waybill } = await sendWithImages(d);
  for (const status of ['picked', 'delivered']) {
    expect((await carrier(json({ waybill, status }, d.cookie))).status).toBe(200);
  }
  fetchProvider
    .mockResolvedValueOnce(providerRead({ model: 'iPhone 15 Pro', dung_luong_gb: 256, imei_4_cuoi: ['8824'], do_tin_cay: 0.97 }))
    .mockResolvedValueOnce(providerRead({ pin_pct: 89, do_tin_cay: 0.90 }))
    .mockResolvedValueOnce(providerRead({}));
  const photos = () => upload('buyer', [['images', photo('device-8824')], ['images', photo('battery-81')], ['unboxImage', photo('unboxing')]]);
  const checked = await d.call(evidence, photos());
  expect(checked.status).toBe(200);
  expect(await checked.json()).toMatchObject({
    state: 'INSPECTION', balances: balancesLike(held), gate: { noOpenIssue: false, noIdMismatch: false },
    results: expect.arrayContaining([
      expect.objectContaining({ key: 'model', verdict: 'pass' }),
      expect.objectContaining({ key: 'pin_toi_thieu_pct', verdict: 'fail', shown: '89' }),
      expect.objectContaining({ key: 'imei_4_so_cuoi', verdict: 'fail' }),
    ]),
    warnings: expect.arrayContaining([expect.stringContaining('ảnh mở hộp'), expect.stringContaining('Mã nhận diện')]),
    needsBuyer: ['mau', 'tinh_trang_khung'],
  });
  expect((await d.call(evidence, photos())).status).toBe(200);
  expect(fetchProvider).toHaveBeenCalledTimes(5);
  expect((await d.call(evidence, upload('buyer', [['images', photo('device')]]))).status).toBe(409);
  expect((await d.call(answer, { role: 'buyer', key: 'pin_toi_thieu_pct', verdict: 'pass' })).status).toBe(409);
  for (const key of ['mau', 'tinh_trang_khung']) {
    expect((await d.call(answer, { role: 'buyer', key, verdict: 'pass' })).status).toBe(200);
  }
  expect(await (await d.call(inspect, { role: 'buyer', buyerAccepts: false })).json())
    .toMatchObject({ state: 'DISPUTED', balances: balancesLike(held) });
});

it('reads returned identity separately and enforces it at confirmation', async () => {
  const d = await funded('RETURN_DELIVERED');
  fetchProvider.mockResolvedValueOnce(providerRead({ imei_4_cuoi: ['8824'] }));
  const photos = () => upload('seller', [['image', photo('device-8824')]]);
  expect(await (await d.call(receiveReturn, photos())).json())
    .toMatchObject({ idCheck: 'mismatch', state: 'RETURN_DELIVERED', balances: balancesLike(held) });
  expect((await d.get()).idCheck).toBe('mismatch');
  expect((await d.call(receiveReturn, photos())).status).toBe(200);
  expect(fetchProvider).toHaveBeenCalledTimes(1);
  expect((await d.call(receiveReturn, upload('seller', [['image', photo('device')]]))).status).toBe(409);
  const confirm = { role: 'seller', damaged: false, match: true };
  expect((await d.call(receiveReturn, confirm)).status).toBe(400);
  expect(await (await d.call(receiveReturn, { ...confirm, note: 'Mã trên máy khác.' })).json())
    .toMatchObject({ state: 'ARBITER', balances: balancesLike(held) });
});

it('commits the quota before OCR and drops its result if a return expires in flight', async () => {
  const d = await funded('RETURN_DELIVERED');
  const started = deferred<void>();
  const modelResponse = deferred<Response>();
  fetchProvider.mockImplementationOnce(() => {
    started.resolve();
    return modelResponse.promise;
  });
  const reading = d.call(receiveReturn, upload('seller', [['image', photo('device-8824')]]));
  try {
    await Promise.race([started.promise, reading.then(response => { throw new Error(`OCR did not start (${response.status})`); })]);
    expect((await db.query('SELECT ai_calls FROM sessions WHERE id=$1', [d.sid])).rows).toEqual([{ ai_calls: 1 }]);
    expect((await advance(staffPost({hours: RETURN_RECEIVE_MS / HOUR,sessionId:d.sid}))).status).toBe(200);
    expect((await d.get()).state).toBe('REFUNDED');
  } finally {
    modelResponse.resolve(providerRead({ imei_4_cuoi: ['8824'] }));
  }
  expect((await reading).status).toBe(409);
  expect((await db.query('SELECT id FROM evidence WHERE deal_id=$1', [d.dealId])).rows).toEqual([]);
  expect((await d.get()).balances).toEqual(balancesLike({ buyer: 50_000_000, escrow: 0, seller: 0 }));
});

async function enterInspection(onlyBattery = false) {
  const d = await funded();
  if (onlyBattery) {
    await db.query("UPDATE deals SET terms=$2 WHERE id=$1", [
      d.dealId, JSON.stringify([{ key: 'pin_toi_thieu_pct', value: '90', tier: 1 }]),
    ]);
  }
  const { waybill } = await sendWithImages(d);
  for (const status of ['picked', 'delivered']) {
    expect((await carrier(json({ waybill, status }, d.cookie))).status).toBe(200);
  }
  return d;
}

function pendingOcr() {
  const started = deferred<void>();
  const reply = deferred<Response>();
  fetchProvider.mockImplementationOnce(() => {
    started.resolve();
    return reply.promise;
  });
  return {
    reply: reply.resolve,
    waitFor: (reading: Promise<Response>) => Promise.race([
      started.promise, reading.then(response => { throw new Error(`OCR did not start (${response.status})`); }),
    ]),
  };
}

it.each([
  { checkpoint: true, pin: 89, state: 'ARBITER', expectedBalances: held },
  { checkpoint: false, pin: 92, state: 'RELEASED', expectedBalances: { buyer: 35_000_000, escrow: 0, seller: 15_000_000 } },
])('settles timely evidence using the OCR decision after the deadline (intervening reads=$checkpoint)', async ({
  checkpoint, pin, state, expectedBalances,
}) => {
  const d = await enterInspection(true);
  const ocr = pendingOcr();
  const reading = d.call(evidence, upload('buyer', [['images', photo('battery')]]));
  try {
    await ocr.waitFor(reading);
    if (checkpoint) {
      expect((await advance(staffPost({hours: INSPECT_MS / HOUR,sessionId:d.sid}))).status).toBe(200);
      expect(await d.get()).toMatchObject({ state: 'INSPECTION', balances: balancesLike(held) });
    } else {
      // Cross the deadline without a route-driven settlement before OCR finalization.
      await db.query('UPDATE sessions SET clock_offset_ms=$2 WHERE id=$1', [d.sid, INSPECT_MS]);
    }
  } finally {
    ocr.reply(providerRead({ pin_pct: pin }));
  }
  const response = await reading;
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ state, balances: balancesLike(expectedBalances),
    results: [expect.objectContaining({ key: 'pin_toi_thieu_pct', shown: String(pin) })] });
  expect((await db.query('SELECT state,inspect_flags FROM deals WHERE id=$1', [d.dealId])).rows)
    .toEqual([{ state, inspect_flags: { hasOpenIssue: pin < 90, idMismatch: false } }]);
});

it('allows retry after a provider failure and sends the unresolved timely submission to review when due', async () => {
  const d = await enterInspection(true);
  const photos = () => upload('buyer', [['images', photo('battery')]]);
  fetchProvider.mockRejectedValue(new Error('Provider unavailable'));
  expect((await d.call(evidence, photos())).status).toBe(503);
  expect(await d.get()).toMatchObject({ state: 'INSPECTION', gate: { noOpenIssue: false }, balances: balancesLike(held) });
  const ocr = pendingOcr();
  const reading = d.call(evidence, photos());
  try {
    await ocr.waitFor(reading);
    await db.query('UPDATE sessions SET clock_offset_ms=$2 WHERE id=$1', [d.sid, INSPECT_MS]);
  } finally {
    ocr.reply(new Response(null, { status: 500 }));
  }
  expect((await reading).status).toBe(503);
  expect((await db.query('SELECT state FROM deals WHERE id=$1', [d.dealId])).rows).toEqual([{ state: 'ARBITER' }]);
  expect(await d.get()).toMatchObject({ state: 'ARBITER', balances: balancesLike(held) });
  expect((await db.query('SELECT id FROM evidence WHERE deal_id=$1 AND stage IN (0, 2)', [d.dealId])).rows).toEqual([]);
});

it('preserves escrow when a timely inspection worker lost its lease before admission', async () => {
  const d = await enterInspection(true);
  await db.query(
    `INSERT INTO evidence (id,deal_id,stage,kind,image_sha256,read_value,at) VALUES ('stopped-inspection',$1,0,'evidence',$2,'{}',$3)`,
    [d.dealId, 'a'.repeat(64), Date.now() - 120_000]);
  expect((await advance(staffPost({hours: INSPECT_MS / HOUR,sessionId:d.sid}))).status).toBe(200);
  expect(await d.get()).toMatchObject({ state: 'ARBITER', balances: balancesLike(held) });
  expect((await db.query('SELECT id FROM evidence WHERE deal_id=$1 AND stage=0', [d.dealId])).rows).toEqual([]);
});

it.each([{ disabled: true, status: 503 }, { disabled: false, status: 429 }])(
  'keeps the ordinary silence deadline when OCR is denied admission (disabled=$disabled)', async ({disabled, status}) => {
    const d = await enterInspection(true);
    fetchProvider.mockClear();
    if (disabled) vi.stubEnv('LLM_DISABLED', '1');
    else await db.query('UPDATE sessions SET ai_calls=$2 WHERE id=$1', [d.sid, AI_CALLS_PER_SESSION]);
    expect((await d.call(evidence, upload('buyer', [['images', photo('battery')]]))).status).toBe(status);
    expect(fetchProvider).not.toHaveBeenCalled();
    expect((await d.get()).gate?.noOpenIssue).toBe(true);
    expect((await advance(staffPost({hours: INSPECT_MS / HOUR,sessionId:d.sid}))).status).toBe(200);
    expect((await d.get()).state).toBe('RELEASED');
  },
);

async function openInspection() {
  const d = await enterInspection();
  fetchProvider.mockResolvedValueOnce(providerRead({ model: 'iPhone 15 Pro', dung_luong_gb: 256, imei_4_cuoi: ['8842'] }));
  expect((await d.call(evidence, upload('buyer', [['images', photo('device')]]))).status).toBe(200);
  fetchProvider.mockClear();
  return d;
}

function retakePhoto(key: string, name: string) {
  const form = upload('buyer', [['image', photo(name)]]);
  form.set('key', key);
  return form;
}

it('rechecks only the selected unknown criterion and preserves the new result on reload', async () => {
  const d = await openInspection();
  expect((await d.call(retake, retakePhoto('model', 'battery'))).status).toBe(409);
  expect((await d.call(retake, retakePhoto('tinh_trang_khung', 'battery'))).status).toBe(400);
  expect(fetchProvider).not.toHaveBeenCalled();
  fetchProvider.mockResolvedValueOnce(providerRead({ pin_pct: 92, model: 'Different model', imei_4_cuoi: ['8824'] }));
  const makePhoto = () => retakePhoto('pin_toi_thieu_pct', 'battery');
  expect(await (await d.call(retake, makePhoto())).json()).toMatchObject({ state: 'INSPECTION',
    gate: { noIdMismatch: false }, results: expect.arrayContaining([
      expect.objectContaining({ key: 'pin_toi_thieu_pct', verdict: 'pass', shown: '92', source: 'code' }),
      expect.objectContaining({ key: 'model', verdict: 'pass', shown: 'iPhone 15 Pro' }),
    ]) });
  expect((await d.call(retake, makePhoto())).status).toBe(200);
  expect(fetchProvider).toHaveBeenCalledTimes(1);
  expect((await d.get()).results).toEqual(expect.arrayContaining([
    expect.objectContaining({ key: 'pin_toi_thieu_pct', verdict: 'pass', shown: '92' }),
  ]));
  for (const key of ['mau', 'tinh_trang_khung']) {
    expect((await d.call(answer, { role: 'buyer', key, verdict: 'pass' })).status).toBe(200);
  }
  expect((await d.get()).gate).toMatchObject({ noOpenIssue: true, noIdMismatch: false });
});

it('holds escrow at expiry when the first readable identity comes from a battery retake', async () => {
  const d = await enterInspection(true);
  fetchProvider.mockResolvedValueOnce(providerRead({}));
  expect((await d.call(evidence, upload('buyer', [['images', photo('device')]]))).status).toBe(200);
  fetchProvider.mockResolvedValueOnce(providerRead({ pin_pct: 93, imei_4_cuoi: ['8824'] }));
  expect((await d.call(retake, retakePhoto('pin_toi_thieu_pct', 'battery'))).status).toBe(200);
  // A deal inspected before the fix may already have cached a clear gate.
  await db.query("UPDATE deals SET inspect_flags=$2 WHERE id=$1",
    [d.dealId, JSON.stringify({hasOpenIssue:false, idMismatch:false})]);
  const before = await d.get();
  expect.soft(before.gate).toMatchObject({noOpenIssue:true, noIdMismatch:false});
  expect((await advance(staffPost({hours: INSPECT_MS / HOUR,sessionId:d.sid}))).status).toBe(200);
  expect(await d.get()).toMatchObject({state:'ARBITER', balances: balancesLike(held)});
});

it.each([
  { tails: ['1234', '8842'], confidence: 1, needsAnswer: false },
  { tails: ['8824'], confidence: 0.5, needsAnswer: true },
])('keeps the identity gate clear for compatible or uncertain retakes ($confidence)', async ({tails, confidence, needsAnswer}) => {
  const d = await enterInspection(true);
  fetchProvider.mockResolvedValueOnce(providerRead({}));
  expect((await d.call(evidence, upload('buyer', [['images', photo('device')]]))).status).toBe(200);
  fetchProvider.mockResolvedValueOnce(providerRead({pin_pct:93, imei_4_cuoi:tails, do_tin_cay:confidence}));
  const retaken = await d.call(retake, retakePhoto('pin_toi_thieu_pct', 'battery'));
  expect(await retaken.json()).toMatchObject({gate:{noIdMismatch:true, noOpenIssue:!needsAnswer}});
  if (needsAnswer) {
    expect((await d.call(answer, {role:'buyer', key:'pin_toi_thieu_pct', verdict:'pass'})).status).toBe(200);
  }
  expect((await advance(staffPost({hours: INSPECT_MS / HOUR,sessionId:d.sid}))).status).toBe(200);
  expect(await d.get()).toMatchObject({state:'RELEASED', balances:{escrow:0, seller:15_000_000}});
});

it('limits each key to two accepted retakes and leaves the deal unlocked while OCR runs', async () => {
  const d = await openInspection();
  const take = (name: string) => d.call(retake, retakePhoto('pin_toi_thieu_pct', name));
  expect((await take('battery')).status).toBe(200);
  const started = deferred<void>();
  const modelResponse = deferred<Response>();
  fetchProvider.mockImplementationOnce(() => {
    started.resolve();
    return modelResponse.promise;
  });
  const second = take('battery-81');
  try {
    await Promise.race([started.promise, second.then(response => { throw new Error(`OCR did not start (${response.status})`); })]);
    expect((await d.get()).state).toBe('INSPECTION');
    expect((await take('parcel')).status).toBe(429);
  } finally {
    modelResponse.resolve(providerRead({ pin_pct: 89, do_tin_cay: 0.5 }));
  }
  expect((await second).status).toBe(200);
  expect((await take('parcel')).status).toBe(429);
  expect(fetchProvider).toHaveBeenCalledTimes(2);
  expect((await d.get())).toMatchObject({ retakesLeft: { pin_toi_thieu_pct: 0 } });
  const manual = await d.call(answer, { role: 'buyer', key: 'pin_toi_thieu_pct', verdict: 'pass' });
  expect(await manual.json()).toMatchObject({ results: expect.arrayContaining([
    expect.objectContaining({ key: 'pin_toi_thieu_pct', verdict: 'pass', source: 'buyer_after_unknown' }),
  ]) });
});
