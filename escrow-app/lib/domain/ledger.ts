import { START_BALANCE } from '../config';
import { DomainError } from './types';
import type { Effect } from './types';

type Account = 'buyer' | 'escrow' | 'seller';
type Balances = Record<Account, number>;

export interface LedgerTransaction {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}
export interface LedgerDatabase extends LedgerTransaction {
  transaction<T>(operation: (tx: LedgerTransaction) => Promise<T>): Promise<T>;
}

function inTransaction<T>(db: LedgerDatabase | LedgerTransaction, operation: (tx: LedgerTransaction) => Promise<T>) {
  return 'transaction' in db ? db.transaction(operation) : operation(db);
}

function amount(value: number): number {
  if (!Number.isSafeInteger(value) || value <= 0) throw new DomainError('InvalidAmount');
  return value;
}

export async function createWallets(db: LedgerTransaction, sessionId: string, dealId: string, buyerStart = START_BALANCE) {
  const result = await db.query<{ id: string }>(
    `WITH owner AS (
       SELECT d.id, s.clock_offset_ms FROM deals d JOIN sessions s ON s.id = d.session_id
       WHERE d.id = $1 AND s.id = $2
     ), opening AS (
       INSERT INTO ledger (deal_id, kind, from_acct, to_acct, amount, idem_key, at)
       SELECT id, 'OPEN', NULL, 'buyer', $3, $4,
              floor(extract(epoch FROM statement_timestamp()) * 1000)::bigint + clock_offset_ms
       FROM owner ON CONFLICT (idem_key) DO NOTHING
     ) SELECT id FROM owner`, [dealId, sessionId, amount(buyerStart), 'open:' + dealId]);
  if (!result.rows.length) throw new DomainError('IllegalTransition');
}

export async function balances(db: LedgerTransaction, dealId: string): Promise<Balances> {
  const { rows } = await db.query<{ account: Account; net: string | number }>(
    `SELECT movement.account, sum(movement.delta) AS net
     FROM ledger l CROSS JOIN LATERAL
       (VALUES (l.from_acct, -l.amount), (l.to_acct, l.amount)) AS movement(account, delta)
     WHERE l.deal_id = $1 AND movement.account IS NOT NULL GROUP BY movement.account`, [dealId]);
  const total: Balances = { buyer: 0, escrow: 0, seller: 0 };
  for (const { account, net } of rows) total[account] = Number(net);
  return total;
}

export async function applyEffect(
  db: LedgerDatabase | LedgerTransaction, dealId: string, effect: Effect, idemKey: string,
): Promise<{ applied: boolean }> {
  return inTransaction(db, async tx => {
    // A second statement after acquiring the lock sees the preceding writer's committed balance.
    const locked = await tx.query<{ at: string | number }>(
      `SELECT floor(extract(epoch FROM statement_timestamp()) * 1000)::bigint + s.clock_offset_ms AS at
       FROM deals d JOIN sessions s ON d.session_id = s.id WHERE d.id = $1 FOR UPDATE OF d`, [dealId]);
    if (!locked.rows.length) throw new DomainError('IllegalTransition');
    const replay = await tx.query('SELECT id FROM ledger WHERE deal_id = $1 AND idem_key = $2', [dealId, idemKey]);
    if (replay.rows.length) return { applied: false };

    const source: Account = effect.op === 'LOCK' ? 'buyer' : 'escrow';
    const payments: [Account, number][] = [];
    if (effect.op === 'SPLIT') {
      payments.push(['buyer', amount(effect.toBuyer)], ['seller', amount(effect.toSeller)]);
    } else {
      const target = { LOCK: 'escrow', RELEASE: 'seller', REFUND: 'buyer' } as const;
      payments.push([target[effect.op], amount(effect.amount)]);
    }
    const required = payments.reduce((sum, [, value]) => sum + value, 0);
    const available = await balances(tx, dealId);
    if (required > available[source]) throw new DomainError('InsufficientFunds');
    for (const [index, [target, value]] of payments.entries()) {
      const key = index === 0 ? idemKey : idemKey + ':seller';
      await tx.query(
        `INSERT INTO ledger (deal_id, kind, from_acct, to_acct, amount, idem_key, at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [dealId, effect.op, source, target, value, key, locked.rows[0].at]);
    }
    return { applied: true };
  });
}
