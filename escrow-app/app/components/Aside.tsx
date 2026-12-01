'use client';
import type { DealResponse } from '../../lib/api-types';
import { ROLE_NAME, SHIP_TEXT, eventText, fmtTime } from '../../lib/client/labels';
import { useEffect, useMemo } from 'react';
import { activeShipment } from '../../lib/client/labels';
import { getApi, type Api } from '../../lib/client/api';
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
          <h2 className="font-display text-lg font-semibold leading-tight tracking-tight text-ink-900">Theo dõi vận đơn</h2>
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
                witness ? 'rounded-2xl bg-ink-900 text-center text-slate-100'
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


/** Bước kế tiếp của vận đơn đang chạy, theo thứ tự: đã lấy, đang giao, giao xong. */
const NEXT_STEP = { created: 'picked', picked: 'delivering', delivering: 'delivered' } as const;
/** Mỗi mốc cách nhau vài giây để người dùng còn kịp nhìn thấy từng trạng thái. */
export const AUTO_CARRIER_GAP_MS = 3500;
const LEASE_MS = 3000;

/** Mô phỏng đơn vị vận chuyển: khi có vận đơn đang chạy, trang đang mở tự gọi cổng webhook công khai theo từng mốc.
 *  Không cần mã nhân viên, không cần chế độ giám khảo. Sự cố (mất, hỏng, trả về) vẫn do màn mô phỏng bấm tay.
 *  Tắt bằng NEXT_PUBLIC_AUTO_CARRIER=0. Hai trang cùng mở: bên nào gửi trước thì bên kia bỏ qua (khóa tạm trong localStorage). */
export function CarrierAutoplay({ v, api: given, gapMs = AUTO_CARRIER_GAP_MS }: { v: DealResponse; api?: Pick<Api, 'carrierPing'>; gapMs?: number }) {
  const api = useMemo(() => given ?? getApi(), [given]);
  const sp = activeShipment(v);
  const enabled = process.env.NEXT_PUBLIC_AUTO_CARRIER !== '0';
  const waybill = sp?.waybill;
  const status = sp?.status as keyof typeof NEXT_STEP | undefined;
  useEffect(() => {
    if (!enabled || !waybill || !status || !(status in NEXT_STEP)) return;
    const next = NEXT_STEP[status];
    const timer = setTimeout(() => {
      const key = `dealmate-carrier-${waybill}-${next}`;
      try {
        const at = Number(localStorage.getItem(key) ?? 0);
        if (Date.now() - at < LEASE_MS) return;
        localStorage.setItem(key, String(Date.now()));
      } catch { /* không có bộ nhớ thì cứ gửi, máy chủ chống trùng */ }
      void api.carrierPing({ waybill, status: next }).catch(() => { /* trang đã mở lại sẽ thử tiếp ở lần cập nhật sau */ });
    }, gapMs);
    return () => clearTimeout(timer);
  }, [api, enabled, waybill, status, gapMs]);
  if (!enabled || !sp) return null;
  return (
    <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
      <b className="font-semibold">MÔ PHỎNG</b> · Đơn vị vận chuyển tự gửi trạng thái cho vận đơn {sp.waybill} sau vài giây. Ngoài đời bước này mất vài ngày.
    </div>
  );
}
