import { Bodies } from '../../../lib/api-types';
import { CHAT_MAX_CHARS } from '../../../lib/config';
import { openDb } from '../../../lib/db';
import { HttpError, errorResponse, readBody } from '../../../lib/http';
import { createPresetDeal } from '../../../lib/service';
import { sessionCookieId, sessionResponse, startSession } from '../../../lib/session';

export async function POST(request: Request) {
  try {
    const { chat, preset } = await readBody(request, Bodies.createDeal);
    if (chat.length > CHAT_MAX_CHARS) {
      throw new HttpError(400, 'ChatTooLong', `Đoạn chat dài quá ${CHAT_MAX_CHARS.toLocaleString('vi-VN')} ký tự. Hãy giữ lại phần trao đổi về hàng và giá.`);
    }
    if (!preset) {
      if (!chat.trim()) throw new HttpError(400, 'EmptyChat', 'Hãy dán đoạn chat mua bán, hoặc chọn một kịch bản mẫu.');
      throw new HttpError(503, 'AiUnavailable', 'AI đang bận. Bạn có thể thử lại sau ít phút, hoặc chọn kịch bản mẫu để xem toàn bộ luồng.');
    }
    const db = openDb();
    const { sessionId } = await startSession(db, sessionCookieId(request));
    return sessionResponse(await createPresetDeal(db, sessionId, preset), sessionId, 201);
  } catch (error) { return errorResponse(error); }
}
