import { Bodies } from '../../../../lib/api-types';
import { openDb } from '../../../../lib/db';
import { applyCarrierEvent } from '../../../../lib/domain/carrier';
import { errorResponse, readBody } from '../../../../lib/http';
import { ownedSession } from '../../../../lib/session';

const carrierWebhookBody = Bodies.carrierWebhook.refine(
  ({ at }) => at === undefined || Number.isSafeInteger(at),
  { path: ['at'] },
);

export async function POST(request: Request) {
  try {
    const body = await readBody(request, carrierWebhookBody);
    return Response.json(await applyCarrierEvent(openDb(), ownedSession(request), body.waybill, body.status, body.at));
  } catch (error) { return errorResponse(error); }
}
