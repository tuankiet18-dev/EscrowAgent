import { endAccountSession, withAccountCookie } from '../../../../lib/auth';
import { openDb } from '../../../../lib/db';
import { errorResponse } from '../../../../lib/http';

export async function POST(request: Request) {
  try {
    await endAccountSession(openDb(), request);
    return withAccountCookie(Response.json({ ok: true }), null);
  } catch (error) { return errorResponse(error); }
}
