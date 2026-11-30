import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readEvidence } from '../../lib/ai/read-evidence';

const fetchMock = vi.fn<typeof fetch>();
const image = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
const read = {
  model: null, dung_luong_gb: null, pin_pct: 89, imei_4_cuoi: ['8842', '0024'],
  serial_cuoi: null, chu_ky_sac: null, ma_xac_thuc: '0074', mo_ta: null, do_tin_cay: 0.85,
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

it('sends the image as a data URL and returns the observed values, including leading zeroes', async () => {
  fetchMock.mockResolvedValueOnce(completion(read));
  await expect(readEvidence(image, 'image/jpeg')).resolves.toEqual(read);
  const { messages } = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
  expect(messages[0]).toMatchObject({ role: 'system', content: expect.stringContaining('dữ liệu') });
  expect(messages[1]).toMatchObject({
    role: 'user',
    content: expect.arrayContaining([{ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,/9j/2Q==' } }]),
  });
});

it('accepts unreadable fields without filling them in', async () => {
  const uncertain = { ...read, pin_pct: null, imei_4_cuoi: [], ma_xac_thuc: null, do_tin_cay: 0.3 };
  fetchMock.mockResolvedValueOnce(completion(uncertain));
  await expect(readEvidence(image, 'image/jpeg')).resolves.toEqual(uncertain);
});

it.each([
  { verdict: 'pass' }, { imei_4_cuoi: ['88424'] }, { ma_xac_thuc: '74' },
  { pin_pct: 109 }, { do_tin_cay: 1.2 },
])('rejects verdicts or invalid observed values (%j)', async (invalid) => {
  fetchMock.mockImplementation(async () => completion({ ...read, ...invalid }));
  await expect(readEvidence(image, 'image/jpeg')).rejects.toMatchObject({ status: 503, code: 'AiUnavailable' });
});
