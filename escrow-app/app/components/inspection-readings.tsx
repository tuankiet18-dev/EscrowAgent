import type { DealResponse } from '../../lib/api-types';
import { TERM_LABEL } from '../../lib/client/labels';

export function InspectionReadings({v}: {v: DealResponse}) {
  const readings=(v.results ?? []).filter(r=>r.verdict!=='unknown');
  if (!readings.length) return null;
  const expected=new Map(v.terms.map(t=>[t.key,t.value]));
  const failures=readings.filter(r=>r.verdict==='fail').length;
  return <div className="dm-readings"><table>
    <caption>{failures ? failures+' tiêu chí lệch cam kết' : 'Các tiêu chí đã đối chiếu'}</caption>
    <thead><tr><th scope="col">Tiêu chí</th><th scope="col">Cam kết</th><th scope="col">Ghi nhận</th></tr></thead>
    <tbody>{readings.map(r=>{
      const percent=r.key==='pin_toi_thieu_pct';
      const unit=(s: string) => percent && /^\d+(?:[.,]\d+)?$/.test(s) ? s+'%' : s;
      return <tr key={r.key}><th scope="row">{TERM_LABEL[r.key]}</th>
        <td>{unit(expected.get(r.key) ?? '—')}</td><td>{r.shown ? unit(r.shown) : 'Đánh giá thủ công'}
        <small className={r.verdict==='fail'?'dm-mismatch':'dm-match'}>{r.verdict==='fail'?'Lệch cam kết':'Khớp'}</small>{r.note && <small>{r.note}</small>}</td></tr>;
    })}</tbody>
  </table></div>;
}
