'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DealResponse } from '../../lib/api-types';
import { ApiException, getApi, type Api } from '../../lib/client/api';
import { getIdentity, saveIdentity, tokenFromHash } from '../../lib/client/identity';

const POLL_MS = 4000;

/**
 * Một giao dịch nhìn từ một người (vai cố định theo link riêng). Mở link có #t=<mã> thì lưu mã vào trình duyệt,
 * sau đó tự làm mới vài giây một lần (dừng khi tab ẩn) để thấy việc bên kia vừa làm.
 */
export function useParty(dealId: string) {
  const api: Api = useMemo(() => getApi(), []);
  const [v, setV] = useState<DealResponse | null>(null);
  const [ready, setReady] = useState(false);
  const [missing, setMissing] = useState(false);
  const [needLogin, setNeedLogin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);

  const message = (e: unknown) => (e instanceof ApiException ? e.message : e instanceof Error ? e.message : 'Có lỗi xảy ra. Hãy thử lại.');

  const load = useCallback(async () => {
    try {
      const next = await api.getDeal(dealId);
      setV(next); setMissing(false); setNeedLogin(false);
    } catch (e) {
      if (e instanceof ApiException && e.status === 401) setNeedLogin(true);
      else if (e instanceof ApiException && (e.status === 404 || e.status === 403)) setMissing(true);
    } finally {
      setReady(true);
    }
  }, [api, dealId]);

  // Vào bằng link: lưu mã, rồi tải giao dịch
  useEffect(() => {
    try {
      const t = tokenFromHash(window.location.hash);
      if (t) {
        saveIdentity(dealId, { token: t });
        window.history.replaceState(null, '', window.location.pathname);
      }
    } catch { /* bỏ qua */ }
    // Không có link trên trình duyệt này: vẫn thử, vì người đã đăng nhập và có vai trong giao dịch thì máy chủ cho vào.
    // Mở trang là "vào" giao dịch: ghi lần đầu mở link, rồi mới đọc
    (async () => {
      try { setV(await api.join(dealId)); setMissing(false); setNeedLogin(false); }
      catch (e) {
        if (e instanceof ApiException && e.status === 401) setNeedLogin(true);
        else if (e instanceof ApiException && (e.status === 404 || e.status === 403)) setMissing(true);
      }
      finally { setReady(true); }
    })();
  }, [api, dealId]);

  // Tự làm mới, dừng khi tab ẩn hoặc đang xử lý một hành động
  useEffect(() => {
    const tick = () => { if (!document.hidden && !busyRef.current) void load(); };
    const t = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('storage', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); window.removeEventListener('storage', tick); };
  }, [load]);

  const run = useCallback(async (fn: (a: Api, id: string) => Promise<DealResponse>) => {
    busyRef.current = true; setBusy(true); setError(null);
    try { setV(await fn(api, dealId)); return true; }
    catch (e) { setError(message(e)); return false; }
    finally { busyRef.current = false; setBusy(false); }
  }, [api, dealId]);

  return { api, v, ready, missing, needLogin, busy, error, setError, run };
}
