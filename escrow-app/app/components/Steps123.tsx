'use client';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Banknote, CheckCircle2, FileCheck2, PackageX, ShieldCheck, Sparkles, Wallet } from 'lucide-react';
import { APP_SUBTITLE } from '../../lib/config';
import type { PresetId } from '../../lib/api-types';
import { TERM_LABEL, TEXT, TIER_BADGE, money } from '../../lib/client/labels';
import { ErrorLine, WaitFor } from './Common';
import { Badge, Button, Card, ErrorText, Notice, Row, cx, inputCls } from './ui';
import type { Ctx } from './useDeal';

const Vault3D = dynamic(() => import('./Vault3D'), { ssr: false });

const PRESETS: { id: PresetId; label: string; desc: string; icon: typeof ShieldCheck; tone: string }[] = [
  { id: 'p1', label: 'Giao đúng hàng', desc: 'Máy đúng cam kết, tiền được nhả cho bên bán', icon: CheckCircle2, tone: 'text-emerald-600 bg-emerald-50' },
  { id: 'p2', label: 'Giao sai pin / IMEI', desc: 'Máy lệch cam kết: tranh chấp, trả hàng, hoàn tiền', icon: PackageX, tone: 'text-rose-600 bg-rose-50' },
  { id: 'p3', label: 'Bên bán từ chối ký quỹ', desc: 'Bên bán đòi chuyển khoản trước, giao dịch bị hủy', icon: ShieldCheck, tone: 'text-amber-600 bg-amber-50' },
];

/** Bước 1: dán chat hoặc chọn kịch bản mẫu. Không có giao dịch nào thì màn hình này hiện. */
export function StartCard({ busy, error, onStart }: {
  busy: boolean; error: string | null; onStart(b: { chat: string; preset?: PresetId }): void;
}) {
  const [chat, setChat] = useState('');
  return (
    <section className="anim-rise overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-slate-200/70">
      <div className="relative overflow-hidden bg-gradient-to-br from-ink-950 via-ink-900 to-ink-800 text-white">
        <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 size-72 rounded-full bg-brand-500/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-28 right-10 size-72 rounded-full bg-vault-500/20 blur-3xl" />
        <div className="relative grid items-center gap-2 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="stagger px-6 pb-2 pt-8 sm:px-8 sm:py-12">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-vault-400 ring-1 ring-white/15">
              <span className="size-1.5 rounded-full bg-vault-400" />Ký quỹ cho mua bán trên chat
            </span>
            <h1 className="mt-4 max-w-xl text-3xl font-bold leading-[1.15] tracking-tight sm:text-4xl">{TEXT.startTitle}</h1>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-slate-300">{APP_SUBTITLE}</p>
            <ul className="mt-5 flex flex-wrap gap-2 text-xs font-medium">
              {['AI đọc chat và ảnh', 'Tiền giữ hộ đến khi đủ điều kiện', 'Hệ thống so sánh, không phải AI'].map(t => (
                <li key={t} className="rounded-full bg-white/10 px-3 py-1 text-slate-100 ring-1 ring-white/20 backdrop-blur">{t}</li>
              ))}
            </ul>
          </div>
          <Vault3D className="h-56 w-full sm:h-72" />
        </div>
      </div>
      <div className="space-y-6 p-6 sm:p-8">
        <div>
          <p className="mb-3 text-sm font-semibold text-slate-700">Thử nhanh bằng một kịch bản mẫu</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {PRESETS.map(p => (
              <button key={p.id} type="button" disabled={busy} onClick={() => onStart({ chat: '', preset: p.id })}
                className="group flex flex-col items-start gap-2 rounded-2xl bg-white p-4 text-left ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-soft hover:ring-brand-600 disabled:opacity-50">
                <span className={cx('grid size-9 place-items-center rounded-xl', p.tone)}><p.icon className="size-5" /></span>
                <span className="text-sm font-semibold text-slate-900">{p.label}</span>
                <span className="text-xs leading-relaxed text-slate-500">{p.desc}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-slate-400">
          <span className="h-px flex-1 bg-slate-200" />hoặc dán đoạn chat của bạn<span className="h-px flex-1 bg-slate-200" />
        </div>
        <div>
          <label htmlFor="chat" className="mb-1.5 block text-sm font-medium text-slate-700">Đoạn chat mua bán (tối đa 6.000 ký tự)</label>
          <textarea id="chat" value={chat} onChange={e => setChat(e.target.value)} maxLength={6000} rows={5}
            placeholder="Dán đoạn chat Zalo hoặc Facebook vào đây" className={cx(inputCls, 'min-h-32 resize-y')} />
          <div className="mt-1 text-right text-xs text-slate-400">{chat.length} / 6.000</div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="coral" disabled={busy} onClick={() => onStart({ chat })} className="px-5">
            <Sparkles className="size-4" />Lập hợp đồng ký quỹ
          </Button>
          {busy ? <span className="text-sm text-slate-500">AI đang đọc đoạn chat…</span> : null}
        </div>
        {error ? <ErrorText>{error}</ErrorText> : null}
        <p className="text-xs text-slate-400">{TEXT.startFoot}</p>
      </div>
    </section>
  );
}

const TIER_TONE = { 1: 'info', 2: 'warn', 3: 'mute' } as const;

/** Bước 2: bảng cam kết, sửa, hai bên xác nhận hoặc bên bán từ chối. */
export function TermsCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [price, setPrice] = useState<string>(v.price ? String(v.price) : '');
  const [editing, setEditing] = useState(false);
  const dirty = Object.keys(edits).length > 0 || (v.price ? String(v.price) !== price : price !== '');
  const canEdit = role === 'buyer' || role === 'seller';
  const mine = role === 'buyer' || role === 'seller' ? v.confirmed[role] : false;
  const showInputs = editing && canEdit && !mine;

  const save = () => ctx.run(async (api, id) => {
    const next = await api.editTerms(id, {
      role: role as 'buyer' | 'seller', termsVersion: v.termsVersion,
      terms: v.terms.map(t => ({ key: t.key, value: edits[t.key] ?? t.value })),
      price: price ? Number(price.replace(/\D/g, '')) : null, deadline: v.deadline,
    });
    setEdits({});
    setEditing(false);
    return next;
  });

  return (
    <Card title="Bảng cam kết" icon={<FileCheck2 className="size-5" />}
      sub="Hai bên cùng xem. Ai sửa bảng thì xác nhận của cả hai bên bị xóa, phải xác nhận lại.">
      {v.warnings.map(w => <Notice key={w} tone="warn">{w}</Notice>)}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200">
        <div>
          <div className="text-xs text-slate-500">Sản phẩm</div>
          <div className="font-semibold text-slate-900">{v.product}</div>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-500">Giá</div>
          {showInputs
            ? <input aria-label="Giá" inputMode="numeric" value={price} onChange={e => setPrice(e.target.value)} className={cx(inputCls, 'w-40 text-right')} />
            : <div className="text-lg font-bold text-brand-700">{v.price ? money(v.price) : '–'}</div>}
        </div>
      </div>
      <ul className="divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">
        {v.terms.map(t => (
          <li key={t.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-3">
            <div className="min-w-0">
              <div className="text-xs text-slate-500">
                {TERM_LABEL[t.key] ?? t.key}
                {v.canXemKy.includes(t.key) ? <span title="AI không chắc, hãy kiểm tra lại" aria-label="AI không chắc" className="ml-1 text-amber-600">⚠</span> : null}
              </div>
              {showInputs
                ? <input aria-label={TERM_LABEL[t.key]} value={edits[t.key] ?? t.value}
                    onChange={e => setEdits(s => ({ ...s, [t.key]: e.target.value }))} className={cx(inputCls, 'mt-1 w-56 py-1.5')} />
                : <div className="font-medium text-slate-900">{t.value}</div>}
            </div>
            <Badge tone={TIER_TONE[t.tier]}>{TIER_BADGE[t.tier]}</Badge>
          </li>
        ))}
      </ul>
      {v.missingInfo.length ? (
        <p className="mt-3 text-sm text-slate-500"><b className="font-semibold text-slate-700">Thông tin còn thiếu (gợi ý, không bắt buộc): </b>{v.missingInfo.join('; ')}.</p>
      ) : null}
      <div className="mt-4 flex items-center gap-4 text-sm">
        <span className="text-slate-500">Xác nhận</span>
        <Badge tone={v.confirmed.buyer ? 'ok' : 'mute'}>Bên mua {v.confirmed.buyer ? '✓' : '…'}</Badge>
        <Badge tone={v.confirmed.seller ? 'ok' : 'mute'}>Bên bán {v.confirmed.seller ? '✓' : '…'}</Badge>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {showInputs ? <Button variant="primary" disabled={ctx.busy || !dirty} onClick={save}>Lưu sửa đổi</Button> : null}
        {showInputs ? <Button variant="ghost" onClick={() => { setEditing(false); setEdits({}); setPrice(v.price ? String(v.price) : ''); }}>Hủy</Button> : null}
        {!showInputs && canEdit && !mine ? <Button onClick={() => setEditing(true)}>Sửa bảng</Button> : null}
        {role === 'buyer' && !v.confirmed.buyer
          ? <Button variant="primary" disabled={ctx.busy || showInputs} onClick={() => ctx.run((a, id) => a.confirm(id, { role: 'buyer', termsVersion: v.termsVersion }))}>Xác nhận và gửi cho bên bán</Button> : null}
        {role === 'seller' && !v.confirmed.seller
          ? <Button variant="primary" disabled={ctx.busy || showInputs} onClick={() => ctx.run((a, id) => a.confirm(id, { role: 'seller', termsVersion: v.termsVersion }))}>Xác nhận</Button> : null}
        {role === 'seller'
          ? <Button variant="danger" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.decline(id, { role: 'seller' }))}>Từ chối</Button> : null}
      </div>
      {role === 'buyer' && v.confirmed.buyer && !v.confirmed.seller
        ? <p className="mt-3 text-sm text-slate-500">Bước này do <b>bên bán</b> làm. <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => ctx.setRole('seller')}>Chuyển sang bên bán</button></p> : null}
      <ErrorLine ctx={ctx} />
    </Card>
  );
}

/** Bước 3: khóa toàn bộ giá vào ký quỹ. */
export function FundCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  if (role !== 'buyer') return <WaitFor ctx={ctx} who="buyer" text="Hai bên đã xác nhận. Đang chờ bên mua khóa tiền vào ký quỹ." />;
  return (
    <Card title="Khóa tiền vào ký quỹ" icon={<Wallet className="size-5" />} sub="Toàn bộ giá được giữ hộ, chưa chuyển cho bên bán.">
      <Notice tone="info">{TEXT.depositNote}</Notice>
      <div className="rounded-xl bg-slate-50 px-4 py-2 ring-1 ring-slate-200">
        <Row label="Số dư Ví Demo">{money(v.balances.buyer)}</Row>
        <Row label="Số tiền sẽ khóa"><span className="text-lg font-bold text-brand-700">{v.price ? money(v.price) : '–'}</span></Row>
        <Row label="Phí">0đ (bản demo)</Row>
        {v.deadline ? <Row label="Hạn giao">{new Date(v.deadline).toLocaleDateString('vi-VN')}</Row> : null}
      </div>
      <div className="mt-5">
        <Button variant="primary" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.fund(id, { role: 'buyer' }))} className="w-full sm:w-auto">
          <Banknote className="size-4" />Khóa {v.price ? money(v.price) : ''} vào ký quỹ
        </Button>
      </div>
      <ErrorLine ctx={ctx} />
    </Card>
  );
}
