'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import type { PresetId } from '../../../lib/api-types';
import { CHAT_MAX_CHARS } from '../../../lib/config';
import { ApiException, getApi } from '../../../lib/client/api';
import { cx } from '../ui';

export const DEAL_KEY = 'dealmate-deal-id';
export const ROLE_KEY = 'dealmate-role';

const PRESETS: { id: PresetId; label: string }[] = [
  { id: 'p1', label: 'Giao đúng hàng' }, { id: 'p2', label: 'Giao sai pin / IMEI' }, { id: 'p3', label: 'Bên bán từ chối ký quỹ' },
];

/** Thanh tạo giao dịch ngay trên hero: Tôi là [vai] + ô dán chat + nút lập hợp đồng. Tạo xong chuyển vào /app. */
export function HeroForm({ id = 'bat-dau', dark = true }: { id?: string; dark?: boolean }) {
  const router = useRouter();
  const [role, setRole] = useState<'buyer' | 'seller'>('buyer');
  const [chat, setChat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go(body: { chat: string; preset?: PresetId }) {
    if (!body.preset && !body.chat.trim()) { setError('Hãy dán đoạn chat mua bán, hoặc thử nhanh bằng một kịch bản mẫu.'); return; }
    setBusy(true); setError(null);
    try {
      const view = await getApi().createDeal(body);
      try { sessionStorage.setItem(DEAL_KEY, view.dealId); sessionStorage.setItem(ROLE_KEY, role); } catch { /* bỏ qua */ }
      router.push('/app');
    } catch (e) {
      setError(e instanceof ApiException ? e.message : 'Chưa tạo được giao dịch. Hãy thử lại.');
      setBusy(false);
    }
  }

  const label = dark ? 'text-slate-300' : 'text-ink-900/70';
  return (
    <form id={id} onSubmit={e => { e.preventDefault(); void go({ chat }); }}
      className={cx('rounded-xl p-4 sm:p-5', dark ? 'bg-white/[0.06] ring-1 ring-white/15' : 'bg-white ring-1 ring-ink-900/10')}>
      <div className="flex flex-wrap items-center gap-3">
        <span className={cx('text-sm font-medium', label)}>Tôi là</span>
        <div role="radiogroup" aria-label="Vai của bạn" className={cx('flex rounded-lg p-1', dark ? 'bg-white/10' : 'bg-cream-100')}>
          {([['buyer', 'Bên mua'], ['seller', 'Bên bán']] as const).map(([r, name]) => (
            <button key={r} type="button" role="radio" aria-checked={role === r} onClick={() => setRole(r)}
              className={cx('rounded-md px-3.5 py-1.5 text-sm font-semibold transition',
                role === r ? 'bg-white text-ink-900' : dark ? 'text-slate-200 hover:text-white' : 'text-ink-900/70 hover:text-ink-900')}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <label htmlFor={id + '-chat'} className="sr-only">Đoạn chat mua bán</label>
      <textarea id={id + '-chat'} value={chat} onChange={e => { setChat(e.target.value); setError(null); }} maxLength={CHAT_MAX_CHARS} rows={3}
        placeholder="Dán đoạn chat Zalo hoặc Facebook vào đây"
        className={cx('mt-3 w-full resize-y rounded-lg border-0 px-3.5 py-3 text-[15px] ring-1 focus:ring-2 focus:ring-coral-500',
          dark ? 'bg-ink-950/60 text-white ring-white/20 placeholder:text-slate-400' : 'bg-cream-50 text-ink-900 ring-ink-900/15 placeholder:text-ink-900/45')} />
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="submit" disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg bg-coral-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-coral-600 active:translate-y-px disabled:opacity-60">
          {busy ? 'Đang lập hợp đồng…' : 'Lập hợp đồng ký quỹ'}<ArrowRight className="size-4" />
        </button>
        <span className={cx('text-xs', label)}>Chưa có chat? Thử nhanh:</span>
        <span className="flex flex-wrap gap-1.5">
          {PRESETS.map(p => (
            <button key={p.id} type="button" disabled={busy} onClick={() => void go({ chat: '', preset: p.id })}
              className={cx('rounded-full px-3 py-1 text-xs font-medium ring-1 transition disabled:opacity-50',
                dark ? 'text-slate-100 ring-white/25 hover:bg-white/10' : 'text-ink-900 ring-ink-900/20 hover:bg-cream-100')}>
              {p.label}
            </button>
          ))}
        </span>
      </div>
      {error ? <p role="alert" className={cx('mt-3 text-sm', dark ? 'text-coral-400' : 'text-coral-600')}>{error}</p> : null}
    </form>
  );
}
