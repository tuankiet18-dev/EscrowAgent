'use client';
import { Check } from 'lucide-react';
import type { DealResponse } from '../../lib/api-types';
import { STEP_NAMES } from '../../lib/client/labels';
import { CarrierAutoplay, ShipmentCard, Timeline, Wallet } from './Aside';
import { cx } from './ui';

/** Tiến độ năm bước kiểu mục lục: vạch trên mỗi bước, bước xong và bước hiện tại đậm. Màn hẹp chỉ hiện "Bước n/5". */
export function StepperBar({ current }: { current: number }) {
  return (
    <nav aria-label="Các bước" className="mb-6">
      <p className="mb-2 text-sm font-semibold text-ink-900 sm:hidden">Bước {current}/5 · {STEP_NAMES[current - 1]}</p>
      <ol className="grid grid-cols-5 gap-2 sm:gap-4">
        {STEP_NAMES.map((name, i) => {
          const n = i + 1;
          const done = n < current;
          const cur = n === current;
          return (
            <li key={name} aria-current={cur ? 'step' : undefined}>
              <span className={cx('block h-1 rounded-full transition-colors duration-500', done ? 'bg-brand-600' : cur ? 'bg-ink-900' : 'bg-cream-100')} />
              <span className={cx('mt-2 hidden items-center gap-1.5 text-[13px] sm:flex', cur ? 'font-semibold text-ink-900' : done ? 'text-ink-900/70' : 'text-ink-900/40')}>
                {done ? <Check className="size-3.5 text-brand-600" /> : <span className="font-mono text-[11px]">0{n}</span>}{name}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function Aside({ v, you }: { v: DealResponse; you?: 'buyer' | 'seller' }) {
  return (
    <aside className="space-y-5">
      <Wallet v={v} />
      {[...v.shipments].reverse().map(s => <ShipmentCard key={s.waybill} s={s} />)}
      <CarrierAutoplay v={v} />
      <Timeline v={v} you={you} />
    </aside>
  );
}
