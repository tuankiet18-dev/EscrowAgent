import { Bodies } from '../../../../lib/api-types';
import { openDb } from '../../../../lib/db';
import { applyCarrierEvent } from '../../../../lib/domain/carrier';
import { errorResponse, notFound, readBody } from '../../../../lib/http';
import { privateJson, requireStaff, withoutPhotoCode } from '../../../../lib/deal-access';

const carrierWebhookBody = Bodies.carrierWebhook.refine(
  ({ at }) => at === undefined || Number.isSafeInteger(at),
  { path: ['at'] },
);

export async function POST(request: Request) {
  try {
    const body = await readBody(request, carrierWebhookBody);
    const staff = request.headers.has('x-staff-key');
    if (staff) requireStaff(request);
    const db = openDb();
    const { rows: [target] } = await db.query<{session_id:string}>(
      'SELECT d.session_id FROM shipments s JOIN deals d ON d.id=s.deal_id WHERE s.waybill=$1', [body.waybill]);
    if (!target) throw notFound();
    const view = await applyCarrierEvent(db, target.session_id, body.waybill, body.status, body.at);
    return privateJson(staff ? withoutPhotoCode(view) : { waybill:body.waybill, status:body.status });
  } catch (error) { return errorResponse(error); }
}
