'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { FastForward, RotateCcw } from 'lucide-react';
import type { DealResponse } from '../../lib/api-types';
import { ApiException, asSimulator, getApi, type Api } from '../../lib/client/api';
import { myDealIds } from '../../lib/client/identity';
import { activeShipment, fmtTime, turnLine } from '../../lib/client/labels';
import { ArbiterCard, CarrierPanel } from './Steps45';
import { AppBar } from './DealPage';
import { Button, Card } from './ui';
import { DemoStrip } from './landing/Sections';
import { CarrierDesk } from './CarrierDesk';
import { useAccount } from '../../lib/client/useAccount';
import type { Ctx } from './useDeal';

type WithBackend = Api & { backend?: { listAll(): { id: string }[]; clock: number } };

/**
 * Bảng mô phỏng: những việc ngoài đời không làm thật được trong bản dùng thử.
 * Đơn vị vận chuyển cập nhật trạng thái, DealMate xem xét khi cần, và thời gian trôi.
 * Hai người mua bán dùng trang giao dịch riêng của mình; trang này chỉ thay cho phần "ngoài hệ thống".
 */
export default function Simulator() {
  const api = useMemo(() => getApi() as WithBackend, []);
  const [deals, setDeals] = useState<DealResponse[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [only, setOnly] = useState<string | null>(null);
  const [manualMode, setManualMode] = useState(false);
  // Máy chủ thật: người vận hành nhập mã nhân viên (STAFF_KEY). Mã chỉ ở bộ nhớ của tab này, không nằm trong bundle.
  const real = api.mode === 'real';
  const [key, setKey] = useState('');
  // Nhân viên đăng nhập bằng tài khoản thì không cần dán mã vận hành; mã vẫn là đường dự phòng.
  const { account, ready: accountReady } = useAccount();
  const viaAccount = account?.role === 'staff';
  const carrierAccount = account?.role === 'carrier';
  const sim = <T,>(fn: () => Promise<T>) => asSimulator(fn, key || undefined, viaAccount);

  const message = (e: unknown) => (e instanceof ApiException ? e.message : e instanceof Error ? e.message : 'Có lỗi xảy ra.');

  const refresh = useCallback(async () => {
    if (carrierAccount) return;
    let queued: string[] = [];
    if (viaAccount) { try { const q = await api.staffQueue(); queued = q.deals.map(d => d.dealId); setManualMode(q.manualMode); } catch { /* bỏ qua */ } }
    const ids = api.backend ? api.backend.listAll().map(d => d.id) : [...new Set([...(only ? [only] : []), ...queued, ...myDealIds()])];
    const views: DealResponse[] = [];
    let first: string | null = null;
    for (const id of ids) {
      try { views.push(await sim(() => api.getDeal(id))); } catch (e) { first ??= message(e); /* bỏ qua giao dịch lạ */ }
    }
    setDeals(views);
    // Có mã mà vẫn không đọc được giao dịch nào thì nói rõ lý do, đừng để trang trống.
    setError(real && (key || viaAccount) && views.length === 0 && first ? first : null);
  }, [api, key, only, viaAccount, carrierAccount]);

  useEffect(() => {
    try {
      setOnly(new URLSearchParams(window.location.search).get('deal'));
      setKey(sessionStorage.getItem('dealmate-staff') ?? '');
    } catch { /* bỏ qua */ }
    void refresh();
    const t = setInterval(() => { if (!document.hidden) void refresh(); }, 3000);
    return () => clearInterval(t);
  }, [refresh]);

  const ctxFor = (v: DealResponse, role: 'carrier' | 'arbiter'): Ctx => ({
    api, v, role, setRole: () => {}, busy, error, fail: setError,
    run: async fn => {
      setBusy(true); setError(null);
      try { await sim(() => fn(api, v.dealId)); await refresh(); return true; }
      catch (e) { setError(message(e)); return false; }
      finally { setBusy(false); }
    },
  });

  const shown = only ? deals.filter(d => d.dealId === only) : deals;
  const withCarrier = shown.filter(d => activeShipment(d));
  const withArbiter = shown.filter(d => d.state === 'ARBITER');
  const advance = async (h: number) => { setBusy(true); setError(null); try { await sim(() => api.advance(h)); await refresh(); } catch (e) { setError(message(e)); } finally { setBusy(false); } };

  return (
    <div className="min-h-screen">
      <DemoStrip />
      <AppBar />
      <div className="mx-auto max-w-4xl px-4 py-8">
        <p className="text-[11px] font-semibold text-ink-900/55">Bản dùng thử</p>
        <h1 className="mt-1 font-display text-[length:clamp(1.7rem,3vw,2.5rem)] font-semibold leading-tight tracking-tight text-ink-900">Hệ thống bên ngoài (mô phỏng)</h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-900/70">
          Ngoài đời, người mua và người bán chỉ dùng trang giao dịch của mình. Hai bên còn lại nằm ở hệ thống khác: đơn vị vận chuyển tự gửi trạng thái vận đơn,
          nhân viên DealMate xem xét khi có khiếu nại. Bản dùng thử không nối được hai hệ thống đó nên trang này đóng vai chúng. Đồng hồ cũng chỉ tua được ở đây.
        </p>

        {real && (viaAccount || carrierAccount) ? (
          <section className="mt-6 rounded-lg bg-white p-4 ring-1 ring-cream-100" aria-label="Tài khoản vận hành">
            <p className="text-sm text-ink-900/75">Đang đăng nhập: <b className="font-semibold text-ink-900">{account?.name}</b>{carrierAccount ? ' (đơn vị vận chuyển mô phỏng)' : ' (nhân viên DealMate)'}. Không cần nhập mã vận hành.</p>
          </section>
        ) : real && accountReady ? (
          <section className="mt-6 rounded-lg bg-white p-4 ring-1 ring-cream-100" aria-label="Mã vận hành">
            <p className="mb-3 text-sm text-ink-900/75">Nhân viên hoặc đơn vị vận chuyển: <Link href="/dang-nhap?next=/mo-phong" className="font-semibold text-brand-600 underline underline-offset-4">đăng nhập tài khoản vận hành</Link>, hoặc nhập mã vận hành bên dưới.</p>
            <label htmlFor="staff-key" className="text-sm font-semibold text-ink-900">Mã vận hành</label>
            <p className="mt-0.5 text-sm text-ink-900/65">Bản dùng thử cần mã này để thay đơn vị vận chuyển, DealMate và đồng hồ. Mã chỉ lưu trong tab này.</p>
            <input id="staff-key" type="password" autoComplete="off" value={key}
              onChange={e => { setKey(e.target.value); try { sessionStorage.setItem('dealmate-staff', e.target.value); } catch { /* bỏ qua */ } }}
              className="mt-3 w-full max-w-sm rounded-md border-0 bg-cream-50 px-3.5 py-2.5 text-[15px] text-ink-900 ring-1 ring-ink-900/20 focus:ring-2 focus:ring-brand-600" />
          </section>
        ) : null}

        {carrierAccount ? <CarrierDesk api={api} /> : <>
        <section className="mt-8 flex flex-wrap items-center gap-3 border-y border-cream-100 py-4" aria-label="Thời gian">
          <span className="text-sm font-semibold text-ink-900">Thời gian</span>
          {api.backend ? <span className="font-mono text-sm text-ink-900/60">{fmtTime(api.backend.clock)}</span> : null}
          <Button disabled={busy} onClick={() => advance(24)}><FastForward className="size-4" />Tua nhanh +24 giờ</Button>
          <Button variant="ghost" disabled={busy} onClick={async () => { try { await sim(() => api.reset()); await refresh(); } catch (e) { setError(message(e)); } }}><RotateCcw className="size-4" />{real ? 'Xóa mọi giao dịch trong phiên này' : 'Xóa mọi giao dịch thử'}</Button>
          {viaAccount ? (
            <Button variant="ghost" disabled={busy} onClick={async () => { try { await api.carrierManualMode(!manualMode); setManualMode(!manualMode); } catch (e) { setError(message(e)); } }}>
              {manualMode ? 'Vận chuyển: đang bấm tay (bấm để tự chạy)' : 'Vận chuyển: tự chạy (bấm để chuyển sang bấm tay)'}
            </Button>
          ) : null}
          {only ? <Link href="/mo-phong" className="ml-auto text-sm font-semibold text-brand-600 underline underline-offset-4">Xem mọi giao dịch</Link> : null}
        </section>
        {error ? <p role="alert" className="mt-3 text-sm font-medium text-coral-600">{error}</p> : null}

        <h2 className="mt-8 font-display text-2xl font-semibold text-ink-900">Hệ thống của đơn vị vận chuyển</h2>
        {withCarrier.length === 0 ? <p className="mt-2 text-[15px] text-ink-900/60">Chưa có vận đơn nào cần cập nhật.</p> : null}
        <div className="mt-3 space-y-5">
          {withCarrier.map(v => (
            <div key={v.dealId}>
              <p className="mb-2 text-sm text-ink-900/60">{v.product} · {turnLine(v, 'buyer')}</p>
              <CarrierPanel ctx={ctxFor(v, 'carrier')} />
            </div>
          ))}
        </div>

        <h2 className="mt-10 font-display text-2xl font-semibold text-ink-900">Bàn làm việc của nhân viên DealMate</h2>
        {withArbiter.length === 0 ? <p className="mt-2 text-[15px] text-ink-900/60">Chưa có giao dịch nào cần DealMate quyết định.</p> : null}
        <div className="mt-3 space-y-5">
          {withArbiter.map(v => <ArbiterCard key={v.dealId} ctx={ctxFor(v, 'arbiter')} />)}
        </div>

        {deals.length === 0 ? (
          <Card className="mt-10" title="Chưa có giao dịch nào" eyebrow="Trống">
            <p className="text-[15px] text-ink-900/70">Hãy tạo một giao dịch ở trang chủ, rồi quay lại đây khi cần thay đơn vị vận chuyển hoặc DealMate.</p>
          </Card>
        ) : null}
        </>}
      </div>
    </div>
  );
}
