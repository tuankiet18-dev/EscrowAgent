'use client';
import { Check } from 'lucide-react';
import type { DealResponse } from '../../lib/api-types';
import { STEP_NAMES } from '../../lib/client/labels';
import { ShipmentCard, Timeline, Wallet } from './Aside';
import { cx } from './ui';

/** Thanh 5 bước luôn hiện: bước hiện tại tô màu, bước đã qua có dấu ✓. Màn hình hẹp chỉ hiện tên bước hiện tại. */
export function StepperBar({ current }: { current: number }) {
  return (
    <nav aria-label="Các bước" className="mb-6 rounded-2xl bg-white px-4 py-3 shadow-soft ring-1 ring-slate-200/80">
      <ol className="flex items-center">
        {STEP_NAMES.map((name, i) => {
          const n = i + 1;
          const done = n < current;
          const cur = n === current;
          return (
            <li key={name} aria-current={cur ? 'step' : undefined} className={cx('flex items-center', i > 0 && 'flex-1')}>
              {i > 0 ? <span className={cx('mx-2 h-0.5 flex-1 rounded', done || cur ? 'bg-brand-600' : 'bg-slate-200')} /> : null}
              <span className="flex items-center gap-2">
                <span className={cx('grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold',
                  done ? 'bg-emerald-500 text-white' : cur ? 'bg-brand-600 text-white ring-4 ring-brand-100' : 'bg-slate-200 text-slate-500')}>
                  {done ? <Check className="size-4" /> : n}
                </span>
                <span className={cx('text-sm', cur ? 'font-semibold text-slate-900' : 'hidden text-slate-500 lg:inline')}>{name}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function Aside({ v }: { v: DealResponse }) {
  return (
    <aside className="space-y-4">
      <Wallet v={v} />
      {[...v.shipments].reverse().map(s => <ShipmentCard key={s.waybill} s={s} />)}
      <Timeline v={v} />
    </aside>
  );
}
