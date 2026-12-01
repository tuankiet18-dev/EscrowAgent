// Danh tính theo link riêng từng bên (docs/ban-dung-that.md). Mỗi giao dịch có hai link: một cho người mua, một cho người bán.
// Mã nằm ở phần sau dấu # của link nên không gửi lên máy chủ trong địa chỉ trang.
// Mỗi tab giữ mã của chính nó (sessionStorage), nên một máy mở hai tab vẫn là hai người khác nhau.
// Mã đầu tiên của mỗi giao dịch còn được nhớ lâu dài (localStorage) để quay lại không cần link.
export type Party = 'buyer' | 'seller';
export interface Identity { token: string; role?: Party; invite?: string }

const KEY = 'dealmate-identities-v1';

function read(store: Storage | undefined): Record<string, Identity> {
  try {
    if (!store) return {};
    return JSON.parse(store.getItem(KEY) ?? '{}') as Record<string, Identity>;
  } catch { return {}; }
}
const session = () => (typeof sessionStorage === 'undefined' ? undefined : sessionStorage);
const local = () => (typeof localStorage === 'undefined' ? undefined : localStorage);

export function getIdentity(dealId: string): Identity | null {
  return read(session())[dealId] ?? read(local())[dealId] ?? null;
}

export function saveIdentity(dealId: string, patch: Partial<Identity> & { token: string }) {
  try {
    const s = read(session());
    s[dealId] = { ...s[dealId], ...patch };
    session()?.setItem(KEY, JSON.stringify(s));
    const l = read(local());
    if (!l[dealId]) { l[dealId] = { ...patch }; local()?.setItem(KEY, JSON.stringify(l)); }
    else if (l[dealId].token === patch.token) { l[dealId] = { ...l[dealId], ...patch }; local()?.setItem(KEY, JSON.stringify(l)); }
  } catch { /* bỏ qua */ }
}

export function forgetIdentity(dealId: string) {
  for (const store of [session(), local()]) {
    try {
      const all = read(store);
      delete all[dealId];
      store?.setItem(KEY, JSON.stringify(all));
    } catch { /* bỏ qua */ }
  }
}

export function myDealIds(): string[] {
  return [...new Set([...Object.keys(read(session())), ...Object.keys(read(local()))])];
}

/** Link vào giao dịch cho một bên. */
export function dealLink(dealId: string, token: string, origin = typeof window !== 'undefined' ? window.location.origin : ''): string {
  return `${origin}/d/${dealId}#t=${token}`;
}

/** Lấy mã từ phần sau dấu # (dạng #t=<mã>). */
export function tokenFromHash(hash: string): string | null {
  const m = /(?:^#|&)t=([A-Za-z0-9_-]{8,128})/.exec(hash);
  return m ? m[1] : null;
}
