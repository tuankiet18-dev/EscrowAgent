import { requireAccount } from '../../../../lib/auth';
import { openDb } from '../../../../lib/db';
import { errorResponse } from '../../../../lib/http';
import { privateJson } from '../../../../lib/deal-access';

export async function GET(request: Request) {
  try {
    const db = openDb();
    const account = await requireAccount(db, request);
    const { rows } = await db.query(`
      SELECT d.id AS "dealId", d.state, d.extract->>'san_pham' AS product
      -- Mỗi giao dịch một dòng, kể cả khi tài khoản giữ cả hai vai.
      FROM (SELECT DISTINCT deal_id FROM deal_access WHERE account_id=$1) a
      JOIN deals d ON d.id = a.deal_id
      JOIN LATERAL (SELECT id FROM events WHERE deal_id=d.id ORDER BY id DESC LIMIT 1) latest ON true
      ORDER BY latest.id DESC LIMIT 10`, [account.id]);
    return privateJson({ notifications: rows });
  } catch (error) { return errorResponse(error); }
}
