'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getApi, type AccountInfo } from './api';

const EVENT = 'dealmate-account';

/** Người đang đăng nhập (null nếu chưa). Chỉ có với máy chủ thật; chế độ mô phỏng trong trình duyệt không có tài khoản. */
export function useAccount() {
  const api = useMemo(() => getApi(), []);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [ready, setReady] = useState(!api.accounts);
  const [failed, setFailed] = useState(false);
  const refresh = useCallback(async () => {
    if (!api.accounts) return;
    try { setAccount(await api.me()); setFailed(false); } catch { setAccount(null); setFailed(true); } finally { setReady(true); }
  }, [api]);
  useEffect(() => {
    void refresh();
    window.addEventListener(EVENT, refresh);
    return () => window.removeEventListener(EVENT, refresh);
  }, [refresh]);
  const announce = useCallback(() => window.dispatchEvent(new Event(EVENT)), []);
  return { api, enabled: api.accounts, account, ready, failed, refresh, announce };
}

/** Nơi nên đến sau khi đăng nhập: nhân viên và đơn vị vận chuyển vào khu vận hành, người dùng vào giao dịch của mình. */
export function homeFor(account: AccountInfo, next?: string | null) {
  if (next && next.startsWith('/') && !next.startsWith('//')) return next;
  return account.role === 'user' ? '/giao-dich' : '/mo-phong';
}
