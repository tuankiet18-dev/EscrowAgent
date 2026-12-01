import { openDb } from '../../../../../../lib/db';
import { readAccess, privateJson, rotateInvite } from '../../../../../../lib/deal-access';
import { errorResponse } from '../../../../../../lib/http';
import { withDeal } from '../../../../../../lib/service';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const db = openDb();
    const access = await readAccess(db, request, id);
    return privateJson(await withDeal(db, access, id, async deal => {
      return rotateInvite(deal.tx, id, access.role);
    }));
  } catch (error) { return errorResponse(error); }
}
