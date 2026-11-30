import { arbiterView } from '../../../../lib/ai/arbiter-view';
import { openDb } from '../../../../lib/db';
import { errorResponse } from '../../../../lib/http';
import { withDeal } from '../../../../lib/service';
import { ownedSession } from '../../../../lib/session';

export const maxDuration = 60;

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const db = openDb();
    const sid = ownedSession(request);
    const view = new URL(request.url).searchParams.get('role') === 'arbiter'
      ? await arbiterView(db, request, sid, id)
      : await withDeal(db, sid, id, deal => deal.view());
    return Response.json(view, {headers:{'Cache-Control':'private, no-store'}});
  } catch (error) { return errorResponse(error); }
}
