import type { LedgerTransaction } from './domain/ledger';

/** Chỉ số đếm từ giao dịch đã kết thúc. Không có tên, email hay mã giao dịch khác. */
export interface Reputation { completed: number; refunded: number; split: number; joined: string }

/**
 * Uy tín của một tài khoản: số giao dịch đã kết thúc, tính bằng code, AI không tham gia.
 * Chỉ tính giao dịch thật (không phải hồ sơ mẫu) giữa hai tài khoản khác nhau; hủy hoặc chưa xong không tính.
 */
export async function reputationOf(tx: LedgerTransaction, accountId: string): Promise<Reputation> {
  const { rows } = await tx.query<{ completed: string; refunded: string; split: string; joined: string }>(
    `SELECT count(*) FILTER (WHERE d.state='RELEASED') AS completed,
            count(*) FILTER (WHERE d.state='REFUNDED') AS refunded,
            count(*) FILTER (WHERE d.state='PARTIAL_RELEASE') AS split,
            to_char((SELECT created_at FROM accounts WHERE id=$1), 'YYYY-MM') AS joined
       FROM deal_access me
       JOIN deal_access other ON other.deal_id=me.deal_id AND other.role<>me.role
       JOIN deals d ON d.id=me.deal_id
      WHERE me.account_id=$1 AND other.account_id IS NOT NULL AND other.account_id<>$1
        AND d.preset IS NULL AND d.state IN ('RELEASED','REFUNDED','PARTIAL_RELEASE')`, [accountId]);
  const r = rows[0];
  return { completed: Number(r.completed), refunded: Number(r.refunded), split: Number(r.split), joined: r.joined };
}
