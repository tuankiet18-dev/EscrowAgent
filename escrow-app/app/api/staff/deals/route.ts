import { requireAccount } from '../../../../lib/auth';
import { openDb } from '../../../../lib/db';
import { privateJson } from '../../../../lib/deal-access';
import { HttpError, errorResponse } from '../../../../lib/http';

type Row = { id: string; state: string; price: string | null; product: string; created_at: string;
  waybill: string | null; leg: string | null; status: string | null };

/** Hàng đợi của bên vận hành: giao dịch chờ nhân viên quyết định (ARBITER) và vận đơn đang chạy.
 *  Nhân viên thấy cả hai; đơn vị vận chuyển (mô phỏng) chỉ thấy vận đơn, không thấy hồ sơ giao dịch. */
export async function GET(request: Request) {
  try {
    const db = openDb();
    const account = await requireAccount(db, request);
    if (account.role !== 'staff' && account.role !== 'carrier') throw new HttpError(403, 'Forbidden', 'Tài khoản này không dùng được khu vực vận hành.');
    const { rows } = await db.query<Row>(
      `SELECT d.id, d.state, d.price, d.extract->>'san_pham' AS product, d.created_at,
              s.waybill, s.leg, s.status
         FROM deals d LEFT JOIN shipments s ON s.deal_id=d.id AND s.status IN ('created','picked','delivering')
        WHERE d.state IN ('ARBITER','SHIPPED','IN_TRANSIT','RETURN_SHIPPED','RETURN_IN_TRANSIT')
        ORDER BY d.created_at DESC LIMIT 40`);
    const deals = rows
      .filter(r => account.role === 'staff' || r.waybill)
      .map(r => ({
        dealId: r.id, state: r.state, product: r.product, price: r.price === null ? null : Number(r.price),
        waybill: r.waybill, leg: r.leg, status: r.status,
      }));
    const { rows: [flag] } = await db.query<{ value: string }>("SELECT value FROM app_flags WHERE key='carrier_manual'");
    return privateJson({ role: account.role, manualMode: flag?.value === '1', deals });
  } catch (error) { return errorResponse(error); }
}
