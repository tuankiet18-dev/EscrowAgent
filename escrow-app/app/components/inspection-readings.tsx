'use client';
import {useState} from 'react';
import type {DealResponse} from '../../lib/api-types';
import {firstTermNumber} from '../../lib/domain/terms';
import {TERM_LABEL, shownLabel} from '../../lib/client/labels';

function percentage(value?: string | null) {
  const match = value?.trim().match(/^(\d+(?:[.,]\d+)?)\s*%?$/);
  return match ? Number(match[1].replace(',', '.')) : null;
}

export function InspectionReadings({v}: {v: DealResponse}) {
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const results = v.results ?? [];
  if (!results.length) return null;
  const confirmed = results.filter(row => row.verdict !== 'unknown');
  const mismatches = confirmed.filter(row => row.verdict === 'fail');
  const pending = v.terms.filter(term => !confirmed.some(row => row.key === term.key)).length;
  const visible = onlyDifferences ? mismatches : confirmed;
  const terms = new Map(v.terms.map(term => [term.key, term.value]));

  return <section className="dm-readings" aria-label="Đối chiếu tiêu chí">
    <div className="dm-filters" role="group" aria-label="Lọc kết quả kiểm hàng">
      <button type="button" aria-pressed={!onlyDifferences} onClick={()=>setOnlyDifferences(false)}>Tất cả tiêu chí</button>
      <button type="button" aria-pressed={onlyDifferences} onClick={()=>setOnlyDifferences(true)}>Chỉ xem điểm lệch ({mismatches.length})</button>
    </div>
    {visible.length ? <table>
      <caption>{mismatches.length ? mismatches.length+' tiêu chí lệch cam kết' : 'Các tiêu chí đã đối chiếu'}</caption>
      <thead><tr><th scope="col">Tiêu chí</th><th scope="col">Cam kết</th><th scope="col">Ghi nhận</th></tr></thead>
      <tbody>{visible.map(row=>{
        const expected = terms.get(row.key);
        const battery = row.key === 'pin_toi_thieu_pct';
        const threshold = battery && expected ? firstTermNumber(expected) : null;
        const observed = battery ? percentage(row.shown) : null;
        const failed = row.verdict === 'fail';
        const gap = failed && row.source !== 'buyer' && row.source !== 'buyer_after_unknown' && threshold !== null && observed !== null && threshold > observed
          ? (threshold-observed).toLocaleString('vi-VN') : null;
        return <tr key={[row.key,row.verdict,row.shown].join(':')} className={failed ? 'dm-difference' : undefined}>
          <th scope="row">{TERM_LABEL[row.key]}</th><td>{battery && expected && /^\d+$/.test(expected) ? expected+'%' : expected ?? '—'}</td>
          <td>{observed !== null ? observed+'%' : shownLabel(row.key, row.shown) || 'Đánh giá thủ công'}
            <small className={failed ? 'dm-mismatch' : 'dm-match'}>{failed ? 'Lệch cam kết' : 'Khớp'}</small>
            {gap && <small>Thấp hơn {gap} điểm phần trăm{percentage(expected) !== threshold && ' so với ngưỡng đối chiếu '+threshold+'%'}</small>}{row.note && <small>{row.note}</small>}
          </td></tr>;
      })}</tbody></table> : <p role="status">{onlyDifferences ? 'Chưa có điểm lệch được ghi nhận.' : 'Chưa có tiêu chí đã đối chiếu.'}</p>}
    {pending > 0 && <p className="dm-pending">{pending} tiêu chí cần xác nhận bên dưới.</p>}
  </section>;
}
