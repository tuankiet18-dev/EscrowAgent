import { z } from 'zod';
import { checkLogin, startAccountSession, withAccountCookie } from '../../../../lib/auth';
import { openDb } from '../../../../lib/db';
import { errorResponse, readBody } from '../../../../lib/http';

const body = z.strictObject({ email: z.string().trim().max(120), password: z.string().max(100) });

export async function POST(request: Request) {
  try {
    const { email, password } = await readBody(request, body);
    const db = openDb();
    const account = await checkLogin(db, email, password);
    const token = await startAccountSession(db, account.id);
    return withAccountCookie(Response.json({ account }), token);
  } catch (error) { return errorResponse(error); }
}
