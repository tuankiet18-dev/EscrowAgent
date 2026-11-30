'use client';
import type { DealResponse } from '../../lib/api-types';
import { STEP_NAMES } from '../../lib/client/labels';
import { ShipmentCard, Timeline, Wallet } from './Aside';

/** Thanh 5 bước luôn hiện: bước hiện tại tô màu, bước đã qua có dấu ✓. */
export function StepperBar({ current }: { current: number }) {
  return (
    <nav className="stepper" aria-label="Các bước">
      {STEP_NAMES.map((name, i) => {
        const n = i + 1;
        return (
          <span key={name} className={`step ${n < current ? 'done' : ''} ${n === current ? 'cur' : ''}`} aria-current={n === current ? 'step' : undefined}>
            {n < current ? '✓ ' : `${n} `}{name}
          </span>
        );
      })}
    </nav>
  );
}

export function Aside({ v }: { v: DealResponse }) {
  return (
    <aside>
      <Wallet v={v} />
      {[...v.shipments].reverse().map(s => <ShipmentCard key={s.waybill} s={s} />)}
      <Timeline v={v} />
    </aside>
  );
}
