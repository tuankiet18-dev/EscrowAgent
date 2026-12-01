import { z } from 'zod';
import { createAccount, startAccountSession, withAccountCookie } from '../../../../lib/auth';
import { openDb } from '../../../../lib/db';
import { errorResponse, readBody } from '../../../../lib/http';

const body = z.strictObject({
  email: z.string().trim().toLowerCase().email().max(120),
  name: z.string().trim().min(1).max(60),
  password: z.string().min(8).max(100),
});

export async function POST(request: Request) {
  try {
    const input = await readBody(request, body);
    const db = openDb();
    const account = await createAccount(db, { ...input, role: 'user' });
    const token = await startAccountSession(db, account.id);
    return withAccountCookie(Response.json({ account }, { status: 201 }), token);
  } catch (error) { return errorResponse(error); }
}
