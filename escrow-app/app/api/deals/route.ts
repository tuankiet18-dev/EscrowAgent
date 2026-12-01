import { z } from 'zod';
import { extractTerms } from '../../../lib/ai/extract';
import { maskPii } from '../../../lib/ai/mask';
import { requireLiveAi, reserveAiCalls } from '../../../lib/ai/quota';
import { Bodies } from '../../../lib/api-types';
import { CHAT_MAX_CHARS } from '../../../lib/config';
import { claimantId } from '../../../lib/auth';
import { openDb } from '../../../lib/db';
import { loginRequired, notSignedIn } from '../../../lib/deal-access';
import { HttpError, errorResponse, invalid, readBody } from '../../../lib/http';
import { createPartyDeal } from '../../../lib/service';
import { attachSession, sessionCookieId, sessionResponse, startSession } from '../../../lib/session';

const createBody = Bodies.createDeal.extend({role:z.enum(['buyer','seller']).default('buyer')});

export const maxDuration = 60;

export async function POST(request: Request) {
  let activeSession: string | undefined;
  try {
    const { chat, chatDate, preset, role } = await readBody(request, createBody);
    if (chat.length > CHAT_MAX_CHARS) {
      throw new HttpError(400, 'ChatTooLong', `Đoạn chat dài quá ${CHAT_MAX_CHARS.toLocaleString('vi-VN')} ký tự. Hãy giữ lại phần trao đổi về hàng và giá.`);
    }
    // Kịch bản mẫu p1 hoặc p2 kèm đoạn chat: đọc điều khoản từ đoạn chat thật, còn ảnh và mã đối chiếu vẫn là của kịch bản mẫu. p3 có đoạn chat riêng nên bỏ qua chat gửi lên.
    const readChat = !preset || (preset !== 'p3' && chat.trim() !== '');
    if (readChat) {
      if (!chat.trim()) throw new HttpError(400, 'EmptyChat', 'Hãy dán đoạn chat mua bán, hoặc chọn một kịch bản mẫu.');
      if (chatDate && (!/^\d{4}-\d{2}-\d{2}$/.test(chatDate) || !Number.isFinite(Date.parse(chatDate)) ||
          new Date(chatDate).toISOString().slice(0, 10) !== chatDate)) throw invalid();
      requireLiveAi();
    }
    const db = openDb();
    const owner = await claimantId(db, request);
    if (loginRequired() && !owner) throw notSignedIn();
    const { sessionId, clockNow, started } = await startSession(db, sessionCookieId(request));
    activeSession = sessionId;
    if (!readChat) return sessionResponse(await createPartyDeal(db, sessionId, {preset: preset!}, role, started, owner), sessionId, 201);
    const date = chatDate || new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(clockNow);
    await reserveAiCalls(db, request, sessionId, 2);
    const maskedChat = maskPii(chat);
    const extract = await extractTerms(chat, date, () => reserveAiCalls(db, request, sessionId, 1));
    return sessionResponse(await createPartyDeal(db, sessionId, preset ? {preset, extract, maskedChat} : {extract, maskedChat}, role, started, owner), sessionId, 201);
  } catch (error) {
    const response = errorResponse(error);
    return activeSession ? attachSession(response, activeSession) : response;
  }
}
