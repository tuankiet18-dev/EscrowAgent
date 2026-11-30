'use client';
import { FastForward, RotateCcw, ShieldCheck, TriangleAlert } from 'lucide-react';
import { APP_NAME, APP_SUBTITLE, APP_TAGLINE } from '../../lib/config';
import { ROLE_NAME, TEXT, fmtTime, isFinal, needsRole, stepOf } from '../../lib/client/labels';
import { Aside, StepperBar } from './Chrome';
import { ArbiterCard, CarrierPanel, DiscountCard, DisputeCard, InspectCard, ResultCard, ReturnDeliveredCard, ReturningCard, ShipCard, WaitingCarrierCard } from './Steps45';
import { FundCard, StartCard, TermsCard } from './Steps123';
import { Button, Notice, cx } from './ui';
import { availableRoles, useDeal, type Ctx } from './useDeal';

function Screen({ ctx, onNew }: { ctx: Ctx; onNew(): void }) {
  const { v, role } = ctx;
  if (role === 'carrier') return <CarrierPanel ctx={ctx} />;
  if (isFinal(v)) return <ResultCard ctx={ctx} onNew={onNew} />;
  switch (v.state) {
    case 'DRAFT': return <TermsCard ctx={ctx} />;
    case 'AWAITING_FUNDS': return <FundCard ctx={ctx} />;
    case 'LOCKED': return <ShipCard ctx={ctx} />;
    case 'SHIPPED': case 'IN_TRANSIT': return <WaitingCarrierCard ctx={ctx} />;
    case 'INSPECTION': return <InspectCard ctx={ctx} />;
    case 'DISPUTED': return <DisputeCard ctx={ctx} />;
    case 'DISCOUNT_OFFERED': return <DiscountCard ctx={ctx} />;
    case 'RETURNING': case 'RETURN_SHIPPED': case 'RETURN_IN_TRANSIT': return <ReturningCard ctx={ctx} />;
    case 'RETURN_DELIVERED': return <ReturnDeliveredCard ctx={ctx} />;
    case 'ARBITER': return <ArbiterCard ctx={ctx} />;
    default: return null;
  }
}

export default function App() {
  const d = useDeal();
  const { v, ready } = d;
  const ctx: Ctx | null = v ? {
    api: d.api, v, role: d.role, setRole: d.setRole, busy: d.busy, error: d.error, run: d.run, fail: d.setError,
  } : null;
  const needs = needsRole(v);
  const roles = availableRoles(v);

  return (
    <div className="min-h-screen">
      {d.busy ? <div role="progressbar" aria-label="Đang xử lý" className="fixed inset-x-0 top-0 z-50 h-1 animate-pulse bg-brand-600" /> : null}
      <div className="border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs font-medium text-amber-900">
        <TriangleAlert className="mr-1.5 inline size-3.5 -translate-y-px" />{TEXT.demoBanner}
      </div>
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-vault-500 text-white shadow-[0_6px_16px_-6px_rgb(16_185_129/0.7)]"><ShieldCheck className="size-6" /></span>
            <div className="leading-tight">
              <div className="text-lg font-bold tracking-tight text-slate-900">{APP_NAME}</div>
              <div className="hidden text-xs text-slate-500 sm:block">{APP_SUBTITLE}</div>
            </div>
          </div>
          <div role="tablist" aria-label="Đổi vai" className="flex rounded-xl bg-slate-100 p-1">
            {roles.map(r => (
              <button key={r} role="tab" type="button" aria-selected={d.role === r} onClick={() => d.setRole(r)}
                className={cx('relative rounded-lg px-3.5 py-1.5 text-sm font-medium transition',
                  d.role === r ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600 hover:text-slate-900',
                  r === 'carrier' && 'border border-dashed border-amber-400')}>
                {ROLE_NAME[r]}
                {needs === r && d.role !== r ? <span aria-label="cần hành động" className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-brand-600 ring-2 ring-slate-100" /> : null}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
            {v ? <span>Giờ mô phỏng: <b className="font-semibold text-slate-800">{fmtTime(v.clockNow)}</b></span> : null}
            <Button className="px-3 py-1.5" disabled={d.busy || !v} onClick={() => d.advance(24)}><FastForward className="size-4" />Tua nhanh +24 giờ</Button>
            <Button variant="ghost" className="px-3 py-1.5" disabled={d.busy} onClick={d.reset}><RotateCcw className="size-4" />Đặt lại</Button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-6">
        <StepperBar current={stepOf(v)} />
        {!ready ? <div className="py-16 text-center text-slate-500">Đang tải…</div> : null}
        {ready ? (
          <div className={cx('grid items-start gap-5', v && 'lg:grid-cols-[minmax(0,1fr)_22rem]')}>
            <main aria-busy={d.busy} className="min-w-0 space-y-4">
              {!v || !ctx ? (
                <>
                  <Notice tone="info">{TEXT.handoffHint}</Notice>
                  <StartCard busy={d.busy} error={d.error} onStart={d.start} />
                </>
              ) : <div key={v.state + ':' + d.role} className="anim-fade"><Screen ctx={ctx} onNew={d.reset} /></div>}
            </main>
            {v ? <Aside v={v} /> : null}
          </div>
        ) : null}
        <footer className="mt-10 pb-8 text-center text-xs text-slate-400">
          <span className="mb-1 block text-sm font-medium text-slate-600">{APP_TAGLINE}</span>
          {TEXT.footer}
        </footer>
      </div>
    </div>
  );
}
