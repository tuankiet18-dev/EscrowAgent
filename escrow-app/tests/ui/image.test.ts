import { afterEach, describe, expect, it, vi } from 'vitest';
import { IMAGE_MAX_BYTES, REQUEST_MAX_BYTES } from '../../lib/config';
import { ApiException, MOCK_UPLOAD_MESSAGE, buildForm, createMockApi, createRealApi } from '../../lib/client/api';
import { checkSizes, checkType, fitWithin, fmtBytes } from '../../lib/client/image';
import { MockBackend } from '../../lib/client/mock/backend';

const file = (name: string, size: number, type = 'image/jpeg') => new File([new Uint8Array(size)], name, { type });
afterEach(() => vi.unstubAllGlobals());

describe('xử lý ảnh trước khi tải lên', () => {
  it('thu nhỏ giữ tỉ lệ, không phóng to', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(1600, 900)).toEqual({ width: 1600, height: 900 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it('chỉ nhận PNG hoặc JPEG', () => {
    expect(checkType(file('a.png', 1, 'image/png'))).toBeNull();
    expect(checkType(file('a.jpg', 1, 'image/jpeg'))).toBeNull();
    expect(checkType(file('a.gif', 1, 'image/gif'))).toContain('PNG hoặc JPEG');
    expect(checkType(file('a.pdf', 1, 'application/pdf'))).toContain('PNG hoặc JPEG');
  });

  it('mỗi ảnh tối đa 3 MB và cả yêu cầu tối đa 4 MB (giới hạn đo ở Vercel)', () => {
    expect(IMAGE_MAX_BYTES).toBe(3 * 1024 * 1024);
    expect(REQUEST_MAX_BYTES).toBeLessThan(4.5 * 1024 * 1024);
    expect(checkSizes([file('a', 500_000), file('b', 500_000)])).toBeNull();
    expect(checkSizes([file('lon.jpg', IMAGE_MAX_BYTES + 1)])).toContain('lon.jpg');
    // năm ảnh 900 KB: từng ảnh nhỏ nhưng tổng 4,5 MB vượt giới hạn một lần gửi
    const five = Array.from({ length: 5 }, (_, i) => file('i' + i, 900 * 1024));
    expect(checkSizes(five)).toContain('vượt giới hạn');
    expect(fmtBytes(512 * 1024)).toBe('512 KB');
    expect(fmtBytes(2.5 * 1024 * 1024)).toBe('2,5 MB');
  });
});

describe('tải ảnh qua API', () => {
  it('buildForm gửi role và mọi tệp, trường images lặp lại', () => {
    const form = buildForm('buyer', { images: [file('1.jpg', 10), file('2.jpg', 10)], unboxImage: file('u.jpg', 10), skipped: undefined });
    expect(form.get('role')).toBe('buyer');
    expect(form.getAll('images').map(f => (f as File).name)).toEqual(['1.jpg', '2.jpg']);
    expect((form.get('unboxImage') as File).name).toBe('u.jpg');
    expect(form.has('skipped')).toBe(false);
  });

  it('chế độ mô phỏng báo AI chưa nối và gợi ý ảnh mẫu, không đổi trạng thái', async () => {
    const api = createMockApi(new MockBackend(false));
    const view = await api.createDeal({ chat: '', preset: 'p1' });
    await expect(api.shipUpload(view.dealId, { image: file('a.jpg', 10) })).rejects.toThrow(MOCK_UPLOAD_MESSAGE);
    await expect(api.evidenceUpload(view.dealId, { images: [file('a.jpg', 10)] })).rejects.toBeInstanceOf(ApiException);
    expect((await api.getDeal(view.dealId)).state).toBe('DRAFT');
  });

  it('chế độ thật: gửi multipart đúng đường dẫn, không tự đặt Content-Type', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ error: 'AiUnavailable', message: 'AI đang bận.' }), { status: 503, headers: { 'content-type': 'application/json' } });
    });
    const api = createRealApi();
    await expect(api.shipUpload('d1', { image: file('p.jpg', 10), idImage: file('i.jpg', 10) })).rejects.toThrow('AI đang bận.');
    await expect(api.evidenceUpload('d1', { images: [file('a.jpg', 10)] })).rejects.toThrow();
    await expect(api.returnReceiveUpload('d1', { image: file('r.jpg', 10) })).rejects.toThrow();
    expect(calls.map(c => c.url)).toEqual(['/api/deals/d1/ship', '/api/deals/d1/evidence', '/api/deals/d1/return-receive']);
    for (const c of calls) {
      expect(c.init.method).toBe('POST');
      expect(c.init.body).toBeInstanceOf(FormData);
      expect(c.init.headers).toBeUndefined();
    }
    expect((calls[0].init.body as FormData).has('role')).toBe(false); // vai do máy chủ suy từ mã trong link
  });

  it('chế độ thật: phản hồi sai hình dạng DealView báo lỗi hợp đồng rõ ràng', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ dealId: 'x' }), { status: 200, headers: { 'content-type': 'application/json' } }));
    const err = await createRealApi().getDeal('x').catch(e => e);
    expect(err).toBeInstanceOf(ApiException);
    expect(err.code).toBe('ContractMismatch');
  });
});
