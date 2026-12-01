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
  { id: 'p1', label: 'Hàng đúng' }, { id: 'p2', label: 'Hàng sai' }, { id: 'p3', label: 'Người bán không đồng ý' },
];

/** Thanh tạo giao dịch ngay trên hero: Tôi là [vai] | dán chat | nút lập hợp đồng. Tạo xong chuyển vào /app. */
export function HeroForm({ id = 'bat-dau', tone = 'paper' }: { id?: string; tone?: 'paper' | 'ink' }) {
  const router = useRouter();
  const [role, setRole] = useState<'buyer' | 'seller'>('buyer');
  const [chat, setChat] = useState('');
  const [focus, setFocus] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ink = tone === 'ink';

  async function go(body: { chat: string; preset?: PresetId }) {
    if (!body.preset && !body.chat.trim()) { setError('Hãy dán đoạn chat mua bán, hoặc xem thử một giao dịch mẫu.'); return; }
    setBusy(true); setError(null);
    try {
      const api = getApi();
      // Có danh tính theo link riêng: vào trang giao dịch với đúng vai đã chọn, rồi mời bên kia
      if (api.parties) {
        const made = await api.createDealAs(body, role);
        if (made) { router.push(`/d/${made.view.dealId}`); return; }
      }
      // Máy chủ chưa hỗ trợ link riêng: chế độ một người xem cả hai bên
      const view = await api.createDeal(body);
      try { sessionStorage.setItem(DEAL_KEY, view.dealId); sessionStorage.setItem(ROLE_KEY, role); } catch { /* bỏ qua */ }
      router.push('/app');
    } catch (e) {
      setError(e instanceof ApiException ? e.message : 'Chưa tạo được giao dịch. Hãy thử lại.');
      setBusy(false);
    }
  }

  const soft = ink ? 'text-slate-300' : 'text-ink-900/65';
  return (
    <form id={id} onSubmit={e => { e.preventDefault(); void go({ chat }); }} className="mx-auto w-full max-w-4xl">
      <div className={cx('flex flex-col gap-0 rounded-lg border md:flex-row md:items-stretch',
        ink ? 'border-white/25 bg-white/[0.04]' : 'border-ink-900/25 bg-white')}>
        <div className={cx('flex items-center gap-4 border-b px-4 py-2.5 md:border-b-0 md:border-r', ink ? 'border-white/20' : 'border-ink-900/15')}>
          <span className={cx('text-sm font-medium', soft)}>Tôi là</span>
          <div role="radiogroup" aria-label="Vai của bạn" className="flex gap-4">
            {([['buyer', 'Người mua'], ['seller', 'Người bán']] as const).map(([r, name]) => (
              <button key={r} type="button" role="radio" aria-checked={role === r} onClick={() => setRole(r)}
                className={cx('border-b-2 py-1 text-sm font-semibold transition',
                  role === r ? (ink ? 'border-coral-400 text-white' : 'border-coral-500 text-ink-900') : cx('border-transparent', soft, ink ? 'hover:text-white' : 'hover:text-ink-900'))}>
                {name}
              </button>
            ))}
          </div>
        </div>
        <label htmlFor={id + '-chat'} className="sr-only">Đoạn chat mua bán</label>
        <textarea id={id + '-chat'} value={chat} rows={focus || chat ? 3 : 1}
          onChange={e => { setChat(e.target.value); setError(null); }} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          maxLength={CHAT_MAX_CHARS} placeholder="Dán đoạn chat với người bán vào đây"
          className={cx('min-h-12 flex-1 resize-none border-0 bg-transparent px-4 py-3 max-md:min-h-[5.25rem] text-[15px] focus:outline-none focus:ring-0',
            ink ? 'text-white placeholder:text-slate-400' : 'text-ink-900 placeholder:text-ink-900/45')} />
        <button type="submit" disabled={busy}
          className={cx('inline-flex min-h-12 items-center justify-center gap-2 px-6 text-sm font-semibold transition active:translate-y-px disabled:opacity-60 max-md:rounded-b-md md:rounded-r-md',
            ink ? 'bg-white text-ink-900 hover:bg-cream-50' : 'bg-ink-900 text-white hover:bg-ink-800')}>
          {busy ? 'Đang tạo giao dịch…' : 'Tạo giao dịch an toàn'}<ArrowRight className="size-4" />
        </button>
      </div>
      <div className={cx('mt-3.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[13px]', soft)}>
        <span>Chưa có chat? Xem thử một giao dịch mẫu:</span>
        {PRESETS.map((p, i) => (
          <span key={p.id} className="inline-flex items-center gap-2">
            {i > 0 ? <span aria-hidden className="opacity-40">·</span> : null}
            <button type="button" disabled={busy} onClick={() => void go({ chat: '', preset: p.id })}
              className={cx('font-medium underline decoration-1 underline-offset-4 transition disabled:opacity-50', ink ? 'text-white hover:decoration-coral-400' : 'text-ink-900 hover:decoration-coral-500')}>
              {p.label}
            </button>
          </span>
        ))}
      </div>
      {error ? <p role="alert" className={cx('mt-3 text-center text-sm font-medium', ink ? 'text-coral-400' : 'text-coral-600')}>{error}</p> : null}
    </form>
  );
}
