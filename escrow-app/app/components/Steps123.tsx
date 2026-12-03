'use client';
import { useState } from 'react';
import { Banknote, Check, CheckCircle2, Clock, Eye, FileCheck2, Lightbulb, PackageX, ScanSearch, ShieldAlert, ShieldCheck, Sparkles, UserCheck, Wallet } from 'lucide-react';
import { APP_NAME, APP_SUBTITLE } from '../../lib/config';
import type { DealResponse, PresetId } from '../../lib/api-types';
import { TERM_LABEL, TEXT, TIER_BADGE, TIER_NOTE, missingInfoText, money } from '../../lib/client/labels';
import { MONEY_FORMAT_HINT, parseVnd } from '../../lib/client/parse-vnd';
import { ErrorLine, WaitFor } from './Common';
import { Badge, Button, Card, ErrorText, Notice, Row, cx, inputCls } from './ui';
import type { Ctx } from './useDeal';

const PRESETS: { id: PresetId; label: string; desc: string; icon: typeof ShieldCheck; tone: string }[] = [
  { id: 'p1', label: 'Hàng đúng', desc: 'Hàng đúng thỏa thuận, tiền chuyển cho người bán', icon: CheckCircle2, tone: 'text-emerald-600 bg-emerald-50' },
  { id: 'p2', label: 'Hàng sai', desc: 'Hàng không đúng: báo, trả hàng rồi được hoàn tiền', icon: PackageX, tone: 'text-rose-600 bg-rose-50' },
  { id: 'p3', label: 'Người bán không đồng ý', desc: 'Người bán đòi chuyển khoản trước, giao dịch bị hủy', icon: ShieldCheck, tone: 'text-amber-600 bg-amber-50' },
];

/** Bước 1: dán chat hoặc chọn kịch bản mẫu. Không có giao dịch nào thì màn hình này hiện. */
export function StartCard({ busy, error, onStart }: {
  busy: boolean; error: string | null; onStart(b: { chat: string; preset?: PresetId }): void;
}) {
  const [chat, setChat] = useState('');
  return (
    <section className="anim-rise overflow-hidden rounded-lg bg-white shadow-soft ring-1 ring-ink-900/10">
      <div className="border-b border-cream-100 px-6 py-8 sm:px-8">
        <h1 className="max-w-xl font-display text-[length:clamp(1.6rem,3vw,2.4rem)] font-semibold leading-tight tracking-tight text-ink-900">{TEXT.startTitle}</h1>
        <p className="mt-2 max-w-xl text-[15px] text-ink-900/65">{APP_SUBTITLE}</p>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium text-ink-900/75">
          {['AI giúp đọc chat và ảnh', 'Tiền được giữ hộ đến khi nhận đúng hàng', 'Đúng hay sai do quy tắc rõ ràng, không do AI'].map(t => (
            <li key={t} className="flex items-center gap-2"><span aria-hidden className="size-1.5 rounded-full bg-coral-500" />{t}</li>
          ))}
        </ul>
      </div>
      <div className="space-y-6 p-6 sm:p-8">
        <div>
          <p className="mb-3 text-sm font-semibold text-ink-900/80">Thử nhanh bằng một kịch bản mẫu</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {PRESETS.map(p => (
              <button key={p.id} type="button" disabled={busy} onClick={() => onStart({ chat: '', preset: p.id })}
                className="group flex flex-col items-start gap-2 rounded-lg bg-white p-4 text-left ring-1 ring-cream-100 transition hover:-translate-y-0.5 hover:shadow-soft hover:ring-brand-600 disabled:opacity-50">
                <span className={cx('grid size-9 place-items-center rounded-lg', p.tone)}><p.icon className="size-5" /></span>
                <span className="text-sm font-semibold text-ink-900">{p.label}</span>
                <span className="text-xs leading-relaxed text-ink-900/60">{p.desc}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs text-ink-900/45">
          <span className="h-px flex-1 bg-cream-100" />hoặc dán đoạn chat của bạn<span className="h-px flex-1 bg-cream-100" />
        </div>
        <div>
          <label htmlFor="chat" className="mb-1.5 block text-sm font-medium text-ink-900/80">Đoạn chat mua bán (tối đa 6.000 ký tự)</label>
          <textarea id="chat" value={chat} onChange={e => setChat(e.target.value)} maxLength={6000} rows={5}
            placeholder="Dán đoạn chat Zalo hoặc Facebook vào đây" className={cx(inputCls, 'min-h-32 resize-y')} />
          <div className="mt-1 text-right text-xs text-ink-900/45">{chat.length} / 6.000</div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" disabled={busy} onClick={() => onStart({ chat })} className="px-5">
            <Sparkles className="size-4" />Tạo giao dịch an toàn
          </Button>
          {busy ? <span className="text-sm text-ink-900/60">AI đang đọc đoạn chat…</span> : null}
        </div>
        {error ? <ErrorText>{error}</ErrorText> : null}
        <p className="text-xs text-ink-900/45">{TEXT.startFoot}</p>
      </div>
    </section>
  );
}

const TIER_ICON = { 1: ScanSearch, 2: Eye, 3: UserCheck } as const;

/** Bước 2: thỏa thuận, sửa, hai bên xác nhận hoặc người bán từ chối. */
/** Dấu hiệu lừa đảo AI tìm thấy trong chat, kèm câu trích nguyên văn. Chỉ cảnh báo, không đổi trạng thái hay tiền. */
export function RiskSignals({ v }: { v: Pick<DealResponse, 'riskSignals'> }) {
  const signals = v.riskSignals ?? [];
  if (!signals.length) return null;
  return (
    <section aria-label="Cảnh báo trước khi đặt tiền" className="mb-4 rounded-lg bg-amber-50 p-4 ring-1 ring-amber-200">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-900"><ShieldAlert className="size-4" aria-hidden />Cảnh báo trước khi đặt tiền</h3>
      <div className="mt-1 text-xs text-amber-900/80">AI tìm thấy dấu hiệu rủi ro trong các câu trích bên dưới. Bạn có thể đọc lại đoạn chat trước khi quyết định đặt tiền.</div>
      <ul className="mt-2 space-y-1.5">
        {signals.map(s => (
          <li key={s.kind} className="text-sm text-ink-900">
            <b className="font-semibold">{s.label}</b>
            <span className="block text-xs italic text-ink-900/70">“{s.quote}”</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Câu chat làm căn cứ cho một điều khoản (AI trích, code đã kiểm có thật trong chat). */
export function Quote({ text }: { text?: string }) {
  if (!text) return null;
  return <div className="mt-0.5 line-clamp-2 text-xs text-ink-900/55"><span className="sr-only">Trích từ chat: </span><span aria-hidden className="mr-1">Trích từ chat:</span><span className="italic">“{text}”</span></div>;
}

export function TermsCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [price, setPrice] = useState<string>(v.price ? String(v.price) : '');
  const [editing, setEditing] = useState(false);
  const dirty = Object.keys(edits).length > 0 || (v.price ? String(v.price) !== price : price !== '');
  const canEdit = role === 'buyer' || role === 'seller';
  const mine = role === 'buyer' || role === 'seller' ? v.confirmed[role] : false;
  const showInputs = editing && canEdit && !mine;

  const [priceErr, setPriceErr] = useState<string | null>(null);
  const save = () => {
    const parsed = price.trim() ? parseVnd(price) : null;
    if (price.trim() && parsed === null) { setPriceErr(MONEY_FORMAT_HINT); return Promise.resolve(); }
    setPriceErr(null);
    return ctx.run(async (api, id) => {
      const next = await api.editTerms(id, {
        role: role as 'buyer' | 'seller', termsVersion: v.termsVersion,
        terms: v.terms.map(t => ({ key: t.key, value: edits[t.key] ?? t.value })),
        price: parsed, deadline: v.deadline,
      });
      setEdits({});
      setEditing(false);
      return next;
    });
  };

  return (
    <Card title="Thỏa thuận mua bán" icon={<FileCheck2 className="size-5" />}
      sub="Cả hai bên cùng xem. Nếu có ai sửa, hai bên phải đồng ý lại.">
      {v.warnings.map(w => <Notice key={w} tone="warn">{w}</Notice>)}
      <RiskSignals v={v} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-cream-50 px-4 py-3 ring-1 ring-cream-100">
        <div>
          <div className="text-xs text-ink-900/60">Sản phẩm</div>
          <div className="font-semibold text-ink-900">{v.product}</div>
        </div>
        <div className="text-right">
          <div className="text-xs text-ink-900/60">Giá</div>
          {showInputs
            ? <input aria-label="Giá" inputMode="numeric" value={price} onChange={e => { setPrice(e.target.value); setPriceErr(null); }} className={cx(inputCls, 'w-40 text-right')} />
            : <div className="text-lg font-bold text-brand-700">{v.price ? money(v.price) : '–'}</div>}
          {showInputs && priceErr ? <ErrorText>{priceErr}</ErrorText> : null}
          {!showInputs ? <Quote text={v.priceQuote} /> : null}
        </div>
      </div>
      {([1, 2, 3] as const).map(tier => {
        const items = v.terms.filter(t => t.tier === tier);
        if (!items.length) return null;
        const Icon = TIER_ICON[tier];
        return (
          <section key={tier} aria-label={TIER_BADGE[tier]} className="mb-3 overflow-hidden rounded-xl ring-1 ring-cream-100">
            <header className="flex flex-wrap items-center gap-x-2 gap-y-0.5 bg-cream-50 px-4 py-2.5">
              <Icon className="size-4 shrink-0 text-brand-600" aria-hidden />
              <h3 className="text-sm font-semibold text-ink-900">{TIER_BADGE[tier]}</h3>
              <span className="rounded-full bg-white px-2 text-xs font-medium text-ink-900/60 ring-1 ring-cream-100">{items.length}</span>
              <p className="basis-full text-xs text-ink-900/60 sm:ml-1 sm:basis-auto">{TIER_NOTE[tier]}</p>
            </header>
            <ul className="divide-y divide-cream-100">
              {items.map(t => (
                <li key={t.key} className="grid gap-x-4 gap-y-1 px-4 py-2.5 sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:items-baseline">
                  <div className="text-sm text-ink-900/60">
                    {TERM_LABEL[t.key] ?? t.key}
                    {v.canXemKy.includes(t.key) ? <span title="AI không chắc, hãy kiểm tra lại" aria-label="AI không chắc" className="ml-1.5 rounded-full bg-amber-50 px-1.5 text-xs font-medium text-amber-900">kiểm tra lại</span> : null}
                  </div>
                  <div className="min-w-0">
                    {showInputs
                      ? <input aria-label={TERM_LABEL[t.key]} value={edits[t.key] ?? t.value}
                          onChange={e => setEdits(s => ({ ...s, [t.key]: e.target.value }))} className={cx(inputCls, 'w-full py-1.5 sm:max-w-xs')} />
                      : <><div className="font-medium text-ink-900">{t.value}</div><Quote text={t.quote} /></>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <MissingInfo items={v.missingInfo} />
      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-ink-900/60">Đã đồng ý</span>
        <Badge tone={v.confirmed.buyer ? 'ok' : 'mute'}>{v.confirmed.buyer ? <Check className="size-3.5" aria-hidden /> : <Clock className="size-3.5" aria-hidden />}Người mua{v.confirmed.buyer ? ' đã đồng ý' : ' chưa đồng ý'}</Badge>
        <Badge tone={v.confirmed.seller ? 'ok' : 'mute'}>{v.confirmed.seller ? <Check className="size-3.5" aria-hidden /> : <Clock className="size-3.5" aria-hidden />}Người bán{v.confirmed.seller ? ' đã đồng ý' : ' chưa đồng ý'}</Badge>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {showInputs ? <Button variant="primary" disabled={ctx.busy || !dirty} onClick={save}>Lưu sửa đổi</Button> : null}
        {showInputs ? <Button variant="ghost" onClick={() => { setEditing(false); setEdits({}); setPrice(v.price ? String(v.price) : ''); }}>Hủy</Button> : null}
        {!showInputs && canEdit && !mine ? <Button onClick={() => setEditing(true)}>Sửa thỏa thuận</Button> : null}
        {role === 'buyer' && !v.confirmed.buyer
          ? <Button variant="primary" disabled={ctx.busy || showInputs} onClick={() => ctx.run((a, id) => a.confirm(id, { role: 'buyer', termsVersion: v.termsVersion }))}>Đồng ý và gửi cho người bán</Button> : null}
        {role === 'seller' && !v.confirmed.seller
          ? <Button variant="primary" disabled={ctx.busy || showInputs} onClick={() => ctx.run((a, id) => a.confirm(id, { role: 'seller', termsVersion: v.termsVersion }))}>Đồng ý</Button> : null}
        {role === 'seller'
          ? <Button variant="danger" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.decline(id, { role: 'seller' }))}>Từ chối</Button> : null}
      </div>
      {role === 'buyer' && v.confirmed.buyer && !v.confirmed.seller
        ? <p className="mt-3 text-sm text-ink-900/60">Bước này do <b>người bán</b> làm.{ctx.fixed ? ' Trang tự cập nhật khi người bán đồng ý.' : <> <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => ctx.setRole('seller')}>Chuyển sang người bán</button></>}</p> : null}
      <ErrorLine ctx={ctx} />
    </Card>
  );
}

/** Bước 3: đặt toàn bộ giá vào giữ hộ. */
export function FundCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  if (role !== 'buyer') return <WaitFor ctx={ctx} who="buyer" text="Hai bên đã đồng ý. Đang chờ người mua đặt tiền vào giữ hộ." />;
  return (
    <Card title="Đặt tiền vào giữ hộ" icon={<Wallet className="size-5" />} sub="Tiền nằm ở DealMate, người bán chưa nhận được.">
      <RiskSignals v={v} />
      <Notice tone="info">{TEXT.depositNote}</Notice>
      <div className="rounded-lg bg-cream-50 px-4 py-2 ring-1 ring-cream-100">
        <Row label="Số dư ví của bạn">{money(v.balances.buyer ?? 0)}</Row>
        <Row label="Số tiền đặt giữ hộ"><span className="text-lg font-bold text-brand-700">{v.price ? money(v.price) : '–'}</span></Row>
        <Row label="Phí">{money(0)}</Row>
        {v.deadline ? <Row label="Hạn giao">{new Date(v.deadline).toLocaleDateString('vi-VN')}</Row> : null}
      </div>
      <div className="mt-5">
        <Button variant="primary" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.fund(id, { role: 'buyer' }))} className="w-full sm:w-auto">
          <Banknote className="size-4" />Đặt {v.price ? money(v.price) : ''} vào giữ hộ
        </Button>
      </div>
      <ErrorLine ctx={ctx} />
    </Card>
  );
}

/** Gợi ý điều chat chưa nhắc tới, dạng thẻ nhỏ dễ đọc. */
function MissingInfo({ items }: { items: string[] }) {
  const m = missingInfoText(items);
  if (!m.shown.length) return null;
  return (
    <div className="dm-missing">
      <p><Lightbulb className="size-4" aria-hidden /> Chat chưa nhắc tới, có thể hỏi thêm:</p>
      <ul>{m.shown.map(x => <li key={x}>{x}</li>)}{m.more ? <li className="dm-missing-more">và {m.more} mục khác</li> : null}</ul>
    </div>
  );
}
