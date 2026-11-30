import postgres from 'postgres';
import type { LedgerDatabase, LedgerTransaction } from './domain/ledger';

export type Db = LedgerDatabase;
type Executor = Pick<ReturnType<typeof postgres>, 'unsafe'>;
function adapter(sql: Executor): LedgerTransaction {
  return {
    async query<T>(statement: string, params: unknown[] = []) {
      const rows = await sql.unsafe(statement, params as postgres.ParameterOrJSON<never>[]);
      return { rows: Array.from(rows) as T[] };
    },
  };
}

let pool: Db | undefined;
export function openDb(): Db {
  if (pool) return pool;
  if (!process.env.DATABASE_URL) throw new Error('Database connection is not configured');
  const sql = postgres(process.env.DATABASE_URL, {
    prepare: false, max: 4, idle_timeout: 20,
    // The shared query interface binds JSON columns as serialized text, including with PGlite.
    types: { jsonb: { to: 3802, from: [3802], serialize: (json: string) => json, parse: JSON.parse } },
  });
  pool = {
    ...adapter(sql),
    async transaction<T>(work: (tx: LedgerTransaction) => Promise<T>) {
      const result = await sql.begin(tx => work(adapter(tx)));
      return result as T;
    },
  };
  return pool;
}
