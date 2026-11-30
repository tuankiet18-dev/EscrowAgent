import { Bodies } from '../../../lib/api-types';
import { openDb } from '../../../lib/db';
import { errorResponse, readBody } from '../../../lib/http';
import { sessionCookieId, sessionResponse, startSession } from '../../../lib/session';

export async function POST(request: Request) {
  try {
    const { reset } = await readBody(request, Bodies.session);
    const session = await startSession(openDb(), sessionCookieId(request), reset);
    return sessionResponse(session, session.sessionId);
  } catch (error) { return errorResponse(error); }
}
