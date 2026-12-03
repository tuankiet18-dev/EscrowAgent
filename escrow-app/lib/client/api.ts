// Cổng gọi API duy nhất của giao diện. `NEXT_PUBLIC_API_MODE=mock` dùng MockBackend trong trình duyệt;
// `real` gọi máy chủ thật. Mọi phản hồi đều qua zod: máy chủ trả sai hình dạng DealView thì báo ngay, không vẽ bừa.
import { z } from 'zod';
import { ApiErrorSchema, Bodies, DealResponseSchema, type DealResponse } from '../api-types';
import { ApiException, MockBackend } from './mock/backend';
import { getIdentity, saveIdentity, tokenFromHash, type Party } from './identity';

export { ApiException };
type Body<K extends keyof typeof Bodies> = z.infer<(typeof Bodies)[K]>;

// Tải ảnh thật: multipart/form-data, trường `role` cùng các tệp (spec mục 10).
//   POST /ship            role=seller, image (ảnh gói hàng), idImage? (ảnh mã định danh)
//   POST /evidence        role=buyer,  images (1–4 ảnh, lặp trường), unboxImage? (ảnh mở hộp)
//   POST /return-receive  role=seller, image (ảnh mã định danh của hàng nhận lại)
export interface ShipUpload { image: File; idImage?: File }
export interface EvidenceUpload { images: File[]; unboxImage?: File }
export interface ReturnUpload { image: File }
/** Chụp lại ảnh cho một mục mà AI không đọc được (POST /evidence/retake: tệp `image` và trường `key`). */
export interface RetakeUpload { key: string; image: File }
/** Tài khoản đăng nhập (xem lib/auth.ts). Người mua/bán vẫn vào giao dịch bằng link riêng; tài khoản giúp mở lại ở thiết bị khác. */
export interface AccountInfo { id: string; email: string; name: string; role: 'user' | 'staff' | 'carrier' }
export interface MyDeal { dealId: string; role: 'buyer' | 'seller'; state: string; product: string; price: number | null; /** Tiền đang giữ hộ của giao dịch này, tính sẵn ở máy chủ. */ held?: number }
export interface QueueDeal { dealId: string; state: string; product: string; price: number | null; waybill: string | null; leg: string | null; status: string | null }
export const MOCK_UPLOAD_MESSAGE = 'AI chưa được nối ở chế độ mô phỏng, nên chưa đọc được ảnh tự tải. Hãy dùng ảnh mẫu để xem toàn bộ luồng.';

export function buildForm(role: string | null, parts: Record<string, File | File[] | undefined>): FormData {
  const form = new FormData();
  if (role) form.append('role', role);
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
  /** Mở trang giao dịch bằng link: ghi lần đầu mở link, trả view theo vai. */
  join(id: string): Promise<DealResponse>;
  /** Người tạo đổi link mời khi bên kia chưa vào. Trả mã mời mới (đã lưu vào trình duyệt). */
  rotateInvite(id: string): Promise<{ inviteToken: string }>;
  reset(): Promise<void>;
  /** Tua đồng hồ. `sessionIds`: phiên của các giao dịch đang xem; không truyền thì dùng phiên của giao dịch đọc gần nhất. */
  advance(hours: number, sessionIds?: string[]): Promise<void>;
  createDeal(b: Body<'createDeal'>): Promise<DealResponse>;
  /** AI chép một ảnh chụp đoạn chat thành văn bản (đã che thông tin cá nhân) để người dùng xem lại. Không tạo giao dịch. */
  /** Gửi chung 1 đến CHAT_IMAGES_MAX ảnh chụp của cùng một đoạn chat, nhận lại một văn bản. */
  readChatImages(images: File[]): Promise<string>;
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
  evidenceRetake(id: string, f: RetakeUpload): Promise<DealResponse>;
  /** Có tài khoản đăng nhập không (chỉ máy chủ thật). */
  accounts: boolean;
  me(): Promise<AccountInfo | null>;
  register(b: { email: string; name: string; password: string }): Promise<AccountInfo>;
  login(b: { email: string; password: string }): Promise<AccountInfo>;
  logout(): Promise<void>;
  myDeals(): Promise<MyDeal[]>;
  /** Hàng đợi vận hành cho tài khoản nhân viên và đơn vị vận chuyển (mô phỏng). */
  staffQueue(): Promise<{ role: 'staff' | 'carrier'; manualMode: boolean; deals: QueueDeal[] }>;
  /** Bật hoặc tắt chế độ bấm tay: máy chủ ngừng tự gửi mốc vận chuyển cho mọi vận đơn (để dựng sự cố). */
  carrierManualMode(manual: boolean): Promise<void>;
  /** Đơn vị vận chuyển (mô phỏng) gửi trạng thái qua cổng webhook công khai. */
  carrierSend(b: Body<'carrierWebhook'>): Promise<void>;
}

/** Chạy một hàm đồng bộ của mock như một lời gọi bất đồng bộ; lỗi vẫn là ApiException. */
const later = async <T>(fn: () => T): Promise<T> => fn();
/** Chạy với danh tính của người dùng trình duyệt này trong giao dịch `id` (nếu có link riêng). */
let simulating = false;
let staffKey: string | null = null;
let staffSession: string | null = null;
let staffAccount = false;
/**
 * Bảng mô phỏng (/mo-phong) thay đơn vị vận chuyển và DealMate: chạy không mang danh tính của bên mua hay bên bán.
 * Với máy chủ thật, `key` là mã nhân viên (STAFF_KEY) do người vận hành nhập; mã chỉ nằm trong bộ nhớ trang, không nằm trong bundle.
 */
export async function asSimulator<T>(fn: () => Promise<T>, key?: string, viaAccount = false): Promise<T> {
  simulating = true; staffKey = key ?? null; staffAccount = viaAccount;
  try { return await fn(); } finally { simulating = false; staffKey = null; staffAccount = false; }
}
const as = <T>(mock: MockBackend, id: string, fn: () => T): Promise<T> =>
  later(() => mock.asViewer(simulating ? null : getIdentity(id)?.token ?? null, fn));

const NO_ACCOUNTS = new ApiException(400, 'NoAccounts', 'Chế độ mô phỏng trong trình duyệt không có tài khoản.');

export function createMockApi(mock = new MockBackend()): Api & { backend: MockBackend } {
  return {
    mode: 'mock', backend: mock, parties: true, accounts: false,
    me: async () => null,
    register: () => Promise.reject(NO_ACCOUNTS),
    login: () => Promise.reject(NO_ACCOUNTS),
    logout: async () => {},
    myDeals: async () => [],
    staffQueue: () => Promise.reject(NO_ACCOUNTS),
    carrierManualMode: async () => {},
    carrierSend: async b => { await later(() => mock.carrierWebhook(b)); },
    join: id => as(mock, id, () => mock.joinAs(id)),
    rotateInvite: id => as(mock, id, () => {
      const r = mock.rotateInvite(id);
      saveIdentity(id, { token: getIdentity(id)?.token ?? '', invite: r.inviteToken });
      return r;
    }),
    createDealAs: (b, role) => later(() => {
      const r = mock.createDealAs(b, role);
      saveIdentity(r.view.dealId, { token: r.token, role, invite: r.inviteToken });
      return r;
    }),
    reset: () => later(() => mock.reset()),
    advance: h => later(() => { mock.advance(h); }),
    createDeal: b => later(() => mock.createDeal(b)),
    // Mock không gọi AI: báo rõ thay vì trả một đoạn chat bịa.
    readChatImages: () => Promise.reject(new ApiException(503, 'AiUnavailable', 'AI chưa được nối ở chế độ mô phỏng, nên chưa đọc được ảnh chụp chat. Hãy dán chữ của đoạn chat.')),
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
    evidenceRetake: () => Promise.reject(new ApiException(503, 'AiUnavailable', MOCK_UPLOAD_MESSAGE)),
  };
}

async function request(method: 'GET' | 'POST', path: string, body?: unknown, token?: string, staff?: string | null): Promise<unknown> {
  let res: Response;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  // multipart: để trình duyệt tự đặt Content-Type kèm ranh giới (boundary). Mã giao dịch đi bằng Authorization: Bearer.
  const headers: Record<string, string> = {};
  if (!(body === undefined || isForm)) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  if (staff) headers['x-staff-key'] = staff;
  try {
    res = await fetch(path, {
      method,
      headers: Object.keys(headers).length ? headers : undefined,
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

async function deal(method: 'GET' | 'POST', path: string, body?: unknown, token?: string, staff?: string | null): Promise<DealResponse> {
  const parsed = DealResponseSchema.safeParse(await request(method, path, body, token, staff));
  if (!parsed.success) {
    // Hình dạng khác DealView: lỗi hợp đồng giữa giao diện và máy chủ, báo rõ để sửa ở buổi ghép.
    throw new ApiException(502, 'ContractMismatch', 'Máy chủ trả dữ liệu không đúng định dạng DealView. ' + parsed.error.issues[0]?.path.join('.'));
  }
  return parsed.data;
}

/** Bỏ trường `role` khỏi nội dung gửi đi: vai do máy chủ suy từ mã trong link (docs/deal-link-contract.md). */
const withoutRole = (b: unknown): unknown => {
  if (b && typeof b === 'object' && !(typeof FormData !== 'undefined' && b instanceof FormData)) {
    const { role: _role, ...rest } = b as Record<string, unknown>;
    return rest;
  }
  return b;
};

/** Mã nằm sau dấu # của link tương đối (/d/<id>#t=<mã>), hoặc chính chuỗi nếu máy chủ trả sẵn mã. */
function tokenOf(link: string): string {
  const hash = link.includes('#') ? link.slice(link.indexOf('#')) : '';
  return tokenFromHash(hash) ?? link;
}

const STAFF_MESSAGE = 'Cần mã vận hành để dùng bảng mô phỏng. Nhập mã ở đầu trang.';

export function createRealApi(): Api {
  const tok = (id: string) => (simulating ? undefined : getIdentity(id)?.token);
  const post = (id: string, route: string, b: unknown) => deal('POST', `/api/deals/${id}/${route}`, withoutRole(b), tok(id));
  // Danh tính theo link riêng đã có ở máy chủ. NEXT_PUBLIC_PARTIES=0 chỉ để quay về chế độ một người xem cả hai bên khi thử.
  const parties = process.env.NEXT_PUBLIC_PARTIES !== '0';
  const staffOnly = () => { if (!staffKey && !staffAccount) throw new ApiException(403, 'Forbidden', STAFF_MESSAGE); return staffKey; };
  return {
    mode: 'real', parties, accounts: true,
    me: async () => {
      const data = await request('GET', '/api/auth/me') as { account?: AccountInfo | null };
      return data?.account ?? null;
    },
    register: async b => ((await request('POST', '/api/auth/register', b)) as { account: AccountInfo }).account,
    login: async b => ((await request('POST', '/api/auth/login', b)) as { account: AccountInfo }).account,
    logout: async () => { await request('POST', '/api/auth/logout', {}); },
    myDeals: async () => ((await request('GET', '/api/my/deals')) as { deals: MyDeal[] }).deals ?? [],
    staffQueue: async () => (await request('GET', '/api/staff/deals')) as { role: 'staff' | 'carrier'; manualMode: boolean; deals: QueueDeal[] },
    carrierManualMode: async manual => { await request('POST', '/api/carrier/mode', { manual }); },
    carrierSend: async b => { await request('POST', '/api/carrier/webhook', b); },
    createDealAs: async (b, role) => {
      if (!parties) return null;
      const data = await request('POST', '/api/deals', { ...b, role }) as { accessLinks?: { self?: string; invite?: string } };
      const view = DealResponseSchema.safeParse(data);
      const links = data?.accessLinks;
      if (!view.success || !links?.self || !links.invite) return null;
      const token = tokenOf(links.self), inviteToken = tokenOf(links.invite);
      saveIdentity(view.data.dealId, { token, role, invite: inviteToken });
      return { view: view.data, token, inviteToken };
    },
    join: id => post(id, 'join', {}),
    rotateInvite: async id => {
      const data = await request('POST', `/api/deals/${id}/invite/rotate`, {}, tok(id)) as { invite?: string };
      if (!data?.invite) throw new ApiException(502, 'ContractMismatch', 'Máy chủ không trả link mời mới.');
      const inviteToken = tokenOf(data.invite);
      saveIdentity(id, { token: getIdentity(id)?.token ?? '', invite: inviteToken });
      return { inviteToken };
    },
    // Đặt lại và tua giờ chỉ dành cho nhân viên và tác động phiên đích (docs/deal-link-contract.md)
    reset: async () => {
      const key = staffOnly();
      if (!staffSession) throw new ApiException(400, 'InvalidInput', 'Hãy mở một giao dịch trước để biết phiên cần đặt lại.');
      await request('POST', '/api/session', { sessionId: staffSession, reset: true }, undefined, key);
    },
    advance: async (hours, sessionIds) => {
      const key = staffOnly();
      const targets = [...new Set(sessionIds?.length ? sessionIds : staffSession ? [staffSession] : [])];
      if (!targets.length) throw new ApiException(400, 'InvalidInput', 'Hãy mở một giao dịch trước để biết phiên cần tua giờ.');
      for (const sessionId of targets) await request('POST', '/api/session/advance', { sessionId, hours }, undefined, key);
    },
    createDeal: b => deal('POST', '/api/deals', b),
    readChatImages: async images => {
      const data = await request('POST', '/api/chat-image', buildForm(null, { image: images })) as { chat?: unknown };
      if (typeof data?.chat !== 'string') throw new ApiException(502, 'ContractMismatch', 'Máy chủ không trả đoạn chat đọc từ ảnh.');
      return data.chat;
    },
    getDeal: async id => {
      if (staffKey || staffAccount) {
        const data = await request('GET', `/api/deals/${id}?role=arbiter`, undefined, undefined, staffKey);
        const view = DealResponseSchema.safeParse(data);
        if (!view.success) throw new ApiException(502, 'ContractMismatch', 'Máy chủ trả dữ liệu không đúng định dạng DealView.');
        if (view.data.sessionId) staffSession = view.data.sessionId;
        return view.data;
      }
      return deal('GET', `/api/deals/${id}`, undefined, tok(id));
    },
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
    decide: (id, b) => deal('POST', `/api/deals/${id}/decide`, withoutRole(b), tok(id), staffKey),
    returnShip: (id, b) => post(id, 'return-ship', b),
    returnReceive: (id, b) => post(id, 'return-receive', b),
    carrierWebhook: async b => deal('POST', '/api/carrier/webhook', b, undefined, staffOnly()),
    shipUpload: (id, f) => post(id, 'ship', buildForm(null, { image: f.image, idImage: f.idImage })),
    evidenceUpload: (id, f) => post(id, 'evidence', buildForm(null, { images: f.images, unboxImage: f.unboxImage })),
    returnReceiveUpload: (id, f) => post(id, 'return-receive', buildForm(null, { image: f.image })),
    evidenceRetake: (id, f) => {
      const form = buildForm(null, { image: f.image });
      form.append('key', f.key);
      return post(id, 'evidence/retake', form);
    },
  };
}

let singleton: Api | null = null;
export function getApi(): Api {
  if (!singleton) singleton = process.env.NEXT_PUBLIC_API_MODE === 'mock' ? createMockApi() : createRealApi();
  return singleton;
}
