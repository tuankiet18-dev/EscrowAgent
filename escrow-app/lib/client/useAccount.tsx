'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { getApi, type AccountInfo, type Api } from './api';

type Session = { account: AccountInfo | null; ready: boolean; failed: boolean };
type AccountContextValue = Session & {
  api: Api;
  enabled: boolean;
  refresh: () => Promise<void>;
  updateAccount: (account: AccountInfo | null) => void;
};

const AccountContext = createContext<AccountContextValue | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const api = useMemo(() => getApi(), []);
  const path = usePathname();
  const [session, setSession] = useState<Session>({ account: null, ready: !api.accounts, failed: false });
  const revision = useRef(0);

  const updateAccount = useCallback((account: AccountInfo | null) => {
    // A completed login or logout supersedes any session read already in flight.
    revision.current++;
    setSession({ account, ready: true, failed: false });
  }, []);

  const refresh = useCallback(async () => {
    if (!api.accounts) return;
    const request = ++revision.current;
    try {
      const account = await api.me();
      if (request === revision.current) setSession({ account, ready: true, failed: false });
    } catch {
      if (request === revision.current) setSession(previous => ({ ...previous, ready: true, failed: true }));
    }
  }, [api]);

  useEffect(() => {
    void refresh();
    const onVisible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      revision.current++;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [path, refresh]);

  const value = useMemo(() => ({ ...session, api, enabled: api.accounts, refresh, updateAccount }), [session, api, refresh, updateAccount]);
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  const context = useContext(AccountContext);
  if (!context) throw new Error('useAccount must be used inside AccountProvider');
  return context;
}

/** Nơi nên đến sau khi đăng nhập: nhân viên và đơn vị vận chuyển vào khu vận hành, người dùng vào giao dịch của mình. */
export function homeFor(account: AccountInfo, next?: string | null) {
  if (next && next.startsWith('/') && !next.startsWith('//')) return next;
  return account.role === 'user' ? '/giao-dich' : '/mo-phong';
}
