'use client';
import type { DealResponse } from '../../lib/api-types';
import { ROLE_NAME, SHIP_TEXT, eventText, fmtTime } from '../../lib/client/labels';
import { SimTag, cx } from './ui';

export { MoneyRail as Wallet } from './MoneyRail';

const MILESTONES = ['created', 'picked', 'delivering', 'delivered'] as const;
const MILESTONE_LABEL = ['Chờ lấy', 'Đã lấy', 'Đang giao', 'Đã giao'];
const BAD = ['lost', 'damaged', 'failed', 'returned_to_sender'];

/** Theo dõi vận đơn: bốn mốc trên một vạch, lịch sử bên dưới, mỗi mốc ghi rõ nguồn mô phỏng. */
export function ShipmentCard({ s, showSource=true }: { showSource?: boolean; s: DealResponse['shipments'][number] }) {
  const reached = MILESTONES.map(m => s.history.some(h => h.status === m));
  const bad = s.history.find(h => ['lost', 'damaged', 'returned_to_sender'].includes(h.status));
  return (
    <section aria-label={`Theo dõi vận đơn ${s.waybill}`} className="anim-rise rounded-lg bg-white ring-1 ring-cream-100">
      <header className="flex items-start justify-between gap-3 border-b border-cream-100 px-4 py-3">
        <div>
          <h2 className="font-display text-lg font-semibold leading-tight tracking-tight text-ink-900">Theo dõi vận đơn</h2>
          <p className="mt-0.5 text-xs text-ink-900/60">{s.leg === 'out' ? 'Chiều giao đi' : 'Chiều trả về'} · mã <b className="font-mono font-semibold text-ink-900">{s.waybill}</b></p>
        </div>
        {showSource && <SimTag />}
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

/** Dòng thời gian dạng trò chuyện: việc của bạn bên phải (xanh), việc của bên kia bên trái, DealMate làm chứng ở giữa. */
export function Timeline({ v, you = 'buyer' }: { v: DealResponse; you?: 'buyer' | 'seller' }) {
  const days = [...v.events];
  return (
    <section className="anim-rise overflow-hidden rounded-lg bg-white ring-1 ring-cream-100">
      <header className="border-b border-cream-100 px-4 py-3">
        <h2 className="font-display text-lg font-semibold leading-tight tracking-tight text-ink-900">Diễn biến giao dịch</h2>
        <p className="mt-0.5 text-xs text-ink-900/60">DealMate ghi lại mọi bước để cả hai bên cùng thấy.</p>
      </header>
      <ol className="flex max-h-[26rem] flex-col gap-2 overflow-auto bg-cream-50 px-3 py-4 text-[14px] leading-snug">
        {days.map((e, i) => {
          const mine = e.actor === you;
          const witness = e.actor !== 'buyer' && e.actor !== 'seller';
          const text = eventText(e, v);
          return (
            <li key={i} className={cx('flex flex-col', witness ? 'items-center' : mine ? 'items-end' : 'items-start')}>
              <div className={cx('max-w-[88%] px-3.5 py-2',
                witness ? 'rounded-2xl bg-brand-50 text-center text-brand-900'
                  : mine ? 'rounded-2xl rounded-br-md bg-brand-600 text-white' : 'rounded-2xl rounded-bl-md bg-white text-ink-900 ring-1 ring-cream-100')}>
                {text}
              </div>
              <time className="mt-0.5 px-1 font-mono text-[11px] text-ink-900/45">
                {witness ? ROLE_NAME[e.actor] : mine ? 'Bạn' : ROLE_NAME[e.actor]} lúc {fmtTime(e.at)}{e.source === 'simulated' ? ' (mô phỏng)' : ''}
              </time>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
