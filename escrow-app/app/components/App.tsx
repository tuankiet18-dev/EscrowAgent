'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FastForward, Plus, RotateCcw } from 'lucide-react';
import { APP_NAME, APP_SUBTITLE, APP_TAGLINE } from '../../lib/config';
import { ROLE_NAME, TEXT, fmtTime, needsRole, stepOf } from '../../lib/client/labels';
import { Aside, StepperBar } from './Chrome';
import { StartCard } from './Steps123';
import { Screen } from './Screen';
import { Button, Notice, cx } from './ui';
import { DemoStrip, Mark } from './landing/Sections';
import { availableRoles, useDeal, type Ctx } from './useDeal';

/** Chế độ giám khảo (?judge=1): hiện giờ mô phỏng, tua nhanh, đặt lại. Người dùng thường không thấy các công cụ này. */
function useJudge(forced?: boolean) {
  const [judge, setJudge] = useState(!!forced);
  useEffect(() => {
    if (forced !== undefined) return;
    try {
      const q = new URLSearchParams(window.location.search).get('judge');
      if (q === '1') sessionStorage.setItem('dealmate-judge', '1');
      if (q === '0') sessionStorage.removeItem('dealmate-judge');
      setJudge(sessionStorage.getItem('dealmate-judge') === '1');
    } catch { /* bỏ qua */ }
  }, [forced]);
  return judge;
}

export default function App({ judge: forcedJudge }: { judge?: boolean } = {}) {
  const d = useDeal();
  const judge = useJudge(forcedJudge);
  const { v, ready } = d;
  const ctx: Ctx | null = v ? {
    api: d.api, v, role: d.role, setRole: d.setRole, busy: d.busy, error: d.error, run: d.run, fail: d.setError,
  } : null;
  const needs = needsRole(v);
  const roles = availableRoles(v);

  return (
    <div className="min-h-screen">
      {d.busy ? <div role="progressbar" aria-label="Đang xử lý" className="fixed inset-x-0 top-0 z-50 h-1 animate-pulse bg-brand-600" /> : null}
      <DemoStrip />
      <header className="border-b border-cream-100 bg-cream-50 text-ink-900">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3">
          <Link href="/" aria-label="Về trang chủ" className="flex items-center gap-3">
            <Mark />
            <div className="leading-tight">
              <div className="font-display text-[1.4rem] font-bold tracking-tight text-ink-900">{APP_NAME}</div>
              <div className="hidden text-xs text-ink-900/60 sm:block">{APP_SUBTITLE}</div>
            </div>
          </Link>
          <div className="flex items-center gap-2"><span className="hidden text-xs text-ink-900/60 sm:inline">Bạn là</span><div role="tablist" aria-label="Đổi vai" className="flex rounded-lg bg-cream-100 p-1">
            {roles.map(r => (
              <button key={r} role="tab" type="button" aria-selected={d.role === r} onClick={() => d.setRole(r)}
                className={cx('relative rounded-lg px-3.5 py-1.5 text-sm font-medium transition',
                  d.role === r ? 'bg-white text-ink-900' : 'text-ink-900/65 hover:text-ink-900',
                  r === 'carrier' && 'border border-dashed border-amber-400')}>
                {ROLE_NAME[r]}
                {needs === r && d.role !== r ? <span aria-label="cần hành động" className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-coral-500 ring-2 ring-cream-100" /> : null}
              </button>
            ))}
          </div></div>
          {judge ? (
            <div className="flex flex-wrap items-center gap-2 text-sm text-ink-900/70">
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">Giám khảo</span>
              {v ? <span>Giờ mô phỏng: <b className="font-semibold text-ink-900">{fmtTime(v.clockNow)}</b></span> : null}
              <Button className="px-3 py-1.5" disabled={d.busy || !v} onClick={() => d.advance(24)}><FastForward className="size-4" />Tua nhanh +24 giờ</Button>
              <Button variant="ghost" className="px-3 py-1.5" disabled={d.busy} onClick={d.reset}><RotateCcw className="size-4" />Đặt lại</Button>
            </div>
          ) : (
            <Link href="/#bat-dau" className="inline-flex items-center gap-1.5 rounded-md border border-ink-900 px-3 py-2 text-sm font-semibold text-ink-900 hover:bg-ink-900 hover:text-white"><Plus className="size-4" />Giao dịch mới</Link>
          )}
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-6">
        <StepperBar current={stepOf(v)} />
        {!ready ? <div className="py-16 text-center text-ink-900/60">Đang tải…</div> : null}
        {ready ? (
          <div className={cx('grid items-start gap-5', v && 'lg:grid-cols-[minmax(0,1fr)_22rem]')}>
            <main aria-busy={d.busy} className="min-w-0 space-y-4">
              {!v || !ctx ? (
                <>
                  {judge ? <Notice tone="info">{TEXT.handoffHint}</Notice> : null}
                  <StartCard busy={d.busy} error={d.error} onStart={d.start} />
                </>
              ) : <div key={v.state + ':' + d.role} className="anim-fade"><Screen ctx={ctx} onNew={d.reset} /></div>}
            </main>
            {v ? <Aside v={v} /> : null}
          </div>
        ) : null}
        <footer className="mt-10 pb-8 text-center text-xs text-ink-900/50">
          <span className="mb-1 block font-display text-base text-ink-900/70">{APP_TAGLINE}</span>
          {TEXT.footer}{judge ? ' Sản phẩm dự thi MoMo Tech Contest 2026.' : ''}
        </footer>
      </div>
    </div>
  );
}
