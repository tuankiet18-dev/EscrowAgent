import { z } from 'zod';
import { accountFromRequest } from '../../../../lib/auth';
import { openDb } from '../../../../lib/db';
import { privateJson, requireStaff } from '../../../../lib/deal-access';
import { errorResponse, readBody } from '../../../../lib/http';

const body = z.strictObject({ manual: z.boolean() });

/** Chế độ bấm tay cho vận chuyển mô phỏng: bật thì máy chủ không tự gửi mốc nữa, để người vận hành dựng sự cố. Chỉ nhân viên, tài khoản vận chuyển hoặc mã vận hành. */
export async function POST(request: Request) {
  try {
    const { manual } = await readBody(request, body);
    const db = openDb();
    const account = await accountFromRequest(db, request);
    if (account?.role !== 'carrier') await requireStaff(request);
    await db.query(
      `INSERT INTO app_flags(key,value) VALUES ('carrier_manual',$1)
       ON CONFLICT (key) DO UPDATE SET value=excluded.value, updated_at=now()`, [manual ? '1' : '0']);
    return privateJson({ manualMode: manual });
  } catch (error) { return errorResponse(error); }
}
