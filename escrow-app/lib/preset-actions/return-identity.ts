import type { LedgerTransaction } from '../domain/ledger';
import { sameItem } from '../domain/terms';
import type { ItemIds, ReadValue } from '../domain/types';

export async function returnIdentity(tx: LedgerTransaction, dealId: string, shipped: ItemIds | null) {
  const {rows} = await tx.query<{read_value: ReadValue}>(
    "SELECT read_value FROM evidence WHERE deal_id=$1 AND stage=3 AND kind='return' ORDER BY at DESC, id DESC LIMIT 1",
    [dealId]);
  return rows.length ? sameItem(shipped, rows[0].read_value) : undefined;
}
