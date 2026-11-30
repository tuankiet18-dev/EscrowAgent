'use client';
import { useState } from 'react';
import { APP_SUBTITLE } from '../../lib/config';
import type { PresetId } from '../../lib/api-types';
import { TERM_LABEL, TEXT, TIER_BADGE, money } from '../../lib/client/labels';
import { Card, ErrorLine, Notice, WaitFor } from './Common';
import type { Ctx } from './useDeal';

const PRESETS: { id: PresetId; label: string }[] = [
  { id: 'p1', label: 'Giao đúng hàng' },
  { id: 'p2', label: 'Giao sai pin / IMEI' },
  { id: 'p3', label: 'Bên bán từ chối ký quỹ' },
];

/** Bước 1: dán chat hoặc chọn kịch bản mẫu. Không có giao dịch nào thì màn hình này hiện. */
export function StartCard({ busy, error, onStart }: {
  busy: boolean; error: string | null; onStart(b: { chat: string; preset?: PresetId }): void;
}) {
  const [chat, setChat] = useState('');
  return (
    <Card title={TEXT.startTitle} sub={APP_SUBTITLE}>
      <label className="hint" htmlFor="chat">Dán đoạn chat mua bán (tối đa 6.000 ký tự)</label>
      <textarea id="chat" value={chat} onChange={e => setChat(e.target.value)} maxLength={6000} rows={6}
        placeholder="Dán đoạn chat Zalo hoặc Facebook vào đây" style={{ margin: '6px 0 4px' }} />
      <div className="hint" style={{ textAlign: 'right' }}>{chat.length} / 6.000</div>
      <div className="row" style={{ margin: '10px 0' }}>
        <span className="hint">Hoặc thử nhanh:</span>
        {PRESETS.map(p => <button key={p.id} disabled={busy} onClick={() => onStart({ chat: '', preset: p.id })}>{p.label}</button>)}
      </div>
      <button className="primary" disabled={busy} onClick={() => onStart({ chat })}>Lập hợp đồng ký quỹ</button>
      {busy ? <p className="hint" style={{ marginTop: 8 }}>AI đang đọc đoạn chat…</p> : null}
      {error ? <p className="err" role="alert">{error}</p> : null}
      <p className="hint" style={{ marginTop: 12 }}>{TEXT.startFoot}</p>
    </Card>
  );
}

/** Bước 2: bảng cam kết, sửa, hai bên xác nhận hoặc bên bán từ chối. */
export function TermsCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [price, setPrice] = useState<string>(v.price ? String(v.price) : '');
  const dirty = Object.keys(edits).length > 0 || (v.price ? String(v.price) !== price : price !== '');
  const canEdit = role === 'buyer' || role === 'seller';
  const mine = role === 'buyer' || role === 'seller' ? v.confirmed[role] : false;

  const save = () => ctx.run(async (api, id) => {
    const next = await api.editTerms(id, {
      role: role as 'buyer' | 'seller', termsVersion: v.termsVersion,
      terms: v.terms.map(t => ({ key: t.key, value: edits[t.key] ?? t.value })),
      price: price ? Number(price.replace(/\D/g, '')) : null, deadline: v.deadline,
    });
    setEdits({});
    return next;
  });

  return (
    <Card title="Bảng cam kết" sub="Hai bên cùng xem. Ai sửa bảng thì xác nhận của cả hai bên bị xóa, phải xác nhận lại.">
      {v.refusedEscrow || v.warnings.length ? v.warnings.map(w => <Notice key={w} tone="warn">{w}</Notice>) : null}
      <div className="kv"><span>Sản phẩm</span><b>{v.product}</b></div>
      <div className="kv" style={{ alignItems: 'center' }}>
        <span>Giá</span>
        {canEdit && !mine
          ? <input aria-label="Giá" inputMode="numeric" value={price} onChange={e => setPrice(e.target.value)} style={{ maxWidth: 180, textAlign: 'right' }} />
          : <b>{v.price ? money(v.price) : '–'}</b>}
      </div>
      <table className="res">
        <thead><tr><th>Tiêu chí</th><th>Cam kết</th><th>Mức kiểm chứng</th></tr></thead>
        <tbody>
          {v.terms.map(t => (
            <tr key={t.key}>
              <td>{TERM_LABEL[t.key] ?? t.key}{v.canXemKy.includes(t.key) ? <span title="AI không chắc, hãy kiểm tra lại" aria-label="AI không chắc"> ⚠</span> : null}</td>
              <td>
                {canEdit && !mine
                  ? <input aria-label={TERM_LABEL[t.key]} value={edits[t.key] ?? t.value} onChange={e => setEdits(s => ({ ...s, [t.key]: e.target.value }))} />
                  : t.value}
              </td>
              <td><span className={`badge ${t.tier === 1 ? 'b-info' : t.tier === 2 ? 'b-warn' : 'b-mute'}`}>{TIER_BADGE[t.tier]}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
      {v.missingInfo.length ? (
        <p className="hint"><b>Thông tin còn thiếu (gợi ý, không bắt buộc): </b>{v.missingInfo.join('; ')}.</p>
      ) : null}
      <div className="kv"><span>Xác nhận</span>
        <span>Bên mua {v.confirmed.buyer ? '✓' : '…'} · Bên bán {v.confirmed.seller ? '✓' : '…'}</span></div>
      <div className="row" style={{ marginTop: 12 }}>
        {dirty && canEdit ? <button disabled={ctx.busy} onClick={save}>Lưu sửa đổi</button> : null}
        {role === 'buyer' && !v.confirmed.buyer
          ? <button className="primary" disabled={ctx.busy || dirty} onClick={() => ctx.run((a, id) => a.confirm(id, { role: 'buyer', termsVersion: v.termsVersion }))}>Xác nhận và gửi cho bên bán</button> : null}
        {role === 'seller' && !v.confirmed.seller
          ? <button className="primary" disabled={ctx.busy || dirty} onClick={() => ctx.run((a, id) => a.confirm(id, { role: 'seller', termsVersion: v.termsVersion }))}>Xác nhận</button> : null}
        {role === 'seller'
          ? <button className="danger" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.decline(id, { role: 'seller' }))}>Từ chối</button> : null}
      </div>
      {role === 'buyer' && v.confirmed.buyer && !v.confirmed.seller
        ? <p className="hint" style={{ marginTop: 10 }}>Bước này do <b>bên bán</b> làm. <button className="ghost" onClick={() => ctx.setRole('seller')}>Chuyển sang bên bán</button></p> : null}
      <ErrorLine ctx={ctx} />
    </Card>
  );
}

/** Bước 3: khóa toàn bộ giá vào ký quỹ. */
export function FundCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  if (role !== 'buyer') return <WaitFor ctx={ctx} who="buyer" text="Hai bên đã xác nhận. Đang chờ bên mua khóa tiền vào ký quỹ." />;
  return (
    <Card title="Khóa tiền vào ký quỹ" sub="Toàn bộ giá được giữ hộ, chưa chuyển cho bên bán.">
      <Notice tone="info">{TEXT.depositNote}</Notice>
      <div className="kv"><span>Số dư Ví Demo</span><b>{money(v.balances.buyer)}</b></div>
      <div className="kv"><span>Số tiền sẽ khóa</span><b>{v.price ? money(v.price) : '–'}</b></div>
      <div className="kv"><span>Phí</span><b>0đ (bản demo)</b></div>
      {v.deadlines.ship ? <div className="kv"><span>Hạn giao</span><b>{new Date(v.deadlines.ship).toLocaleDateString('vi-VN')}</b></div> : null}
      <div style={{ marginTop: 12 }}>
        <button className="primary" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.fund(id, { role: 'buyer' }))}>
          Khóa {v.price ? money(v.price) : ''} vào ký quỹ
        </button>
      </div>
      <ErrorLine ctx={ctx} />
    </Card>
  );
}
