'use client';
import { APP_NAME, APP_SUBTITLE, APP_TAGLINE } from '../../lib/config';
import { ROLE_NAME, TEXT, fmtTime, isFinal, needsRole, stepOf } from '../../lib/client/labels';
import { Notice } from './Common';
import { Aside, StepperBar } from './Chrome';
import { ArbiterCard, CarrierPanel, DisputeCard, DiscountCard, InspectCard, ResultCard, ReturnDeliveredCard, ReturningCard, ShipCard, WaitingCarrierCard } from './Steps45';
import { FundCard, StartCard, TermsCard } from './Steps123';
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
    <div className="wrap">
      <header className="top">
        <div className="brand"><b>{APP_NAME}</b><span>{APP_SUBTITLE}</span></div>
        <div className="roles" role="tablist" aria-label="Đổi vai">
          {roles.map(r => (
            <button key={r} role="tab" aria-selected={d.role === r} onClick={() => d.setRole(r)}
              className={`role ${d.role === r ? 'on' : ''} ${r === 'carrier' ? 'sim' : ''}`}>
              {ROLE_NAME[r]}
              {needs === r && d.role !== r ? <span className="dot" aria-label="cần hành động" /> : null}
            </button>
          ))}
        </div>
        <div className="clock">
          {v ? <>Giờ mô phỏng: <b>{fmtTime(v.clockNow)}</b></> : null}
          <button disabled={d.busy || !v} onClick={() => d.advance(24)}>Tua nhanh +24 giờ</button>
          <button className="ghost" disabled={d.busy} onClick={d.reset}>Đặt lại</button>
        </div>
      </header>
      <div className="demo-banner">{TEXT.demoBanner}</div>
      <StepperBar current={stepOf(v)} />
      {!ready ? <div className="loading">Đang tải…</div> : null}
      {ready ? (
        <div className="grid">
          <main>
            {!v || !ctx ? (
              <>
                <Notice tone="info">{TEXT.handoffHint}</Notice>
                <StartCard busy={d.busy} error={d.error} onStart={d.start} />
              </>
            ) : <Screen ctx={ctx} onNew={d.reset} />}
          </main>
          {v ? <Aside v={v} /> : null}
        </div>
      ) : null}
      <footer className="foot"><span className="tag">{APP_TAGLINE}</span>{TEXT.footer}</footer>
    </div>
  );
}
