import { z } from 'zod';
import { Bodies } from '../../../lib/api-types';
import { openDb } from '../../../lib/db';
import { privateJson, requireStaff } from '../../../lib/deal-access';
import { errorResponse, invalid, readBody } from '../../../lib/http';
import { sessionCookieId, sessionResponse, startSession } from '../../../lib/session';

const bodySchema = Bodies.session.extend({ sessionId:z.string().uuid().optional() });

export async function POST(request: Request) {
  try {
    const body = await readBody(request, bodySchema);
    if (body.reset) {
      await requireStaff(request);
      if (!body.sessionId) throw invalid();
      const {sessionId, clockNow} = await startSession(openDb(), body.sessionId, true);
      return privateJson({sessionId, clockNow});
    }
    if (body.sessionId) throw invalid();
    const { sessionId, clockNow } = await startSession(openDb(), sessionCookieId(request));
    return sessionResponse({ sessionId, clockNow }, sessionId);
  } catch (error) { return errorResponse(error); }
}
