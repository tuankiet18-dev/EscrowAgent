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
      FROM deal_access a JOIN deals d ON d.id = a.deal_id
      JOIN LATERAL (SELECT id FROM events WHERE deal_id=d.id ORDER BY id DESC LIMIT 1) latest ON true
      WHERE a.account_id=$1 ORDER BY latest.id DESC LIMIT 10`, [account.id]);
    return privateJson({ notifications: rows });
  } catch (error) { return errorResponse(error); }
}
