'use client';
import { useEffect, useRef, useState } from 'react';
import { Lock, ShieldCheck, Store, UserRound } from 'lucide-react';
import type { DealResponse } from '../../lib/api-types';
import { money } from '../../lib/client/labels';
import { cx } from './ui';

type Node = 'buyer' | 'vault' | 'seller';
type Flow = { from: Node; to: Node; id: number } | null;

/** Số đếm tăng giảm mượt. Bản chữ thật nằm trong sr-only để trình đọc màn hình và test luôn thấy giá trị cuối. */
export function AnimatedMoney({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || from.current === value || typeof requestAnimationFrame !== 'function') { from.current = value; setShown(value); return; }
    const start = from.current, t0 = performance.now(), dur = 900;
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(start + (value - start) * eased));
      if (k < 1) raf = requestAnimationFrame(tick); else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); from.current = value; };
  }, [value]);
  return (
    <>
      <span aria-hidden className={cx('tnum', className)}>{money(shown)}</span>
      <span className="sr-only">{money(value)}</span>
    </>
  );
}

const X: Record<Node, number> = { buyer: 44, vault: 160, seller: 276 };

function pathOf(f: NonNullable<Flow>) {
  const a = X[f.from] + (X[f.to] > X[f.from] ? 24 : -24), b = X[f.to] + (X[f.to] > X[f.from] ? -24 : 24);
  return `M${a},48 L${b},48`;
}

/** Ví Demo dạng đường ray: ví mua, két giữ hộ, ví bán. Khi số dư đổi, hạt sáng chạy đúng chiều tiền đi. */
export function MoneyRail({ v }: { v: DealResponse }) {
  const { buyer, escrow, seller } = v.balances;
  const prev = useRef({ buyer, escrow, seller });
  const [flow, setFlow] = useState<Flow>(null);
  useEffect(() => {
    const p = prev.current;
    const de = escrow - p.escrow, db = buyer - p.buyer, ds = seller - p.seller;
    prev.current = { buyer, escrow, seller };
    let next: Flow = null;
    if (de > 0) next = { from: 'buyer', to: 'vault', id: Date.now() };
    else if (de < 0 && ds > 0) next = { from: 'vault', to: 'seller', id: Date.now() };
    else if (de < 0 && db > 0) next = { from: 'vault', to: 'buyer', id: Date.now() };
    if (!next) return;
    setFlow(next);
    const t = setTimeout(() => setFlow(null), 2200);
    return () => clearTimeout(t);
  }, [buyer, escrow, seller]);

  const held = escrow > 0;
  const nodes: { key: Node; label: string; n: number; icon: typeof Lock }[] = [
    { key: 'buyer', label: 'Bên mua', n: buyer, icon: UserRound },
    { key: 'vault', label: 'Đang giữ hộ', n: escrow, icon: Lock },
    { key: 'seller', label: 'Bên bán', n: seller, icon: Store },
  ];
  return (
    <section className="anim-rise relative overflow-hidden rounded-2xl bg-gradient-to-br from-ink-950 via-ink-900 to-ink-800 p-5 text-white shadow-soft ring-1 ring-white/10">
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-brand-500/25 blur-3xl" />
      <div aria-hidden className={cx('pointer-events-none absolute -bottom-20 left-1/3 size-56 rounded-full blur-3xl transition-opacity duration-700', held ? 'bg-vault-500/25 opacity-100' : 'opacity-0')} />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-300">Ví Demo · mô phỏng</div>
          <h2 className="mt-1 text-lg font-semibold leading-snug">{v.product}</h2>
          <p className="text-sm text-slate-300">Giá {v.price ? money(v.price) : '–'} · phí 0đ (bản demo)</p>
        </div>
        <ShieldCheck className={cx('size-6 shrink-0 transition-colors duration-500', held ? 'text-vault-400' : 'text-slate-400')} />
      </div>

      <svg viewBox="0 0 320 96" role="img" aria-label="Đường đi của tiền: ví bên mua, két giữ hộ, ví bên bán" className="relative mt-4 w-full">
        <path d="M68,48 L136,48 M184,48 L252,48" stroke="rgb(148 163 184 / 0.35)" strokeWidth="2" strokeLinecap="round" fill="none" />
        {flow ? (
          <g key={flow.id}>
            <path d={pathOf(flow)} stroke="rgb(52 211 153)" strokeWidth="2.5" strokeLinecap="round" fill="none" className="flow-line" />
            {[0, 0.25, 0.5, 0.75].map(d => (
              <circle key={d} r="4.5" fill="#fbbf24" stroke="#fff" strokeWidth="1.2">
                <animateMotion dur="1.1s" begin={`${d}s`} repeatCount="2" path={pathOf(flow)} />
              </circle>
            ))}
          </g>
        ) : null}
        {nodes.map(nd => {
          const active = flow && (flow.from === nd.key || flow.to === nd.key);
          const vault = nd.key === 'vault';
          const lit = vault && held;
          return (
            <g key={nd.key} transform={`translate(${X[nd.key]},48)`}>
              {(active || lit) ? <circle r="31" fill={lit ? 'rgb(16 185 129 / 0.18)' : 'rgb(37 99 235 / 0.2)'} /> : null}
              <circle r="24" fill={vault ? (lit ? 'rgb(16 185 129 / 0.25)' : 'rgb(255 255 255 / 0.08)') : 'rgb(255 255 255 / 0.1)'}
                stroke={lit ? 'rgb(52 211 153)' : 'rgb(255 255 255 / 0.3)'} strokeWidth="1.5" />
              <foreignObject x="-11" y="-11" width="22" height="22">
                <nd.icon className={cx('size-[22px]', lit ? 'text-vault-400' : 'text-slate-200')} />
              </foreignObject>
            </g>
          );
        })}
      </svg>

      <div className="relative mt-1 grid grid-cols-3 gap-2">
        {nodes.map(nd => (
          <div key={nd.key} className={cx('rounded-xl px-2 py-2.5 transition-colors duration-500',
            nd.key === 'vault' ? (held ? 'bg-white text-ink-900 shadow-glow' : 'bg-white/90 text-ink-900') : 'bg-white/10 ring-1 ring-white/15')}>
            <div className={cx('text-[11px]', nd.key === 'vault' ? 'text-slate-500' : 'text-slate-300')}>{nd.label}</div>
            <div className="text-[12px] font-bold tracking-tight sm:text-[13px]"><AnimatedMoney value={nd.n} /></div>
          </div>
        ))}
      </div>
    </section>
  );
}
