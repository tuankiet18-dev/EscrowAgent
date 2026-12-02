import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { withDeal } from '../../lib/service';
import { createWallets } from '../../lib/domain/ledger';
import type { Db } from '../../lib/db';

const pg = new PGlite();
beforeAll(async () => {
  await pg.exec(readFileSync(new URL('../../lib/schema.sql', import.meta.url), 'utf8'));
  await pg.exec("INSERT INTO sessions(id) VALUES ('owner')");
});
afterAll(() => pg.close());

/** Đếm số "đợt" truy vấn nối tiếp: truy vấn gửi cùng lúc (pipeline) chỉ tính một đợt. Mỗi đợt là một vòng đi về tới database. */
function counting(base: PGlite) {
  const stats = { waves: 0, queries: 0 };
  let inflight = 0;
  const wrap = <T extends { query: PGlite['query'] }>(tx: T): T => ({
    ...tx,
    query: (async (...args: Parameters<PGlite['query']>) => {
      if (inflight === 0) stats.waves++;
      inflight++; stats.queries++;
      try { return await (tx.query as PGlite['query'])(...args); } finally { inflight--; }
    }) as PGlite['query'],
  });
  const db = {
    query: wrap(base).query,
    transaction: <R>(work: (tx: never) => Promise<R>) => base.transaction(tx => work(wrap(tx) as never)),
  } as unknown as Db;
  return { db, stats };
}

it('reads a deal in few sequential database rounds', async () => {
  await pg.query("INSERT INTO deals(id,session_id,state,price,terms,extract,secret_code) VALUES ('rt','owner','DRAFT',15000000,'[]',$1,'4821')",
    [JSON.stringify({ san_pham: 'Phone', can_xem_ky: [], thong_tin_con_thieu: [], tu_choi_ky_quy: false })]);
  await createWallets(pg, 'owner', 'rt');
  const { db, stats } = counting(pg);
  const view = await withDeal(db, 'owner', 'rt', deal => deal.view());
  expect(view.state).toBe('DRAFT');
  console.log('round-trips', JSON.stringify(stats));
  expect(stats.waves).toBeLessThanOrEqual(4);
});
