import type { ZodType } from 'zod';
import { HttpError } from '../http';

type UserContent = string | Array<
  { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }
>;

type JsonRequest<T> = {
  model: string;
  fallbackModel?: string;
  system: string;
  user: UserContent;
  schema: ZodType<T>;
  timeoutMs?: number;
  beforeFallback?: () => Promise<void>;
};

export class LlmUnavailable extends HttpError {
  constructor() {
    super(503, 'AiUnavailable',
      'AI đang bận. Bạn có thể thử lại sau ít phút, hoặc chọn kịch bản mẫu để xem toàn bộ luồng.');
    this.name = 'LlmUnavailable';
  }
}

export function llmModels() {
  return {
    model: process.env.LLM_MODEL?.trim() || 'gpt-5.4-mini',
    fallbackModel: process.env.LLM_FALLBACK_MODEL?.trim() || 'gpt-5.5',
  };
}

export async function callJson<T>(request: JsonRequest<T>): Promise<T> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key || process.env.LLM_DISABLED === '1') throw new LlmUnavailable();

  const models = [request.model, request.fallbackModel ?? llmModels().fallbackModel];
  for (const [attempt, model] of models.entries()) {
    if (attempt > 0) await request.beforeFallback?.();
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        redirect: 'error',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(request.timeoutMs ?? 25_000),
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: request.system },
            { role: 'user', content: request.user },
          ],
          response_format: { type: 'json_object' },
        }),
      });
      if (!response.ok) {
        await response.body?.cancel();
        continue;
      }
      const completion: { choices?: Array<{ message?: { content?: unknown } }> } = await response.json();
      const content = completion.choices?.[0]?.message?.content;
      if (typeof content !== 'string') continue;
      return request.schema.parse(JSON.parse(content));
    } catch {
      // Provider and validation errors can contain sensitive data. Only report the public error.
    }
  }
  throw new LlmUnavailable();
}
