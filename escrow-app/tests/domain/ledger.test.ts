import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { applyEffect, balances, createWallets } from '../../lib/domain/ledger';

const db = new PGlite();
const price = 15_000_000;
const start = 50_000_000;
beforeAll(async () => {
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  await db.query("INSERT INTO sessions (id) VALUES ('session')");
}, 30_000);
afterAll(() => db.close());

async function deal(id: string) {
  await db.query("INSERT INTO deals (id, session_id, state, extract, terms, secret_code) VALUES ($1,'session','DRAFT','{}','[]','4821')", [id]);
  await createWallets(db, 'session', id);
}

it('locks once, releases once and refuses an unfunded refund', async () => {
  await deal('release');
  const lock = { op: 'LOCK', amount: price } as const;
  const attempts = await Promise.all(Array.from({ length: 10 }, () => applyEffect(db, 'release', lock, 'fund:release')));
  expect(attempts.filter(a => a.applied)).toHaveLength(1);
  expect(await balances(db, 'release')).toEqual({ buyer: start - price, escrow: price, seller: 0 });
  await applyEffect(db, 'release', { op: 'RELEASE', amount: price }, 'release:release');
  await expect(applyEffect(db, 'release', { op: 'REFUND', amount: price }, 'refund:release')).rejects.toThrow();
  expect(await balances(db, 'release')).toEqual({ buyer: 35_000_000, escrow: 0, seller: price });
});

it('keeps a split atomic and repeatable', async () => {
  await deal('split');
  await applyEffect(db, 'split', { op: 'LOCK', amount: price }, 'fund:split');
  const split = { op: 'SPLIT', toSeller: 13_000_000, toBuyer: 2_000_000 } as const;
  await applyEffect(db, 'split', split, 'split:split');
  expect(await applyEffect(db, 'split', split, 'split:split')).toEqual({ applied: false });
  expect(await balances(db, 'split')).toEqual({ buyer: 37_000_000, escrow: 0, seller: 13_000_000 });
});

it('rolls back money and state if the subsequent event insert fails', async () => {
  await deal('rollback');
  await expect(db.transaction(async tx => {
    await applyEffect(tx, 'rollback', { op: 'LOCK', amount: price }, 'fund:rollback');
    await tx.query("UPDATE deals SET state='LOCKED' WHERE id='rollback'");
    await tx.query("INSERT INTO events (deal_id, at, actor, type) VALUES ('rollback',0,NULL,'FUND')");
  })).rejects.toThrow();
  expect(await balances(db, 'rollback')).toEqual({ buyer: start, escrow: 0, seller: 0 });
  expect((await db.query("SELECT state FROM deals WHERE id='rollback'")).rows).toEqual([{ state: 'DRAFT' }]);
});

it('conserves money in 200 reproducible valid and invalid sequences', async () => {
  let seed = 1234567;
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0);
  for (let i = 0; i < 200; i++) {
    const id = 'sequence-' + i;
    await deal(id);
    const amount = next() % (start * 2) + 1;
    if (amount > start) {
      await expect(applyEffect(db, id, { op: 'LOCK', amount }, 'fund:' + id)).rejects.toThrow();
    } else {
      await applyEffect(db, id, { op: 'LOCK', amount }, 'fund:' + id);
      const op = next() % 2 === 0 ? 'RELEASE' : 'REFUND';
      await applyEffect(db, id, { op, amount }, 'settle:' + id);
      await expect(applyEffect(db, id, { op, amount }, 'extra:' + id)).rejects.toThrow();
    }
    const balance = await balances(db, id);
    expect(balance.buyer + balance.seller + balance.escrow).toBe(start);
    expect(Math.min(balance.buyer, balance.seller, balance.escrow)).toBeGreaterThanOrEqual(0);
  }
}, 30_000);
