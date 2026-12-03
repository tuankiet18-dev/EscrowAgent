'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, ClipboardPaste, ImagePlus, ScanText, X } from 'lucide-react';
import Link from 'next/link';
import type { DealResponse, PresetId } from '../../../lib/api-types';
import { APP_NAME, CHAT_IMAGES_MAX, CHAT_MAX_CHARS } from '../../../lib/config';
import { ApiException, getApi } from '../../../lib/client/api';
import { ImageError, checkSizes, compressImage } from '../../../lib/client/image';
import { RiskSignals } from '../Steps123';
import { useJudge } from '../../../lib/client/judge';
import { useAccount } from '../../../lib/client/useAccount';
import { money, TERM_LABEL } from '../../../lib/client/labels';
import { AI_EXAMPLE_CHAT } from './AiPreview';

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
  `Người mua: Ok chốt, mình dùng ${APP_NAME} giữ tiền nhé.`,
].join('\n');
const SAMPLES: { id: PresetId; label: string }[] = [{ id: 'p1', label: 'Chat mẫu, ảnh đúng' }, { id: 'p2', label: 'Chat mẫu, ảnh sai' }];

/** Ảnh chụp chat đã chọn, chờ trích xuất: tệp đã nén (đúng bản sẽ gửi) và địa chỉ xem trước. */
interface Shot { file: File; url: string }

/** Create once and present the returned terms before opening the deal. */
export function HeroForm() {
  const router = useRouter();
  const [role, setRole] = useState<'buyer' | 'seller'>('buyer');
  const [chat, setChat] = useState('');
  const [pending, setPending] = useState<'ai' | 'preset' | 'image' | null>(null);
  const [sample, setSample] = useState<PresetId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pasteMessage, setPasteMessage] = useState<string | null>(null);
  const [draft, setDraft] = useState<{view: DealResponse; href: string} | null>(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const shotsRef = useRef<Shot[]>([]);
  shotsRef.current = shots;
  // Rời trang: giải phóng ảnh xem trước còn giữ trong bộ nhớ trình duyệt.
  useEffect(() => () => {
    if (typeof URL.revokeObjectURL === 'function') shotsRef.current.forEach(s => { if (s.url) URL.revokeObjectURL(s.url); });
  }, []);
  const heading = useRef<HTMLHeadingElement>(null);
  const chatInput = useRef<HTMLTextAreaElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const startAnother = useRef(false);
  const submitting = useRef(false);
  const busy = pending !== null;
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
      const d = JSON.parse(raw) as { chat?: string; role?: 'buyer' | 'seller'; sample?: PresetId | null };
      if (d.chat) setChat(d.chat);
      if (d.sample) setSample(d.sample);
      if (d.role === 'buyer' || d.role === 'seller') setRole(d.role);
    } catch { /* bỏ qua */ }
  }, []);

  function toLogin() {
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ chat, role, sample })); } catch { /* bỏ qua */ }
    router.push('/dang-nhap?next=' + encodeURIComponent('/#bat-dau'));
  }

  function fillChat(text: string, preset: PresetId | null = null) {
    setChat(text);
    setSample(preset);
    setError(null);
    setPasteMessage(null);
  }

  // Ảnh chụp đoạn chat: chọn hoặc dán thì chỉ nén và hiện ảnh thu nhỏ (đúng bản sẽ gửi). Bấm "Trích xuất" mới gọi AI.
  async function addImages(files: File[]) {
    if (submitting.current || !files.length) return;
    setError(null);
    const room = CHAT_IMAGES_MAX - shots.length;
    setPasteMessage(files.length > room ? `Mỗi lần trích xuất tối đa ${CHAT_IMAGES_MAX} ảnh; đã giữ ${CHAT_IMAGES_MAX} ảnh đầu.` : null);
    try {
      const added: Shot[] = [];
      for (const file of files.slice(0, Math.max(0, room))) {
        const small = await compressImage(file);
        added.push({ file: small, url: typeof URL.createObjectURL === 'function' ? URL.createObjectURL(small) : '' });
      }
      setShots(prev => [...prev, ...added].slice(0, CHAT_IMAGES_MAX));
    } catch (e) {
      setError(e instanceof ImageError ? e.message : 'Không mở được ảnh. Hãy thử ảnh khác.');
    } finally {
      if (imageInput.current) imageInput.current.value = '';
    }
  }

  function removeShot(index: number) {
    setShots(prev => {
      const gone = prev[index];
      if (gone?.url && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(gone.url);
      return prev.filter((_, i) => i !== index);
    });
  }

  // Gửi chung các ảnh trong một lần để AI thấy cả cuộc trò chuyện: bỏ dòng trùng chỗ hai ảnh chồng nhau, giữ nhãn người gửi thống nhất.
  // Chữ chép ra nối vào ô chat để người dùng xem lại, sửa, rồi mới lập cam kết.
  async function extractShots() {
    if (submitting.current || !shots.length) return;
    if (needLogin) { toLogin(); return; }
    submitting.current = true;
    setPending('image');
    setError(null);
    setPasteMessage(null);
    try {
      const files = shots.map(s => s.file);
      const tooBig = checkSizes(files);
      if (tooBig) throw new ImageError(tooBig);
      const text = await getApi().readChatImages(files);
      setSample(null);
      setChat(prev => (prev.trim() ? prev.replace(/\s+$/u, '') + '\n' + text : text).slice(0, CHAT_MAX_CHARS));
      shots.forEach(s => { if (s.url && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(s.url); });
      setShots([]);
      setPasteMessage('Đã chép chữ từ ảnh. Hãy đọc lại và sửa nếu cần trước khi tiếp tục.');
    } catch (e) {
      if (e instanceof ApiException && e.status === 401) { toLogin(); return; }
      setError(e instanceof ApiException || e instanceof ImageError ? e.message : 'Không đọc được ảnh. Hãy thử ảnh khác.');
    } finally {
      submitting.current = false;
      setPending(null);
      chatInput.current?.focus();
    }
  }

  function pastedImages(data: DataTransfer | null): File[] {
    return Array.from(data?.files ?? []).filter(file => file.type.startsWith('image/'));
  }

  async function clipboardImage(): Promise<File | null> {
    if (!navigator.clipboard?.read) return null;
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find(t => t === 'image/png' || t === 'image/jpeg');
        if (type) return new File([await item.getType(type)], 'chat.' + type.slice(6), { type });
      }
    } catch { /* không có quyền đọc ảnh: thử đọc chữ */ }
    return null;
  }

  async function pasteChat() {
    const input = chatInput.current;
    if (!input) return;
    const image = await clipboardImage();
    if (image) { await addImages([image]); return; }
    try {
      const pasted = await navigator.clipboard.readText();
      if (submitting.current || chatInput.current !== input) return;
      if (!pasted.trim()) { setPasteMessage('Bộ nhớ tạm chưa có đoạn văn bản.'); return; }
      const { value, selectionStart, selectionEnd } = input;
      const before = value.slice(0, selectionStart);
      const after = value.slice(selectionEnd);
      const available = Math.max(0, CHAT_MAX_CHARS - before.length - after.length);
      const insert = pasted.slice(0, available);
      fillChat(before + insert + after);
      if (insert.length < pasted.length) setPasteMessage('Đoạn dán đã được rút gọn theo giới hạn ký tự.');
    } catch {
      if (chatInput.current === input && !submitting.current) setPasteMessage('Hãy dán trực tiếp vào ô chat bằng phím tắt hoặc menu Dán.');
    } finally {
      if (chatInput.current === input && !submitting.current) input.focus();
    }
  }

  async function go(body: { chat: string; preset?: PresetId }) {
    if (submitting.current) return;
    if (!body.preset && shots.length) { setError(`Còn ${shots.length} ảnh chưa đọc. Bấm "Trích xuất chữ" trước, rồi đọc lại đoạn chat.`); return; }
    if (!body.preset && !body.chat.trim()) { setError(judge ? 'Hãy dán đoạn chat mua bán, hoặc chọn một hồ sơ giao dịch.' : 'Hãy dán đoạn chat mua bán.'); return; }
    if (needLogin) { toLogin(); return; }
    submitting.current = true;
    setPending(body.preset ? 'preset' : 'ai');
    setError(null);
    setPasteMessage(null);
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
      setPending(null);
    }
  }

  if (draft) {
    const {view,href} = draft;
    return <section className="dm-draft" aria-labelledby="dm-draft-heading">
      <h2 tabIndex={-1} data-draft-heading ref={heading} id="dm-draft-heading">Cam kết vừa tạo</h2>
      <strong>{view.product}</strong>
      <RiskSignals v={view} />
      <dl><div><dt>Giá giao dịch</dt><dd>{view.price === null ? 'Chưa chốt' : money(view.price)}{view.priceQuote && <q>{view.priceQuote}</q>}</dd></div>
        {view.terms.map(term=><div key={term.key}><dt>{TERM_LABEL[term.key]}</dt><dd>{term.value}{term.quote && <q>{term.quote}</q>}</dd></div>)}
      </dl>
      <div className="dm-draft-actions"><Link className="dm-button dm-dark" href={href}>Mở giao dịch <ArrowRight/></Link>
        <button type="button" onClick={() => {startAnother.current = true; fillChat(''); setDraft(null);}}>Tạo giao dịch khác</button></div>
    </section>;
  }
  return (
    <form aria-label="Tạo giao dịch từ đoạn chat" className="dm-form"
      onSubmit={e => { e.preventDefault(); void go(judge && sample ? { chat, preset: sample } : { chat }); }}>
      <div className="dm-form-role">
        <span>Tôi là</span>
        <div role="radiogroup" aria-label="Vai của bạn" className="dm-seg">
          {([['buyer', 'Người mua'], ['seller', 'Người bán']] as const).map(([r, name]) => (
            <button key={r} type="button" role="radio" aria-checked={role === r} disabled={busy} onClick={() => setRole(r)}>{name}</button>
          ))}
        </div>
      </div>
      <div className="dm-chat-tools">
        <label htmlFor="creation-chat">Đoạn chat mua bán</label>
        <div>
          <button type="button" disabled={busy} onClick={() => void pasteChat()}><ClipboardPaste size={17} aria-hidden /> Dán</button>
          <button type="button" disabled={busy || shots.length >= CHAT_IMAGES_MAX} onClick={() => imageInput.current?.click()}>
            <ImagePlus size={17} aria-hidden /> Tải ảnh chat
          </button>
          <input ref={imageInput} type="file" accept="image/png,image/jpeg" multiple hidden aria-label="Chọn ảnh chụp đoạn chat"
            onChange={e => void addImages(Array.from(e.target.files ?? []))} />
        </div>
      </div>
      <textarea ref={chatInput} id="creation-chat" className="dm-input" value={chat} rows={4} maxLength={CHAT_MAX_CHARS} disabled={busy}
        onChange={e => fillChat(e.target.value)} aria-describedby="creation-chat-hint"
        onPaste={e => { const files = pastedImages(e.clipboardData); if (files.length) { e.preventDefault(); void addImages(files); } }}
        placeholder="Dán đoạn chat có món hàng, giá đã chốt và điều hai bên đã hẹn…" />
      <div className="dm-chat-hint" id="creation-chat-hint">
        <span>{judge && sample ? 'Đoạn chat này mở hồ sơ có sẵn.'
          : chat.length >= CHAT_MAX_CHARS ? `Đã đủ ${CHAT_MAX_CHARS.toLocaleString('vi-VN')} ký tự, phần dư bị bỏ. Hãy giữ lại phần nói về hàng và giá.`
          : 'Dán chữ hoặc ảnh chụp chat. Ảnh chỉ dùng để chép chữ, không được lưu.'}</span>
        <span>{chat.length.toLocaleString('vi-VN')}/{CHAT_MAX_CHARS.toLocaleString('vi-VN')}</span>
      </div>
      {shots.length > 0 && (
        <div className="dm-shots" aria-label="Ảnh chat chờ trích xuất">
          <ul>
            {shots.map((s, i) => (
              <li key={s.url || i}>
                {s.url ? <img src={s.url} alt={`Ảnh chat ${i + 1}`} /> : <span role="img" aria-label={`Ảnh chat ${i + 1}`}>{i + 1}</span>}
                <button type="button" disabled={busy} aria-label={`Bỏ ảnh chat ${i + 1}`} onClick={() => removeShot(i)}><X size={14} aria-hidden /></button>
              </li>
            ))}
          </ul>
          <div>
            <small>{shots.length}/{CHAT_IMAGES_MAX} ảnh, theo thứ tự trong cuộc trò chuyện</small>
            <button type="button" className="dm-button dm-bright" disabled={busy} onClick={() => void extractShots()}>
              <ScanText size={17} aria-hidden />{pending === 'image' ? 'Đang trích xuất…' : `Trích xuất chữ từ ${shots.length} ảnh`}
            </button>
          </div>
        </div>
      )}
      {pasteMessage && <p className="dm-form-status" role="status">{pasteMessage}</p>}
      <button type="submit" disabled={busy} className="dm-button dm-dark">
        {pending === 'ai' ? 'Đang đọc chat…' : pending === 'preset' ? 'Đang mở hồ sơ…' : pending === 'image' ? 'Đang đọc ảnh…' : needLogin ? 'Đăng nhập để tạo giao dịch' : judge && sample ? 'Mở hồ sơ mẫu' : 'Phân tích và lập cam kết'}<ArrowRight aria-hidden />
      </button>
      {pending && pending !== 'image' && <p role="status" className="dm-form-status">{pending === 'ai' ? 'AI đang tìm giá, điều khoản và dấu hiệu rủi ro trong chat.' : 'Đang tải cam kết từ hồ sơ đã chọn.'}</p>}
      {judge ? (
        <details className="dm-quick">
          <summary>Chat mẫu và hồ sơ có sẵn</summary>
          <div><b>Điền chat mẫu vào ô</b>
            <button type="button" disabled={busy} onClick={() => { fillChat(AI_EXAMPLE_CHAT); chatInput.current?.focus(); }}>Điền chat mẫu cho AI</button>
            {SAMPLES.map(p => (
              <button key={p.id} type="button" disabled={busy} onClick={() => { fillChat(SAMPLE_CHAT, p.id); chatInput.current?.focus(); }}>{p.label}</button>
            ))}
          </div>
          <div><b>Mở thẳng một hồ sơ</b>
            {PRESETS.map(p => (
              <button key={p.id} type="button" disabled={busy} onClick={() => void go({ chat: '', preset: p.id })}>{p.label}</button>
            ))}
          </div>
        </details>
      ) : null}
      {error ? <p role="alert" className="dm-form-error">{error}</p> : null}
    </form>
  );
}
