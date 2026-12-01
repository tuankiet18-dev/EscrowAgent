'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { DealResponse, PresetId, RoleName } from '../../lib/api-types';
import { ApiException, getApi, type Api } from '../../lib/client/api';
import { activeShipment, needsRole } from '../../lib/client/labels';

const DEAL_KEY = 'dealmate-deal-id';

export interface Ctx {
  api: Api;
  v: DealResponse;
  role: RoleName;
  setRole(r: RoleName): void;
  busy: boolean;
  error: string | null;
  /** Chạy một hành động API; lỗi hiện ở `error`, thành công thì cập nhật `v`. */
  run(fn: (api: Api, id: string) => Promise<DealResponse>): Promise<boolean>;
  fail(message: string): void;
  /** Có danh tính theo link riêng: vai cố định, không đổi qua lại. Không có thì là chế độ một người xem cả hai bên. */
  fixed?: boolean;
}

export function availableRoles(v: DealResponse | null): RoleName[] {
  const list: RoleName[] = ['buyer', 'seller'];
  if (v && activeShipment(v)) list.push('carrier');
  if (v?.state === 'ARBITER') list.push('arbiter');
  return list;
}

export function useDeal() {
  const api = useMemo(() => getApi(), []);
  const [v, setV] = useState<DealResponse | null>(null);
  const [role, setRole] = useState<RoleName>('buyer');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept = useCallback((next: DealResponse) => {
    setV(next);
    try { sessionStorage.setItem(DEAL_KEY, next.dealId); } catch { /* bỏ qua */ }
    setRole(cur => {
      const roles = availableRoles(next);
      return roles.includes(cur) ? cur : needsRole(next) ?? 'buyer';
    });
  }, []);

  // Khôi phục giao dịch sau khi tải lại trang
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const id = sessionStorage.getItem(DEAL_KEY);
        if (id) {
          accept(await api.getDeal(id));
          // Vai chọn ở trang chủ ("Tôi là người mua / người bán"): dùng một lần khi vào /app
          const picked = sessionStorage.getItem('dealmate-role');
          if (picked === 'buyer' || picked === 'seller') setRole(picked);
          sessionStorage.removeItem('dealmate-role');
        }
      } catch {
        try { sessionStorage.removeItem(DEAL_KEY); } catch { /* bỏ qua */ }
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => { alive = false; };
  }, [api, accept]);

  const message = (e: unknown) => (e instanceof ApiException ? e.message : e instanceof Error ? e.message : 'Có lỗi xảy ra. Hãy thử lại.');

  const run = useCallback(async (fn: (a: Api, id: string) => Promise<DealResponse>) => {
    setBusy(true); setError(null);
    try {
      accept(await fn(api, v?.dealId ?? ''));
      return true;
    } catch (e) {
      setError(message(e));
      return false;
    } finally {
      setBusy(false);
    }
  }, [api, v?.dealId, accept]);

  const start = useCallback(async (body: { chat: string; preset?: PresetId }) => {
    setBusy(true); setError(null);
    try { accept(await api.createDeal(body)); setRole('buyer'); }
    catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }, [api, accept]);

  const reset = useCallback(async () => {
    setBusy(true); setError(null);
    try { await api.reset(); } catch (e) { setError(message(e)); }
    try { sessionStorage.removeItem(DEAL_KEY); } catch { /* bỏ qua */ }
    setV(null); setRole('buyer'); setBusy(false);
  }, [api]);

  const advance = useCallback(async (hours: number) => {
    setBusy(true); setError(null);
    try { await api.advance(hours); if (v) accept(await api.getDeal(v.dealId)); }
    catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }, [api, v, accept]);

  return { api, v, ready, role, setRole, busy, error, setError, run, start, reset, advance };
}
