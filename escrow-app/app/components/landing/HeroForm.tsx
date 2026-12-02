'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import type { DealResponse, PresetId } from '../../../lib/api-types';
import { CHAT_MAX_CHARS } from '../../../lib/config';
import { ApiException, getApi } from '../../../lib/client/api';
import { RiskSignals } from '../Steps123';
import { useJudge } from '../../../lib/client/judge';
import { useAccount } from '../../../lib/client/useAccount';
import { money, TERM_LABEL } from '../../../lib/client/labels';

export const DEAL_KEY = 'dealmate-deal-id';
export const ROLE_KEY = 'dealmate-role';
const DRAFT_KEY = 'dealmate-draft';
/** Bản dự thi bắt buộc đăng nhập để tạo giao dịch (NEXT_PUBLIC_REQUIRE_LOGIN=1, cùng REQUIRE_LOGIN ở máy chủ). */
const REQUIRE_LOGIN = process.env.NEXT_PUBLIC_REQUIRE_LOGIN === '1';

const PRESETS: { id: PresetId; label: string }[] = [
  { id: 'p1', label: 'Hàng đúng' }, { id: 'p2', label: 'Hàng sai' }, { id: 'p3', label: 'Người bán không đồng ý' },
];

// Chế độ giám khảo: điền sẵn đoạn chat để dán thử, giao dịch dùng ảnh mẫu của kịch bản tương ứng (đúng hoặc sai).
const SAMPLE_CHAT = [
  'Người bán: Máy iPhone 15 Pro 256GB màu titan tự nhiên, khung không trầy, pin từ 90%, IMEI đuôi 8842. Giá 15 triệu, giao trong 2 ngày nhé.',
  'Người mua: Ok chốt, mình dùng DealMate giữ tiền nhé.',
].join('\n');
const SAMPLES: { id: PresetId; label: string }[] = [{ id: 'p1', label: 'Chat mẫu, ảnh đúng' }, { id: 'p2', label: 'Chat mẫu, ảnh sai' }];

/** Create once and present the returned terms before opening the deal. */
export function HeroForm() {
  const router = useRouter();
  const [role, setRole] = useState<'buyer' | 'seller'>('buyer');
  const [chat, setChat] = useState('');
  const [busy, setBusy] = useState(false);
  const [sample, setSample] = useState<PresetId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<{view: DealResponse; href: string} | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const chatInput = useRef<HTMLTextAreaElement>(null);
  const startAnother = useRef(false);
  const submitting = useRef(false);
  useEffect(() => {
    if (draft) heading.current?.focus();
    else if (startAnother.current) {
      startAnother.current = false;
      chatInput.current?.focus();
    }
  }, [draft]);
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
    router.push('/dang-nhap?next=' + encodeURIComponent('/#bat-dau'));
  }

  async function go(body: { chat: string; preset?: PresetId }) {
    if (submitting.current) return;
    if (!body.preset && !body.chat.trim()) { setError(judge ? 'Hãy dán đoạn chat mua bán, hoặc chọn một hồ sơ giao dịch.' : 'Hãy dán đoạn chat mua bán.'); return; }
    if (needLogin) { toLogin(); return; }
    submitting.current = true;
    setBusy(true); setError(null);
    try {
      const api = getApi();
      // Có danh tính theo link riêng: vào trang giao dịch với đúng vai đã chọn, rồi mời bên kia
      if (api.parties) {
        const made = await api.createDealAs(body, role);
        if (!made) throw new Error('Missing deal access');
        setDraft({view: made.view, href: '/d/' + encodeURIComponent(made.view.dealId)});
        return;
      }
      // Máy chủ chưa hỗ trợ link riêng: chế độ một người xem cả hai bên
      const view = await api.createDeal(body);
      try { sessionStorage.setItem(DEAL_KEY, view.dealId); sessionStorage.setItem(ROLE_KEY, role); } catch { /* bỏ qua */ }
      setDraft({view, href: '/app'});
    } catch (e) {
      if (e instanceof ApiException && e.status === 401) { toLogin(); return; }
      setError(e instanceof ApiException ? e.message : 'Chưa tạo được giao dịch. Hãy thử lại.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (draft) {
    const {view,href} = draft;
    return <section className="dm-draft" aria-labelledby="dm-draft-heading">
      <h2 tabIndex={-1} data-draft-heading ref={heading} id="dm-draft-heading">Cam kết vừa tạo</h2>
      <strong>{view.product}</strong>
      <RiskSignals v={view} />
      <dl><div><dt>Giá giao dịch</dt><dd>{view.price === null ? 'Chưa chốt' : money(view.price)}{view.priceQuote && <small className="block text-xs italic text-ink-900/55">“{view.priceQuote}”</small>}</dd></div>
        {view.terms.map(term=><div key={term.key}><dt>{TERM_LABEL[term.key]}</dt><dd>{term.value}{term.quote && <small className="block text-xs italic text-ink-900/55">“{term.quote}”</small>}</dd></div>)}
      </dl>
      <div className="dm-draft-actions"><Link className="dm-button dm-dark" href={href}>Mở giao dịch <ArrowRight/></Link>
        <button type="button" onClick={() => {startAnother.current = true; setChat(''); setSample(null); setDraft(null);}}>Tạo giao dịch khác</button></div>
    </section>;
  }
  return (
    <form aria-label="Tạo giao dịch từ đoạn chat" className="dm-form"
      onSubmit={e => { e.preventDefault(); void go(judge && sample ? { chat, preset: sample } : { chat }); }}>
      <div className="dm-form-role">
        <span>Tôi là</span>
        <div role="radiogroup" aria-label="Vai của bạn" className="dm-seg">
          {([['buyer', 'Người mua'], ['seller', 'Người bán']] as const).map(([r, name]) => (
            <button key={r} type="button" role="radio" aria-checked={role === r} onClick={() => setRole(r)}>{name}</button>
          ))}
        </div>
      </div>
      <label htmlFor="creation-chat" className="sr-only">Đoạn chat mua bán</label>
      <textarea ref={chatInput} id="creation-chat" className="dm-input" value={chat} rows={3} maxLength={CHAT_MAX_CHARS}
        onChange={e => { setChat(e.target.value); setSample(null); setError(null); }}
        placeholder="Dán đoạn chat với người bán vào đây" />
      <button type="submit" disabled={busy} className="dm-button dm-dark">
        {busy ? 'Đang tạo giao dịch…' : needLogin ? 'Đăng nhập để tạo giao dịch' : 'Tạo giao dịch an toàn'}<ArrowRight />
      </button>
      {judge ? (
        <div className="dm-quick" aria-label="Lối tắt cho giám khảo">
          <div><b>Điền sẵn chat</b>
            {SAMPLES.map(p => (
              <button key={p.id} type="button" disabled={busy} onClick={() => { setChat(SAMPLE_CHAT); setSample(p.id); setError(null); }}>{p.label}</button>
            ))}
          </div>
          <div><b>Hồ sơ có sẵn</b>
            {PRESETS.map(p => (
              <button key={p.id} type="button" disabled={busy} onClick={() => void go({ chat: '', preset: p.id })}>{p.label}</button>
            ))}
          </div>
        </div>
      ) : null}
      {error ? <p role="alert">{error}</p> : null}
    </form>
  );
}
