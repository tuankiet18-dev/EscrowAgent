// Cổng gọi API duy nhất của giao diện. `NEXT_PUBLIC_API_MODE=mock` dùng MockBackend trong trình duyệt;
// `real` gọi máy chủ thật. Mọi phản hồi đều qua zod: máy chủ trả sai hình dạng DealView thì báo ngay, không vẽ bừa.
import { z } from 'zod';
import { ApiErrorSchema, Bodies, DealResponseSchema, type DealResponse } from '../api-types';
import { ApiException, MockBackend } from './mock/backend';
import { getIdentity, saveIdentity, type Party } from './identity';

export { ApiException };
type Body<K extends keyof typeof Bodies> = z.infer<(typeof Bodies)[K]>;

// Tải ảnh thật: multipart/form-data, trường `role` cùng các tệp (spec mục 10).
//   POST /ship            role=seller, image (ảnh gói hàng), idImage? (ảnh mã định danh)
//   POST /evidence        role=buyer,  images (1–4 ảnh, lặp trường), unboxImage? (ảnh mở hộp)
//   POST /return-receive  role=seller, image (ảnh mã định danh của hàng nhận lại)
export interface ShipUpload { image: File; idImage?: File }
export interface EvidenceUpload { images: File[]; unboxImage?: File }
export interface ReturnUpload { image: File }
export const MOCK_UPLOAD_MESSAGE = 'AI chưa được nối ở chế độ mô phỏng, nên chưa đọc được ảnh tự tải. Hãy dùng ảnh mẫu để xem toàn bộ luồng.';

export function buildForm(role: string, parts: Record<string, File | File[] | undefined>): FormData {
  const form = new FormData();
  form.append('role', role);
  for (const [name, value] of Object.entries(parts)) {
    for (const file of Array.isArray(value) ? value : value ? [value] : []) form.append(name, file, file.name);
  }
  return form;
}

/** Kết quả tạo giao dịch theo vai: mã của người tạo và mã mời cho bên kia. */
export interface CreatedAs { view: DealResponse; token: string; inviteToken: string }

export interface Api {
  mode: 'mock' | 'real';
  /** Có danh tính theo link riêng từng bên không. Máy chủ chưa hỗ trợ thì giao diện về chế độ một người xem cả hai bên. */
  parties: boolean;
  /** Tạo giao dịch với một vai và lưu mã vào trình duyệt. Trả null khi máy chủ chưa hỗ trợ. */
  createDealAs(b: Body<'createDeal'>, role: Party): Promise<CreatedAs | null>;
  reset(): Promise<void>;
  advance(hours: number): Promise<void>;
  createDeal(b: Body<'createDeal'>): Promise<DealResponse>;
  getDeal(id: string): Promise<DealResponse>;
  editTerms(id: string, b: Body<'terms'>): Promise<DealResponse>;
  confirm(id: string, b: Body<'confirm'>): Promise<DealResponse>;
  decline(id: string, b: Body<'decline'>): Promise<DealResponse>;
  fund(id: string, b: Body<'fund'>): Promise<DealResponse>;
  cancel(id: string, b: Body<'cancel'>): Promise<DealResponse>;
  ship(id: string, b: Body<'ship'>): Promise<DealResponse>;
  receive(id: string, b: Body<'receive'>): Promise<DealResponse>;
  notReceived(id: string, b: Body<'notReceived'>): Promise<DealResponse>;
  evidence(id: string, b: Body<'evidence'>): Promise<DealResponse>;
  answer(id: string, b: Body<'answer'>): Promise<DealResponse>;
  inspect(id: string, b: Body<'inspect'>): Promise<DealResponse>;
  respond(id: string, b: Body<'respond'>): Promise<DealResponse>;
  discountAnswer(id: string, b: Body<'discountAnswer'>): Promise<DealResponse>;
  decide(id: string, b: Body<'decide'>): Promise<DealResponse>;
  returnShip(id: string, b: Body<'returnShip'>): Promise<DealResponse>;
  returnReceive(id: string, b: Body<'returnReceive'>): Promise<DealResponse>;
  carrierWebhook(b: Body<'carrierWebhook'>): Promise<DealResponse>;
  shipUpload(id: string, f: ShipUpload): Promise<DealResponse>;
  evidenceUpload(id: string, f: EvidenceUpload): Promise<DealResponse>;
  returnReceiveUpload(id: string, f: ReturnUpload): Promise<DealResponse>;
}

/** Chạy một hàm đồng bộ của mock như một lời gọi bất đồng bộ; lỗi vẫn là ApiException. */
const later = async <T>(fn: () => T): Promise<T> => fn();
/** Chạy với danh tính của người dùng trình duyệt này trong giao dịch `id` (nếu có link riêng). */
let simulating = false;
/** Bảng mô phỏng (/mo-phong) thay đơn vị vận chuyển và DealMate: chạy không mang danh tính của bên mua hay bên bán. */
export async function asSimulator<T>(fn: () => Promise<T>): Promise<T> {
  simulating = true;
  try { return await fn(); } finally { simulating = false; }
}
const as = <T>(mock: MockBackend, id: string, fn: () => T): Promise<T> =>
  later(() => mock.asViewer(simulating ? null : getIdentity(id)?.token ?? null, fn));

export function createMockApi(mock = new MockBackend()): Api & { backend: MockBackend } {
  return {
    mode: 'mock', backend: mock, parties: true,
    createDealAs: (b, role) => later(() => {
      const r = mock.createDealAs(b, role);
      saveIdentity(r.view.dealId, { token: r.token, role, invite: r.inviteToken });
      return r;
    }),
    reset: () => later(() => mock.reset()),
    advance: h => later(() => { mock.advance(h); }),
    createDeal: b => later(() => mock.createDeal(b)),
    getDeal: id => as(mock, id, () => mock.getDeal(id)),
    editTerms: (id, b) => as(mock, id, () => mock.editTerms(id, b)),
    confirm: (id, b) => as(mock, id, () => mock.confirm(id, b)),
    decline: (id, b) => as(mock, id, () => mock.decline(id, b)),
    fund: (id, b) => as(mock, id, () => mock.fund(id, b)),
    cancel: (id, b) => as(mock, id, () => mock.cancel(id, b)),
    ship: (id, b) => as(mock, id, () => mock.ship(id, b)),
    receive: (id, b) => as(mock, id, () => mock.receive(id, b)),
    notReceived: (id, b) => as(mock, id, () => mock.notReceived(id, b)),
    evidence: (id, b) => as(mock, id, () => mock.evidence(id, b)),
    answer: (id, b) => as(mock, id, () => mock.answer(id, b)),
    inspect: (id, b) => as(mock, id, () => mock.inspect(id, b)),
    respond: (id, b) => as(mock, id, () => mock.respond(id, b)),
    discountAnswer: (id, b) => as(mock, id, () => mock.discountAnswer(id, b)),
    decide: (id, b) => as(mock, id, () => mock.decide(id, b)),
    returnShip: (id, b) => as(mock, id, () => mock.returnShip(id, b)),
    returnReceive: (id, b) => as(mock, id, () => mock.returnReceive(id, b)),
    carrierWebhook: b => later(() => mock.carrierWebhook(b)),
    // Mock không có AI để đọc ảnh tự tải: báo giống máy chủ khi AI bận (spec mục 11), gợi ý dùng ảnh mẫu.
    shipUpload: () => Promise.reject(new ApiException(503, 'AiUnavailable', MOCK_UPLOAD_MESSAGE)),
    evidenceUpload: () => Promise.reject(new ApiException(503, 'AiUnavailable', MOCK_UPLOAD_MESSAGE)),
    returnReceiveUpload: () => Promise.reject(new ApiException(503, 'AiUnavailable', MOCK_UPLOAD_MESSAGE)),
  };
}

async function request(method: 'GET' | 'POST', path: string, body?: unknown, token?: string): Promise<unknown> {
  let res: Response;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  try {
    res = await fetch(path, {
      // multipart: để trình duyệt tự đặt Content-Type kèm ranh giới (boundary)
      method,
      // multipart: để trình duyệt tự đặt Content-Type kèm ranh giới (boundary); mã giao dịch đi trong header riêng
      headers: token || !(body === undefined || isForm) ? { ...(body === undefined || isForm ? {} : { 'content-type': 'application/json' }), ...(token ? { 'x-deal-token': token } : {}) } : undefined,
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });
  } catch {
    throw new ApiException(0, 'Network', 'Mất kết nối. Dữ liệu vẫn được lưu, hãy tải lại trang.');
  }
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = ApiErrorSchema.safeParse(data);
    throw new ApiException(res.status, err.success ? err.data.error : 'Error', err.success ? err.data.message : 'Có lỗi xảy ra. Hãy thử lại.');
  }
  return data;
}

async function deal(method: 'GET' | 'POST', path: string, body?: unknown, token?: string): Promise<DealResponse> {
  const parsed = DealResponseSchema.safeParse(await request(method, path, body, token));
  if (!parsed.success) {
    // Hình dạng khác DealView: lỗi hợp đồng giữa giao diện và máy chủ, báo rõ để sửa ở buổi ghép.
    throw new ApiException(502, 'ContractMismatch', 'Máy chủ trả dữ liệu không đúng định dạng DealView. ' + parsed.error.issues[0]?.path.join('.'));
  }
  return parsed.data;
}

export function createRealApi(): Api {
  const tok = (id: string) => getIdentity(id)?.token;
  const post = (id: string, route: string, b: unknown) => deal('POST', `/api/deals/${id}/${route}`, b, tok(id));
  // Danh tính theo link riêng cần máy chủ hỗ trợ (token theo giao dịch). Bật bằng NEXT_PUBLIC_PARTIES=1 khi Trí xong.
  const parties = process.env.NEXT_PUBLIC_PARTIES === '1';
  return {
    mode: 'real', parties,
    createDealAs: async (b, role) => {
      if (!parties) return null;
      const data = await request('POST', '/api/deals', { ...b, role }) as { token?: string; inviteToken?: string };
      const view = DealResponseSchema.safeParse(data);
      if (!view.success || !data.token || !data.inviteToken) return null;
      saveIdentity(view.data.dealId, { token: data.token, role, invite: data.inviteToken });
      return { view: view.data, token: data.token, inviteToken: data.inviteToken };
    },
    reset: async () => { await request('POST', '/api/session', { reset: true }); },
    advance: async hours => { await request('POST', '/api/session/advance', { hours }); },
    createDeal: b => deal('POST', '/api/deals', b),
    getDeal: id => deal('GET', `/api/deals/${id}`, undefined, tok(id)),
    editTerms: (id, b) => post(id, 'terms', b),
    confirm: (id, b) => post(id, 'confirm', b),
    decline: (id, b) => post(id, 'decline', b),
    fund: (id, b) => post(id, 'fund', b),
    cancel: (id, b) => post(id, 'cancel', b),
    ship: (id, b) => post(id, 'ship', b),
    receive: (id, b) => post(id, 'receive', b),
    notReceived: (id, b) => post(id, 'not-received', b),
    evidence: (id, b) => post(id, 'evidence', b),
    answer: async (id, b) => post(id, 'answer', b),
    inspect: (id, b) => post(id, 'inspect', b),
    respond: (id, b) => post(id, 'respond', b),
    discountAnswer: (id, b) => post(id, 'discount-answer', b),
    decide: (id, b) => post(id, 'decide', b),
    returnShip: (id, b) => post(id, 'return-ship', b),
    returnReceive: (id, b) => post(id, 'return-receive', b),
    carrierWebhook: b => deal('POST', '/api/carrier/webhook', b),
    shipUpload: (id, f) => post(id, 'ship', buildForm('seller', { image: f.image, idImage: f.idImage })),
    evidenceUpload: (id, f) => post(id, 'evidence', buildForm('buyer', { images: f.images, unboxImage: f.unboxImage })),
    returnReceiveUpload: (id, f) => post(id, 'return-receive', buildForm('seller', { image: f.image })),
  };
}

let singleton: Api | null = null;
export function getApi(): Api {
  if (!singleton) singleton = process.env.NEXT_PUBLIC_API_MODE === 'real' ? createRealApi() : createMockApi();
  return singleton;
}
