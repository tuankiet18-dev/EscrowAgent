'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import type { PresetId } from '../../../lib/api-types';
import { CHAT_MAX_CHARS } from '../../../lib/config';
import { ApiException, getApi } from '../../../lib/client/api';
import { useJudge } from '../../../lib/client/judge';
import { useAccount } from '../../../lib/client/useAccount';
import { cx } from '../ui';

export const DEAL_KEY = 'dealmate-deal-id';
export const ROLE_KEY = 'dealmate-role';
const DRAFT_KEY = 'dealmate-draft';
/** Bản dự thi bắt buộc đăng nhập để tạo giao dịch (NEXT_PUBLIC_REQUIRE_LOGIN=1, cùng REQUIRE_LOGIN ở máy chủ). */
const REQUIRE_LOGIN = process.env.NEXT_PUBLIC_REQUIRE_LOGIN === '1';

const PRESETS: { id: PresetId; label: string }[] = [
  { id: 'p1', label: 'Hàng đúng' }, { id: 'p2', label: 'Hàng sai' }, { id: 'p3', label: 'Người bán không đồng ý' },
];

/** Khung tạo giao dịch: chọn vai, dán chat, tạo. Tạo xong vào trang giao dịch với đúng vai đã chọn. */
export function HeroForm({ id = 'bat-dau', tone = 'light' }: { id?: string; tone?: 'light' | 'ink' }) {
  const router = useRouter();
  const [role, setRole] = useState<'buyer' | 'seller'>('buyer');
  const [chat, setChat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ink = tone === 'ink';
  const judge = useJudge();
  const { enabled, account, ready } = useAccount();
  const needLogin = REQUIRE_LOGIN && enabled && ready && !account;

  // Đăng nhập xong quay lại, giữ nguyên đoạn chat và vai đã chọn
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      sessionStorage.removeItem(DRAFT_KEY);
      const d = JSON.parse(raw) as { chat?: string; role?: 'buyer' | 'seller' };
      if (d.chat) setChat(d.chat);
      if (d.role === 'buyer' || d.role === 'seller') setRole(d.role);
    } catch { /* bỏ qua */ }
  }, []);

  function toLogin() {
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ chat, role })); } catch { /* bỏ qua */ }
    router.push('/dang-nhap?next=' + encodeURIComponent('/#' + id));
  }

  async function go(body: { chat: string; preset?: PresetId }) {
    if (!body.preset && !body.chat.trim()) { setError(judge ? 'Hãy dán đoạn chat mua bán, hoặc chọn một giao dịch mẫu.' : 'Hãy dán đoạn chat mua bán.'); return; }
    if (needLogin) { toLogin(); return; }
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
      if (e instanceof ApiException && e.status === 401) { toLogin(); return; }
      setError(e instanceof ApiException ? e.message : 'Chưa tạo được giao dịch. Hãy thử lại.');
      setBusy(false);
    }
  }

  const soft = ink ? 'text-slate-300' : 'text-ink-900/65';
  return (
    <form id={id} onSubmit={e => { e.preventDefault(); void go({ chat }); }}
      className={cx('w-full rounded-xl p-4 sm:p-5', ink ? 'bg-white/[0.07] ring-1 ring-white/15' : 'bg-white ring-1 ring-cream-100')}>
      <div className="flex flex-wrap items-center gap-3">
        <span className={cx('text-sm font-medium', soft)}>Tôi là</span>
        <div role="radiogroup" aria-label="Vai của bạn" className={cx('inline-flex rounded-full p-1', ink ? 'bg-white/10' : 'bg-cream-50')}>
          {([['buyer', 'Người mua'], ['seller', 'Người bán']] as const).map(([r, name]) => (
            <button key={r} type="button" role="radio" aria-checked={role === r} onClick={() => setRole(r)}
              className={cx('rounded-full px-4 py-1.5 text-sm font-semibold transition',
                role === r ? (ink ? 'bg-white text-ink-900' : 'bg-ink-900 text-white') : cx(soft, ink ? 'hover:text-white' : 'hover:text-ink-900'))}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <label htmlFor={id + '-chat'} className="sr-only">Đoạn chat mua bán</label>
      <textarea id={id + '-chat'} value={chat} rows={3} maxLength={CHAT_MAX_CHARS}
        onChange={e => { setChat(e.target.value); setError(null); }}
        placeholder="Dán đoạn chat với người bán vào đây"
        className={cx('mt-3 w-full resize-none rounded-lg border-0 px-3.5 py-3 text-[15px] ring-1 focus:ring-2 focus:ring-brand-500',
          ink ? 'bg-ink-950/60 text-white ring-white/20 placeholder:text-slate-400' : 'bg-cream-50 text-ink-900 ring-cream-100 placeholder:text-ink-900/45')} />
      <button type="submit" disabled={busy}
        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-3 text-[15px] font-semibold text-white transition hover:bg-brand-700 active:translate-y-px disabled:opacity-60">
        {busy ? 'Đang tạo giao dịch…' : needLogin ? 'Đăng nhập để tạo giao dịch' : 'Tạo giao dịch an toàn'}<ArrowRight className="size-4" />
      </button>
      {judge ? (
        <div className={cx('mt-3.5 flex flex-wrap items-center gap-x-1 gap-y-1 text-[13px]', soft)}>
          <span className="mr-1">Chế độ giám khảo, giao dịch mẫu:</span>
          {PRESETS.map(p => (
            <button key={p.id} type="button" disabled={busy} onClick={() => void go({ chat: '', preset: p.id })}
              className={cx('rounded-full px-2.5 py-1 font-medium underline decoration-1 underline-offset-4 transition disabled:opacity-50', ink ? 'text-white hover:bg-white/10' : 'text-ink-900 hover:bg-cream-50')}>
              {p.label}
            </button>
          ))}
        </div>
      ) : null}
      {error ? <p role="alert" className={cx('mt-3 text-sm font-medium', ink ? 'text-coral-400' : 'text-coral-600')}>{error}</p> : null}
    </form>
  );
}
