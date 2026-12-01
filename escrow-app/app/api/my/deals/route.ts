import { requireAccount } from '../../../../lib/auth';
import { openDb } from '../../../../lib/db';
import { privateJson } from '../../../../lib/deal-access';
import { errorResponse } from '../../../../lib/http';

/** Giao dịch gắn với tài khoản đang đăng nhập: mở được ở mọi thiết bị mà không cần giữ link. */
export async function GET(request: Request) {
  try {
    const db = openDb();
    const account = await requireAccount(db, request);
    const { rows } = await db.query<{ id: string; role: 'buyer' | 'seller'; state: string; price: string | null; product: string; created_at: string }>(
      `SELECT d.id, a.role, d.state, d.price, d.extract->>'san_pham' AS product, d.created_at
         FROM deal_access a JOIN deals d ON d.id=a.deal_id
        WHERE a.account_id=$1 ORDER BY d.created_at DESC LIMIT 50`, [account.id]);
    return privateJson({ deals: rows.map(r => ({
      dealId: r.id, role: r.role, state: r.state, product: r.product, price: r.price === null ? null : Number(r.price),
    })) });
  } catch (error) { return errorResponse(error); }
}
