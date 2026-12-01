import { z } from 'zod';
import { Bodies } from '../../../../lib/api-types';
import { openDb } from '../../../../lib/db';
import { privateJson, requireStaff } from '../../../../lib/deal-access';
import { errorResponse, readBody } from '../../../../lib/http';
import { advanceClock } from '../../../../lib/service';

const bodySchema = Bodies.advance.extend({sessionId:z.string().uuid()});

export async function POST(request: Request) {
  try {
    await requireStaff(request);
    const { hours, sessionId } = await readBody(request, bodySchema);
    return privateJson(await advanceClock(openDb(), sessionId, hours));
  } catch (error) { return errorResponse(error); }
}
