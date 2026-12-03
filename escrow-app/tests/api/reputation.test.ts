import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { reputationOf } from '../../lib/reputation';

const db = new PGlite();
let n = 0;

beforeAll(async () => {
  await db.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  await db.exec("INSERT INTO sessions(id) VALUES ('s')");
  for (const [id, at] of [['a', '2026-11-05'], ['b', '2026-11-20'], ['c', '2026-12-01'], ['d', '2026-12-03'], ['new', '2026-12-02']])
    await db.query("INSERT INTO accounts(id,email,name,role,pw_salt,pw_hash,created_at) VALUES ($1,$2,$1,'user','x','x',$3)", [id, id + '@t.test', at]);
});
afterAll(() => db.close());

/** Một giao dịch giữa hai tài khoản; null = bên đó chưa đăng nhập. */
async function deal(state: string, buyer: string | null, seller: string | null, preset: string | null = null) {
  const id = 'r' + ++n;
  await db.query("INSERT INTO deals(id,session_id,preset,state,extract,terms,secret_code) VALUES ($1,'s',$2,$3,'{}','[]','1234')", [id, preset, state]);
  await db.query("INSERT INTO deal_access(deal_id,role,token_hash,account_id) VALUES ($1,'buyer',$2,$3),($1,'seller',$4,$5)",
    [id, id + 'b', buyer, id + 's', seller]);
}

it('counts finished deals by outcome and reports the join month', async () => {
  await deal('RELEASED', 'b', 'a'); await deal('RELEASED', 'c', 'a'); await deal('RELEASED', 'b', 'a');
  await deal('REFUNDED', 'c', 'a'); await deal('PARTIAL_RELEASE', 'b', 'a');
  expect(await reputationOf(db, 'a')).toEqual({ completed: 3, refunded: 1, split: 1, joined: '2026-11' });
});

it('ignores unfinished, cancelled, preset, self and not-logged-in deals', async () => {
  await deal('FUNDED', 'b', 'd'); await deal('CANCELLED', 'b', 'd'); await deal('RELEASED', 'b', 'd', 'p1');
  await deal('RELEASED', 'd', 'd'); await deal('RELEASED', null, 'd'); await deal('RELEASED', 'd', null);
  expect(await reputationOf(db, 'd')).toEqual({ completed: 0, refunded: 0, split: 0, joined: '2026-12' });
});

it('counts the person in either role and returns no other deal detail', async () => {
  await deal('RELEASED', 'new', 'b');
  const rep = await reputationOf(db, 'new');
  expect(rep.completed).toBe(1);
  expect(Object.keys(rep).sort()).toEqual(['completed', 'joined', 'refunded', 'split']);
});
