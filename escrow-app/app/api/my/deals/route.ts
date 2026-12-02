import { requireAccount } from '../../../../lib/auth';
import { openDb } from '../../../../lib/db';
import { privateJson } from '../../../../lib/deal-access';
import { errorResponse } from '../../../../lib/http';

/** Giao dịch gắn với tài khoản đang đăng nhập: mở được ở mọi thiết bị mà không cần giữ link. */
export async function GET(request: Request) {
  try {
    const db = openDb();
    const account = await requireAccount(db, request);
    const { rows } = await db.query<{ id: string; role: 'buyer' | 'seller'; state: string; price: string | null; product: string; created_at: string; held: string }>(
      // `held`: tiền đang giữ hộ của từng giao dịch, tính một lần ở đây để trang danh sách không phải mở từng giao dịch.
      `SELECT d.id, a.role, d.state, d.price, d.extract->>'san_pham' AS product, d.created_at,
              COALESCE((SELECT sum(CASE WHEN l.to_acct='escrow' THEN l.amount ELSE 0 END)
                               - sum(CASE WHEN l.from_acct='escrow' THEN l.amount ELSE 0 END)
                          FROM ledger l WHERE l.deal_id=d.id), 0) AS held
         -- Một tài khoản có thể giữ cả hai vai trong cùng giao dịch: mỗi giao dịch một dòng, vai người mua trước (giống readAccess).
         FROM (SELECT DISTINCT ON (deal_id) deal_id, role FROM deal_access WHERE account_id=$1 ORDER BY deal_id, role) a
         JOIN deals d ON d.id=a.deal_id
        ORDER BY d.created_at DESC, d.id`, [account.id]);
    return privateJson({ deals: rows.map(r => ({
      dealId: r.id, role: r.role, state: r.state, product: r.product, price: r.price === null ? null : Number(r.price), held: Number(r.held),
    })) });
  } catch (error) { return errorResponse(error); }
}
