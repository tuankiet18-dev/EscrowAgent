'use client';
import { Check } from 'lucide-react';
import type { DealResponse } from '../../lib/api-types';
import { STEP_NAMES } from '../../lib/client/labels';
import { ShipmentCard, Timeline, Wallet } from './Aside';
import { cx } from './ui';

/** Thanh 5 bước luôn hiện: bước hiện tại tô màu, bước đã qua có dấu ✓. Màn hình hẹp chỉ hiện tên bước hiện tại. */
export function StepperBar({ current }: { current: number }) {
  return (
    <nav aria-label="Các bước" className="mb-6 rounded-2xl bg-white/90 px-4 py-3 shadow-soft ring-1 ring-slate-200/70 backdrop-blur">
      <ol className="flex items-center">
        {STEP_NAMES.map((name, i) => {
          const n = i + 1;
          const done = n < current;
          const cur = n === current;
          return (
            <li key={name} aria-current={cur ? 'step' : undefined} className={cx('flex items-center', i > 0 && 'flex-1')}>
              {i > 0 ? (
                <span className="relative mx-2 h-1 flex-1 overflow-hidden rounded bg-slate-200">
                  <span className={cx('absolute inset-y-0 left-0 rounded bg-gradient-to-r from-brand-600 to-vault-500 transition-[width] duration-700 ease-out', done || cur ? 'w-full' : 'w-0')} />
                </span>
              ) : null}
              <span className="flex items-center gap-2">
                <span className={cx('grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold',
                  done ? 'anim-pop bg-vault-500 text-white' : cur ? 'anim-ring bg-brand-600 text-white ring-4 ring-brand-100' : 'bg-slate-200 text-slate-500')}>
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
