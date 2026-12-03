import { readChatImage } from '../../../lib/ai/read-chat-image';
import { requireLiveAi, reserveAiCalls } from '../../../lib/ai/quota';
import { claimantId } from '../../../lib/auth';
import { openDb } from '../../../lib/db';
import { loginRequired, notSignedIn } from '../../../lib/deal-access';
import { errorResponse } from '../../../lib/http';
import { readChatImageUpload } from '../../../lib/preset-actions/multipart';
import { attachSession, sessionCookieId, startSession } from '../../../lib/session';

export const maxDuration = 60;

// Ảnh chụp đoạn chat chỉ được chép thành văn bản để người dùng xem lại trong ô chat. Không lưu ảnh, không tạo giao dịch.
export async function POST(request: Request) {
  let activeSession: string | undefined;
  try {
    requireLiveAi();
    const db = openDb();
    if (loginRequired() && !(await claimantId(db, request))) throw notSignedIn();
    const { bytes, mime } = await readChatImageUpload(request);
    const { sessionId } = await startSession(db, sessionCookieId(request));
    activeSession = sessionId;
    await reserveAiCalls(db, request, sessionId, 1);
    const chat = await readChatImage(bytes, mime, () => reserveAiCalls(db, request, sessionId, 1));
    return attachSession(Response.json({ chat }), sessionId);
  } catch (error) {
    const response = errorResponse(error);
    return activeSession ? attachSession(response, activeSession) : response;
  }
}
