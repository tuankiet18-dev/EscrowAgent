import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { act, advanceClock } from '../../lib/service';
import { DISPUTE_MS, RETURN_MS } from '../../lib/config';
import { createWallets } from '../../lib/domain/ledger';

const db = new PGlite();
beforeAll(async () => {
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  await db.exec("INSERT INTO sessions(id) VALUES ('owner'), ('other')");
});
afterAll(() => db.close());

async function draft(id: string) {
  await db.query("INSERT INTO deals(id,session_id,state,price,terms,extract,secret_code) VALUES ($1,'owner','DRAFT',15000000,'[]',$2,'4821')",
    [id, JSON.stringify({ san_pham: 'Phone', can_xem_ky: [], thong_tin_con_thieu: [], tu_choi_ky_quy: false })]);
  await createWallets(db, 'owner', id);
}
async function confirmed(id: string) {
  await draft(id);
  for (const party of ['buyer','seller'] as const) {
    await act(db, 'owner', id, { type: 'CONFIRM', actor: party, party, termsVersion: 1 });
  }
}
const fund = { type: 'FUND', actor: 'buyer' } as const;

it('serializes repeated funding and records one transition and one debit', async () => {
  await confirmed('repeat');
  const views = await Promise.all([act(db, 'owner', 'repeat', fund), act(db, 'owner', 'repeat', fund)]);
  for (const view of views) expect(view.balances).toEqual({ buyer: 35_000_000, escrow: 15_000_000, seller: 0 });
  expect((await db.query("SELECT id FROM ledger WHERE kind='LOCK' AND deal_id='repeat'")).rows).toHaveLength(1);
  expect((await db.query("SELECT id FROM events WHERE type='FUND' AND deal_id='repeat'")).rows).toHaveLength(1);
  await expect(act(db,'owner','repeat',{ ...fund, actor:'seller' })).rejects.toMatchObject({ code:'Forbidden' });
  await expect(act(db,'other','repeat',fund)).rejects.toMatchObject({ code:'NotFound' });
});

it('serializes late cancellation and shipment without releasing the same balance twice', async () => {
  await confirmed('race');
  await act(db,'owner','race',fund);
  await db.query("UPDATE deals SET ship_deadline=1 WHERE id='race'");
  const outcomes = await Promise.allSettled([
    act(db,'owner','race',{ type:'CANCEL_LATE', actor:'buyer' }),
    act(db,'owner','race',{ type:'SHIP_EVIDENCE', actor:'seller' }),
  ]);
  expect(outcomes.filter(result => result.status === 'fulfilled')).toHaveLength(1);
  expect((await db.query("SELECT kind FROM ledger WHERE deal_id='race' ORDER BY id")).rows)
    .toEqual([{kind:'OPEN'}, {kind:'LOCK'}, {kind:'REFUND'}]);
});

it('commits a due transition even when the subsequent action is rejected', async () => {
  await confirmed('expired');
  await act(db,'owner','expired',fund);
  await db.query("UPDATE deals SET state='INSPECTION', inspection_deadline=1 WHERE id='expired'");
  await expect(act(db,'owner','expired',{ type:'RECEIVE', actor:'buyer' })).rejects.toMatchObject({ code:'IllegalTransition' });
  expect((await db.query("SELECT state FROM deals WHERE id='expired'")).rows).toEqual([{state:'RELEASED'}]);
  expect((await db.query("SELECT idem_key FROM ledger WHERE deal_id='expired' AND kind='RELEASE'")).rows)
    .toEqual([{idem_key:'tick:expired:INSPECTION'}]);
});

it('rolls back the debit and state if recording the event fails', async () => {
  await confirmed('rollback');
  await db.exec("ALTER TABLE events ADD CONSTRAINT reject_test_fund CHECK (deal_id <> 'rollback' OR type <> 'FUND')");
  try {
    await expect(act(db,'owner','rollback',fund)).rejects.toThrow();
    expect((await db.query("SELECT state FROM deals WHERE id='rollback'")).rows).toEqual([{state:'AWAITING_FUNDS'}]);
    expect((await db.query("SELECT kind FROM ledger WHERE deal_id='rollback'")).rows).toEqual([{kind:'OPEN'}]);
  } finally {
    await db.exec("ALTER TABLE events DROP CONSTRAINT reject_test_fund");
  }
});

it('settles every elapsed deadline on advance and records the terminal effect only once', async () => {
  await confirmed('overdue');
  await act(db, 'owner', 'overdue', fund);
  const disputeDeadline = Date.now() - RETURN_MS - DISPUTE_MS;
  await db.query("UPDATE deals SET state='DISPUTED', goods_with='buyer', dispute_deadline=$2 WHERE id=$1",
    ['overdue', disputeDeadline]);
  await advanceClock(db, 'owner', 1);
  await advanceClock(db, 'owner', 1);
  expect((await db.query("SELECT state, return_deadline FROM deals WHERE id='overdue'")).rows)
    .toEqual([{ state: 'RELEASED', return_deadline: disputeDeadline + RETURN_MS }]);
  expect((await db.query("SELECT id FROM events WHERE deal_id='overdue' AND type='TICK'")).rows).toHaveLength(2);
  expect((await db.query("SELECT kind FROM ledger WHERE deal_id='overdue' ORDER BY id")).rows)
    .toEqual([{kind:'OPEN'}, {kind:'LOCK'}, {kind:'RELEASE'}]);
});
