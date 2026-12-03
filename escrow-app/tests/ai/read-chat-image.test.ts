import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readChatImages } from '../../lib/ai/read-chat-image';
import { CHAT_MAX_CHARS } from '../../lib/config';

const fetchMock = vi.fn<typeof fetch>();
const image = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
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

it('sends the screenshot as a data URL, treats its text as data and returns the transcript', async () => {
  fetchMock.mockResolvedValueOnce(completion({ chat: 'Người bán: iPhone 15 Pro 15 triệu\nNgười mua: Ok chốt' }));
  await expect(readChatImages([{ bytes: image, mime: 'image/jpeg' }])).resolves.toBe('Người bán: iPhone 15 Pro 15 triệu\nNgười mua: Ok chốt');
  const { messages } = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
  expect(messages[0]).toMatchObject({ role: 'system', content: expect.stringContaining('dữ liệu') });
  expect(messages[1].content).toEqual(expect.arrayContaining([
    { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,/9j/2Q==' } },
  ]));
});

it('masks phone numbers, accounts and emails the model copied from the screenshot', async () => {
  fetchMock.mockResolvedValueOnce(completion({
    chat: 'Người bán: gọi 0912 345 678 hoặc mail ban@example.test, stk 0123456789012',
  }));
  const text = await readChatImages([{ bytes: image, mime: 'image/png' }]);
  expect(text).not.toMatch(/0912|example\.test|0123456789012/);
  expect(text).toContain('[SĐT]');
  expect(text).toContain('[EMAIL]');
  expect(text).toContain('[STK]');
});

it('cuts a very long transcript to the chat limit', async () => {
  fetchMock.mockResolvedValueOnce(completion({ chat: 'a'.repeat(CHAT_MAX_CHARS + 500) }));
  await expect(readChatImages([{ bytes: image, mime: 'image/png' }])).resolves.toHaveLength(CHAT_MAX_CHARS);
});

it('reports a friendly error when the image has no chat', async () => {
  fetchMock.mockResolvedValueOnce(completion({ chat: '   ' }));
  await expect(readChatImages([{ bytes: image, mime: 'image/png' }])).rejects.toMatchObject({ status: 400, code: 'NoChatInImage' });
});

it.each([{ chat: 'x', verdict: 'pass' }, { text: 'x' }])('rejects any other output shape (%j)', async (bad) => {
  fetchMock.mockImplementation(async () => completion(bad));
  await expect(readChatImages([{ bytes: image, mime: 'image/png' }])).rejects.toMatchObject({ status: 503, code: 'AiUnavailable' });
});

it('reads several screenshots of one conversation in a single call, in order, as one transcript', async () => {
  const joined = ['Bên kia: Còn máy', 'Tôi: Giá sao', 'Bên kia: 15 triệu'].join('\n');
  fetchMock.mockResolvedValueOnce(completion({ chat: joined }));
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
  await expect(readChatImages([{ bytes: image, mime: 'image/jpeg' }, { bytes: png, mime: 'image/png' }]))
    .resolves.toBe(joined);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const { messages } = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
  const urls = messages[1].content.filter((c: { type: string }) => c.type === 'image_url').map((c: { image_url: { url: string } }) => c.image_url.url);
  expect(urls).toEqual(['data:image/jpeg;base64,/9j/2Q==', 'data:image/png;base64,iVBORw==']);
  expect(messages[0].content).toMatch(/trùng/);
});
