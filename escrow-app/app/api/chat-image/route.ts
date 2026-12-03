import { readChatImages } from '../../../lib/ai/read-chat-image';
import { requireLiveAi, reserveAiCalls } from '../../../lib/ai/quota';
import { claimantId } from '../../../lib/auth';
import { openDb } from '../../../lib/db';
import { loginRequired, notSignedIn } from '../../../lib/deal-access';
import { errorResponse } from '../../../lib/http';
import { readChatImageUpload } from '../../../lib/preset-actions/multipart';
import { attachSession, sessionCookieId, startSession } from '../../../lib/session';

export const maxDuration = 60;

// Một đến ba ảnh chụp đoạn chat, đọc chung trong một lần gọi AI để giữ ngữ cảnh, chỉ được chép thành văn bản để người dùng xem lại trong ô chat. Không lưu ảnh, không tạo giao dịch.
export async function POST(request: Request) {
  let activeSession: string | undefined;
  try {
    requireLiveAi();
    const db = openDb();
    if (loginRequired() && !(await claimantId(db, request))) throw notSignedIn();
    const shots = await readChatImageUpload(request);
    const { sessionId } = await startSession(db, sessionCookieId(request));
    activeSession = sessionId;
    // Mỗi ảnh tính một lượt AI như trước, dù cả bộ ảnh được đọc trong một lần gọi.
    await reserveAiCalls(db, request, sessionId, shots.length);
    const chat = await readChatImages(shots, () => reserveAiCalls(db, request, sessionId, shots.length));
    return attachSession(Response.json({ chat }), sessionId);
  } catch (error) {
    const response = errorResponse(error);
    return activeSession ? attachSession(response, activeSession) : response;
  }
}
