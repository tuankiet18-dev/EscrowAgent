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

  const refresh = useCallback(async () => {
    const ids = api.backend ? api.backend.listAll().map(d => d.id) : myDealIds();
    const views: DealResponse[] = [];
    for (const id of ids) {
      try { views.push(await asSimulator(() => api.getDeal(id))); } catch { /* bỏ qua giao dịch lạ */ }
    }
    setDeals(views);
  }, [api]);

  useEffect(() => {
    try { setOnly(new URLSearchParams(window.location.search).get('deal')); } catch { /* bỏ qua */ }
    void refresh();
    const t = setInterval(() => { if (!document.hidden) void refresh(); }, 3000);
    return () => clearInterval(t);
  }, [refresh]);

  const message = (e: unknown) => (e instanceof ApiException ? e.message : e instanceof Error ? e.message : 'Có lỗi xảy ra.');
  const ctxFor = (v: DealResponse, role: 'carrier' | 'arbiter'): Ctx => ({
    api, v, role, setRole: () => {}, busy, error, fail: setError,
    run: async fn => {
      setBusy(true); setError(null);
      try { await asSimulator(() => fn(api, v.dealId)); await refresh(); return true; }
      catch (e) { setError(message(e)); return false; }
      finally { setBusy(false); }
    },
  });

  const shown = only ? deals.filter(d => d.dealId === only) : deals;
  const withCarrier = shown.filter(d => activeShipment(d));
  const withArbiter = shown.filter(d => d.state === 'ARBITER');
  const advance = async (h: number) => { setBusy(true); setError(null); try { await asSimulator(() => api.advance(h)); await refresh(); } catch (e) { setError(message(e)); } finally { setBusy(false); } };

  return (
    <div className="min-h-screen">
      <DemoStrip />
      <AppBar />
      <div className="mx-auto max-w-4xl px-4 py-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-900/55">Bản dùng thử</p>
        <h1 className="mt-1 font-serif text-[length:clamp(1.7rem,3vw,2.5rem)] font-semibold leading-tight tracking-tight text-ink-900">Bảng mô phỏng</h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-900/70">
          Người mua và người bán dùng trang giao dịch riêng của mình. Trang này thay cho những việc ngoài đời mà bản dùng thử không làm thật được:
          đơn vị vận chuyển cập nhật trạng thái, DealMate xem xét khi có khiếu nại, và thời gian trôi qua.
        </p>

        <section className="mt-8 flex flex-wrap items-center gap-3 border-y border-cream-100 py-4" aria-label="Thời gian">
          <span className="text-sm font-semibold text-ink-900">Thời gian</span>
          {api.backend ? <span className="font-mono text-sm text-ink-900/60">{fmtTime(api.backend.clock)}</span> : null}
          <Button disabled={busy} onClick={() => advance(24)}><FastForward className="size-4" />Tua nhanh +24 giờ</Button>
          {api.backend ? <Button variant="ghost" disabled={busy} onClick={async () => { await asSimulator(() => api.reset()); await refresh(); }}><RotateCcw className="size-4" />Xóa mọi giao dịch thử</Button> : null}
          {only ? <Link href="/mo-phong" className="ml-auto text-sm font-semibold text-brand-600 underline underline-offset-4">Xem mọi giao dịch</Link> : null}
        </section>
        {error ? <p role="alert" className="mt-3 text-sm font-medium text-coral-600">{error}</p> : null}

        <h2 className="mt-8 font-serif text-2xl font-semibold text-ink-900">Đơn vị vận chuyển</h2>
        {withCarrier.length === 0 ? <p className="mt-2 text-[15px] text-ink-900/60">Chưa có vận đơn nào cần cập nhật.</p> : null}
        <div className="mt-3 space-y-5">
          {withCarrier.map(v => (
            <div key={v.dealId}>
              <p className="mb-2 text-sm text-ink-900/60">{v.product} · {turnLine(v, 'buyer')}</p>
              <CarrierPanel ctx={ctxFor(v, 'carrier')} />
            </div>
          ))}
        </div>

        <h2 className="mt-10 font-serif text-2xl font-semibold text-ink-900">DealMate xem xét</h2>
        {withArbiter.length === 0 ? <p className="mt-2 text-[15px] text-ink-900/60">Chưa có giao dịch nào cần DealMate quyết định.</p> : null}
        <div className="mt-3 space-y-5">
          {withArbiter.map(v => <ArbiterCard key={v.dealId} ctx={ctxFor(v, 'arbiter')} />)}
        </div>

        {deals.length === 0 ? (
          <Card className="mt-10" title="Chưa có giao dịch nào" eyebrow="Trống">
            <p className="text-[15px] text-ink-900/70">Hãy tạo một giao dịch ở trang chủ, rồi quay lại đây khi cần thay đơn vị vận chuyển hoặc DealMate.</p>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
