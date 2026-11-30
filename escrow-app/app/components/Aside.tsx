'use client';
import type { DealResponse } from '../../lib/api-types';
import { ROLE_NAME, SHIP_TEXT, eventText, fmtTime, money } from '../../lib/client/labels';

export function Wallet({ v }: { v: DealResponse }) {
  return (
    <section className="card">
      <h2>{v.product}</h2>
      <p className="sub">Giá {v.price ? money(v.price) : '–'} · phí 0đ (bản demo)</p>
      <div className="tiles">
        <div className="tile"><small>Bên mua</small><b>{money(v.balances.buyer)}</b></div>
        <div className="tile hold"><small>Đang giữ hộ</small><b>{money(v.balances.escrow)}</b></div>
        <div className="tile"><small>Bên bán</small><b>{money(v.balances.seller)}</b></div>
      </div>
    </section>
  );
}

const MILESTONES = ['created', 'picked', 'delivering', 'delivered'] as const;
const MILESTONE_LABEL = ['Chờ lấy', 'Đã lấy', 'Đang giao', 'Đã giao'];
const BAD = ['lost', 'damaged', 'failed', 'returned_to_sender'];

/** Thẻ "Theo dõi vận đơn": cho cả ba vai, mỗi mốc ghi rõ nguồn mô phỏng. */
export function ShipmentCard({ s }: { s: DealResponse['shipments'][number] }) {
  const reached = MILESTONES.map(m => s.history.some(h => h.status === m));
  const bad = s.history.find(h => ['lost', 'damaged', 'returned_to_sender'].includes(h.status));
  return (
    <section className="card" aria-label={`Theo dõi vận đơn ${s.waybill}`}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>Theo dõi vận đơn</h2>
        <span className={`badge ${s.leg === 'out' ? 'b-info' : 'b-warn'}`}>{s.leg === 'out' ? 'Giao đi' : 'Trả về'}</span>
      </div>
      <div className="kv"><span>Mã vận đơn</span><b>{s.waybill}</b></div>
      <div className="track">
        {MILESTONES.map((m, i) => (
          <span key={m} style={{ display: 'contents' }}>
            {i > 0 ? <div className={`bar ${reached[i] ? 'on' : ''}`} /> : null}
            <div className={`n ${reached[i] ? 'on' : ''} ${bad && i === 3 && !reached[3] ? 'bad' : ''}`}>{reached[i] ? '✓' : i + 1}</div>
          </span>
        ))}
      </div>
      <div className="tlabels">{MILESTONE_LABEL.map(l => <span key={l}>{l}</span>)}</div>
      <ul className="hist">
        {[...s.history].reverse().map((h, i) => (
          <li key={i}>
            <span className={BAD.includes(h.status) ? 'bad' : ''}>{SHIP_TEXT[h.status]}</span>
            <span className="row" style={{ gap: 6 }}>
              <time>{fmtTime(h.at)}</time>
              {h.status === 'created' ? null : <span className="sim-tag">mô phỏng</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Timeline({ v }: { v: DealResponse }) {
  return (
    <section className="card">
      <h2>Dòng thời gian</h2>
      <ul className="timeline">
        {[...v.events].reverse().map((e, i) => (
          <li key={i}>
            <time>{fmtTime(e.at)}</time>
            <span className="who">{ROLE_NAME[e.actor]}</span>: {eventText(e, v)}{' '}
            {e.source === 'simulated' ? <span className="sim-tag">nguồn: mô phỏng</span> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
