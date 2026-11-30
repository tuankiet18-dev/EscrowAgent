import { openDb } from '../../../../lib/db';
import { errorResponse } from '../../../../lib/http';
import { withDeal } from '../../../../lib/service';
import { ownedSession } from '../../../../lib/session';

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const view = await withDeal(openDb(), ownedSession(request), id, deal => deal.view());
    return Response.json(view, {headers:{'Cache-Control':'private, no-store'}});
  } catch (error) { return errorResponse(error); }
}
