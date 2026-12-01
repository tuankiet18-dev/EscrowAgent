import { accountFromRequest } from '../../../../lib/auth';
import { openDb } from '../../../../lib/db';
import { errorResponse } from '../../../../lib/http';
import { privateJson } from '../../../../lib/deal-access';

export async function GET(request: Request) {
  try {
    return privateJson({ account: await accountFromRequest(openDb(), request) });
  } catch (error) { return errorResponse(error); }
}
