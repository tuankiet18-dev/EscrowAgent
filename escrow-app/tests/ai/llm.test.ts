import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { callJson, LlmUnavailable } from '../../lib/ai/llm';
import { HttpError } from '../../lib/http';

const credentialMarker = 'test-provider-authorization';
const fetchMock = vi.fn<typeof fetch>();
const options = {
  model: 'primary-test',
  fallbackModel: 'fallback-test',
  system: 'Chỉ trả JSON.',
  user: 'Nhập tên.',
  schema: z.strictObject({ ten: z.string().trim() }),
};
const completion = (content: string) => Response.json({ choices: [{ message: { content } }] });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('OPENAI_API_KEY', credentialMarker);
  vi.stubEnv('LLM_DISABLED', undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it('requests JSON without temperature and returns schema-parsed content', async () => {
  fetchMock.mockResolvedValueOnce(completion('{"ten":" Samsung "}'));
  await expect(callJson(options)).resolves.toEqual({ ten: 'Samsung' });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, request] = fetchMock.mock.calls[0];
  expect(url).toBe('https://api.openai.com/v1/chat/completions');
  expect(request).toMatchObject({ method: 'POST', headers: { Authorization: 'Bearer ' + credentialMarker } });
  expect(JSON.parse(String(request?.body))).toEqual({
    model: options.model,
    messages: [{ role: 'system', content: options.system }, { role: 'user', content: options.user }],
    response_format: { type: 'json_object' },
  });
});

it.each(['JSON lỗi', '{"ten":42}'])('retries invalid content with the fallback model (%s)', async (invalid) => {
  fetchMock.mockResolvedValueOnce(completion(invalid)).mockResolvedValueOnce(completion('{"ten":"Samsung"}'));
  await expect(callJson(options)).resolves.toEqual({ ten: 'Samsung' });
  expect(fetchMock.mock.calls.map(([, request]) => JSON.parse(String(request?.body)).model))
    .toEqual(['primary-test', 'fallback-test']);
});

it('uses a fresh timeout for the fallback attempt', async () => {
  fetchMock.mockImplementationOnce((_url, init) => new Promise((_resolve, reject) => {
    const signal = init!.signal!;
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  })).mockResolvedValueOnce(completion('{"ten":"Samsung"}'));
  await expect(callJson({ ...options, timeoutMs: 5 })).resolves.toEqual({ ten: 'Samsung' });
  const [first, second] = fetchMock.mock.calls.map(([, request]) => request?.signal);
  expect(first?.aborted).toBe(true);
  expect(second).toBeInstanceOf(AbortSignal);
  expect(second).not.toBe(first);
});

it('returns a sanitized 503 when both HTTP attempts fail', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  fetchMock.mockImplementation(async () => new Response(credentialMarker, { status: 429 }));
  const failure = await callJson(options).catch((caught: unknown) => caught);
  expect(failure).toBeInstanceOf(LlmUnavailable);
  expect(failure).toBeInstanceOf(HttpError);
  expect(failure).toMatchObject({
    status: 503, code: 'AiUnavailable',
    message: 'AI đang bận. Bạn có thể thử lại sau ít phút, hoặc chọn kịch bản mẫu để xem toàn bộ luồng.',
  });
  expect(String(failure)).not.toContain(credentialMarker);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  for (const logger of [log, warn, error]) expect(logger).not.toHaveBeenCalled();
});

it('skips the provider when the key is missing or Live AI is disabled', async () => {
  vi.stubEnv('OPENAI_API_KEY', ' ');
  await expect(callJson(options)).rejects.toMatchObject({ status: 503, code: 'AiUnavailable' });
  vi.stubEnv('OPENAI_API_KEY', credentialMarker);
  vi.stubEnv('LLM_DISABLED', '1');
  await expect(callJson(options)).rejects.toMatchObject({ status: 503, code: 'AiUnavailable' });
  expect(fetchMock).not.toHaveBeenCalled();
});
