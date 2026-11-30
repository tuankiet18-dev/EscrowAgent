import { Bodies } from '../../../../lib/api-types';
import { openDb } from '../../../../lib/db';
import { errorResponse, readBody } from '../../../../lib/http';
import { advanceClock } from '../../../../lib/service';
import { ownedSession } from '../../../../lib/session';

export async function POST(request: Request) {
  try {
    const { hours } = await readBody(request, Bodies.advance);
    return Response.json(await advanceClock(openDb(), ownedSession(request), hours));
  } catch (error) { return errorResponse(error); }
}
