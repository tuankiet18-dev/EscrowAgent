'use client';
import { Check, History, ShieldCheck } from 'lucide-react';
import type { DealResponse } from '../../lib/api-types';
import { ROLE_NAME, SHIP_TEXT, eventText, fmtTime, money } from '../../lib/client/labels';
import { Badge, Card, SimTag, cx } from './ui';

/** Ví Demo: ba ô tiền luôn hiện từ bước 3; ô "Đang giữ hộ" nổi bật. */
export function Wallet({ v }: { v: DealResponse }) {
  const cells = [
    { label: 'Bên mua', n: v.balances.buyer, hold: false },
    { label: 'Đang giữ hộ', n: v.balances.escrow, hold: true },
    { label: 'Bên bán', n: v.balances.seller, hold: false },
  ];
  return (
    <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-brand-900 via-brand-700 to-brand-600 p-5 text-white shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium uppercase tracking-wide text-blue-200">Ví Demo</div>
          <h2 className="mt-1 text-lg font-semibold leading-snug">{v.product}</h2>
          <p className="text-sm text-blue-100">Giá {v.price ? money(v.price) : '–'} · phí 0đ (bản demo)</p>
        </div>
        <ShieldCheck className="size-6 shrink-0 text-blue-200" />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {cells.map(c => (
          <div key={c.label} className={cx('rounded-xl px-2.5 py-2.5', c.hold ? 'bg-white text-brand-900 shadow-sm' : 'bg-white/10 ring-1 ring-white/20')}>
            <div className={cx('text-[11px]', c.hold ? 'text-slate-500' : 'text-blue-100')}>{c.label}</div>
            <div className="text-[13px] font-bold tabular-nums sm:text-sm">{money(c.n)}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

const MILESTONES = ['created', 'picked', 'delivering', 'delivered'] as const;
const MILESTONE_LABEL = ['Chờ lấy', 'Đã lấy', 'Đang giao', 'Đã giao'];
const BAD = ['lost', 'damaged', 'failed', 'returned_to_sender'];

/** Thẻ "Theo dõi vận đơn": cho cả ba vai, mỗi mốc ghi rõ nguồn mô phỏng. */
export function ShipmentCard({ s }: { s: DealResponse['shipments'][number] }) {
  const reached = MILESTONES.map(m => s.history.some(h => h.status === m));
  const bad = s.history.find(h => ['lost', 'damaged', 'returned_to_sender'].includes(h.status));
  return (
    <section aria-label={`Theo dõi vận đơn ${s.waybill}`} className="rounded-2xl bg-white p-5 shadow-soft ring-1 ring-slate-200/80">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold tracking-tight">Theo dõi vận đơn</h2>
        <Badge tone={s.leg === 'out' ? 'info' : 'warn'}>{s.leg === 'out' ? 'Giao đi' : 'Trả về'}</Badge>
      </div>
      <div className="mt-1 flex justify-between text-sm"><span className="text-slate-500">Mã vận đơn</span><b>{s.waybill}</b></div>
      <div className="mt-4 flex items-center">
        {MILESTONES.map((m, i) => (
          <div key={m} className={cx('flex items-center', i > 0 && 'flex-1')}>
            {i > 0 ? <div className={cx('h-0.5 flex-1', reached[i] ? 'bg-brand-600' : 'bg-slate-200')} /> : null}
            <div className={cx('grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold',
              reached[i] ? 'bg-brand-600 text-white' : bad && i === 3 ? 'bg-rose-500 text-white' : 'bg-slate-200 text-slate-500')}>
              {reached[i] ? <Check className="size-3.5" /> : i + 1}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">{MILESTONE_LABEL.map(l => <span key={l}>{l}</span>)}</div>
      <ul className="mt-3 divide-y divide-slate-100 text-sm">
        {[...s.history].reverse().map((h, i) => (
          <li key={i} className="flex items-center justify-between gap-2 py-1.5">
            <span className={BAD.includes(h.status) ? 'font-medium text-rose-700' : 'text-slate-800'}>{SHIP_TEXT[h.status]}</span>
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <time>{fmtTime(h.at)}</time>
              {h.status === 'created' ? null : <SimTag />}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Timeline({ v }: { v: DealResponse }) {
  return (
    <Card title="Dòng thời gian" icon={<History className="size-5" />} className="p-5 sm:p-5">
      <ul className="max-h-80 space-y-3 overflow-auto pr-1 text-sm">
        {[...v.events].reverse().map((e, i) => (
          <li key={i} className="relative border-l-2 border-slate-200 pl-4">
            <span className="absolute -left-[5px] top-1.5 size-2 rounded-full bg-brand-600" />
            <div className="text-xs text-slate-400"><time>{fmtTime(e.at)}</time> · {ROLE_NAME[e.actor]}</div>
            <div className="text-slate-800">{eventText(e, v)} {e.source === 'simulated' ? <SimTag>nguồn: mô phỏng</SimTag> : null}</div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
