'use client';
import { useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import type { DealResponse } from '../../lib/api-types';
import { money } from '../../lib/client/labels';
import { SimTag, cx } from './ui';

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

/** Nháy nhẹ một dòng khi số dư của nó vừa đổi, để mắt thấy tiền vừa đi đâu. */
function useFlash(value: number) {
  const prev = useRef(value);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (prev.current === value) return;
    prev.current = value;
    setOn(true);
    const t = setTimeout(() => setOn(false), 1800);
    return () => clearTimeout(t);
  }, [value]);
  return on;
}

function Line({ label, value, held = false, note }: { label: string; value: number; held?: boolean; note?: string }) {
  const flash = useFlash(value);
  return (
    <li className={cx('flex items-center justify-between gap-3 border-l-4 px-4 py-3 transition-colors duration-700',
      held ? 'border-vault-500 bg-emerald-50' : 'border-transparent', flash && 'bg-amber-100')}>
      <div className="min-w-0">
        <div className={cx('flex items-center gap-1.5 text-sm', held ? 'font-semibold text-ink-900' : 'text-ink-900/70')}>
          {held ? <Lock className="size-3.5 text-vault-600" /> : null}{label}
        </div>
        {note ? <div className="mt-0.5 text-xs text-ink-900/55">{note}</div> : null}
      </div>
      <div className={cx('font-mono text-[15px] font-bold', held ? 'text-ink-900' : 'text-ink-900/80')}><AnimatedMoney value={value} /></div>
    </li>
  );
}

/** Tiền đang ở đâu: ba dòng sổ cái, dòng giữ hộ nổi bật khi có tiền. */
export function MoneyRail({ v }: { v: DealResponse }) {
  const { buyer, escrow, seller } = v.balances;
  const where = escrow > 0 ? 'Đang được DealMate giữ hộ'
    : v.state === 'RELEASED' ? 'Đã chuyển cho người bán'
    : v.state === 'REFUNDED' ? 'Đã hoàn lại cho người mua'
    : v.state === 'PARTIAL_RELEASE' ? 'Đã chia tiền theo quyết định'
    : v.state === 'CANCELLED' ? 'Giao dịch đã hủy, không có tiền bị giữ'
    : 'Chưa đặt vào giữ hộ';
  return (
    <section className="anim-rise overflow-hidden rounded-lg bg-white ring-1 ring-cream-100">
      <header className="flex items-start justify-between gap-3 border-b border-cream-100 px-4 py-3">
        <div>
          <h2 className="font-display text-lg font-semibold leading-tight tracking-tight text-ink-900">Tiền đang ở đâu</h2>
          <p className="mt-0.5 text-xs text-ink-900/60">{where}</p>
        </div>
        <SimTag>Ví Demo · mô phỏng</SimTag>
      </header>
      <ul className="divide-y divide-cream-100">
        {buyer !== null ? <Line label={v.viewerRole === 'buyer' ? 'Ví của bạn' : 'Ví người mua'} value={buyer} /> : null}
        <Line label="Đang giữ hộ" value={escrow} held={escrow > 0} note={escrow > 0 ? 'Người bán chưa nhận được' : undefined} />
        {seller !== null ? <Line label={v.viewerRole === 'seller' ? 'Ví của bạn' : 'Ví người bán'} value={seller} /> : null}
      </ul>
    </section>
  );
}
