import { requestQuota } from '../../../../lib/ai/quota';
import { arbiterView } from '../../../../lib/ai/arbiter-view';
import { openDb } from '../../../../lib/db';
import { readAccess, partyView, privateJson, requireStaff, sessionForDeal, withoutPhotoCode } from '../../../../lib/deal-access';
import { errorResponse } from '../../../../lib/http';
import { withDeal } from '../../../../lib/service';

export const maxDuration = 60;

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const staff = new URL(request.url).searchParams.get('role') === 'arbiter' || request.headers.has('x-staff-key');
    if (staff) await requireStaff(request);
    const db = openDb();
    if (staff) {
      const sessionId = await sessionForDeal(db, id);
      const visitor = requestQuota(db, request);
      const view = await arbiterView(db, sessionId, id, visitor.reserve);
      return visitor.respond(privateJson({ ...withoutPhotoCode(view), sessionId }));
    }
    const access = await readAccess(db, request, id);
    return privateJson(await withDeal(db, access, id, async deal => partyView(deal.tx, id, access.role, await deal.view())));
  } catch (error) { return errorResponse(error); }
}
