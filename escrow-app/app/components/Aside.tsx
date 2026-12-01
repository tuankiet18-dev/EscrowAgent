'use client';
import type { DealResponse } from '../../lib/api-types';
import { ROLE_NAME, SHIP_TEXT, eventText, fmtTime } from '../../lib/client/labels';
import { SimTag, cx } from './ui';

export { MoneyRail as Wallet } from './MoneyRail';

const MILESTONES = ['created', 'picked', 'delivering', 'delivered'] as const;
const MILESTONE_LABEL = ['Chờ lấy', 'Đã lấy', 'Đang giao', 'Đã giao'];
const BAD = ['lost', 'damaged', 'failed', 'returned_to_sender'];

/** Theo dõi vận đơn: bốn mốc trên một vạch, lịch sử bên dưới, mỗi mốc ghi rõ nguồn mô phỏng. */
export function ShipmentCard({ s }: { s: DealResponse['shipments'][number] }) {
  const reached = MILESTONES.map(m => s.history.some(h => h.status === m));
  const bad = s.history.find(h => ['lost', 'damaged', 'returned_to_sender'].includes(h.status));
  return (
    <section aria-label={`Theo dõi vận đơn ${s.waybill}`} className="anim-rise rounded-lg bg-white ring-1 ring-cream-100">
      <header className="flex items-start justify-between gap-3 border-b border-cream-100 px-4 py-3">
        <div>
          <h2 className="font-serif text-lg font-semibold leading-tight tracking-tight text-ink-900">Theo dõi vận đơn</h2>
          <p className="mt-0.5 text-xs text-ink-900/60">{s.leg === 'out' ? 'Chiều giao đi' : 'Chiều trả về'} · mã <b className="font-mono font-semibold text-ink-900">{s.waybill}</b></p>
        </div>
        <SimTag />
      </header>
      <div className="px-4 pt-4">
        <ol className="grid grid-cols-4 gap-1.5">
          {MILESTONES.map((m, i) => (
            <li key={m}>
              <span className={cx('block h-1 rounded-full', reached[i] ? 'bg-brand-600' : bad && i === 3 ? 'bg-coral-500' : 'bg-cream-100')} />
              <span className={cx('mt-1.5 block text-[11px]', reached[i] ? 'font-semibold text-ink-900' : 'text-ink-900/45')}>{MILESTONE_LABEL[i]}</span>
            </li>
          ))}
        </ol>
      </div>
      <ul className="mt-3 divide-y divide-cream-100 px-4 pb-2 text-sm">
        {[...s.history].reverse().map((h, i) => (
          <li key={i} className="flex items-center justify-between gap-2 py-2">
            <span className={BAD.includes(h.status) ? 'font-medium text-coral-600' : 'text-ink-900'}>{SHIP_TEXT[h.status]}</span>
            <time className="font-mono text-xs text-ink-900/50">{fmtTime(h.at)}</time>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Dòng thời gian: mỗi dòng một sự kiện, giờ ở cột trái như sổ ghi chép. */
export function Timeline({ v }: { v: DealResponse }) {
  return (
    <section className="anim-rise rounded-lg bg-white ring-1 ring-cream-100">
      <header className="border-b border-cream-100 px-4 py-3">
        <h2 className="font-serif text-lg font-semibold leading-tight tracking-tight text-ink-900">Dòng thời gian</h2>
      </header>
      <ul className="max-h-80 divide-y divide-cream-100 overflow-auto px-4 text-sm">
        {[...v.events].reverse().map((e, i) => (
          <li key={i} className="grid grid-cols-[4.2rem_1fr] gap-3 py-2.5">
            <time className="pt-0.5 font-mono text-[11px] leading-snug text-ink-900/50">{fmtTime(e.at)}</time>
            <div>
              <div className="text-ink-900">{eventText(e, v)}</div>
              <div className="mt-0.5 text-xs text-ink-900/55">{ROLE_NAME[e.actor]}{e.source === 'simulated' ? ' · mô phỏng' : ''}</div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
