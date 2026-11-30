import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { summarizeDispute } from '../../lib/ai/summary';

const fetchMock = vi.fn<typeof fetch>();
const at = 1_801_123_456_000;
const dossier = {
  terms: [{ key: 'pin_toi_thieu_pct', value: '90%', tier: 1 }],
  failedKeys: ['pin_toi_thieu_pct'],
  events: [{ type: 'CARRIER', at, source: 'simulated', note: 'Liên hệ test@example.test, SĐT 0912 345 678' }],
};
const completion = (value: object) => Response.json({ choices: [{ message: { content: JSON.stringify(value) } }] });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('OPENAI_API_KEY', 'test-provider-authorization');
  vi.stubEnv('LLM_DISABLED', undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('masks untrusted notes and keeps the dispute facts and timestamps intact', async () => {
  const summary = { tom_tat: 'Vận chuyển mô phỏng đã giao hàng. Tiêu chí pin_toi_thieu_pct lệch.' };
  fetchMock.mockResolvedValueOnce(completion(summary));
  await expect(summarizeDispute(dossier)).resolves.toEqual(summary);
  const { messages } = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
  expect(messages[0].content).toContain('120 từ');
  expect(messages[0].content).toContain('trung lập');
  expect(JSON.parse(messages[1].content)).toEqual({
    ...dossier,
    events: [{ ...dossier.events[0], note: 'Liên hệ [EMAIL], SĐT [SĐT]' }],
  });
});

it.each([
  { tom_tat: 'đoạn '.repeat(121) },
  { tom_tat: 'Đã nhận hồ sơ.', outcome: 'refund' },
])('rejects summary text over 120 words and extra decision fields (%j)', async (invalid) => {
  fetchMock.mockImplementation(async () => completion(invalid));
  await expect(summarizeDispute(dossier)).rejects.toMatchObject({ status: 503, code: 'AiUnavailable' });
});
