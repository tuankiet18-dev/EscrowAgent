'use client';
import {useEffect, useRef} from 'react';
import Link from 'next/link';
import {ArrowRight, LockKeyhole, X} from 'lucide-react';
import type {DealResponse} from '../../lib/api-types';
import {eventText, fmtTime, isFinal, money, needsRole, ROLE_NAME, turnLine} from '../../lib/client/labels';

export function QuickReceipt({deal, stateLabel, error, onRetry, onClose}: {
  deal:DealResponse | null; stateLabel:string; error:boolean; onRetry:()=>void; onClose:()=>void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(()=>{ ref.current?.showModal(); },[]);
  return <dialog ref={ref} className="dm-dialog dm-receipt" aria-labelledby="dm-receipt-title" onClose={onClose}
    onClick={event=>{
      const dialog=event.currentTarget;
      if(event.target !== dialog) return;
      const {left,right,top,bottom}=dialog.getBoundingClientRect();
      if(event.clientX<left || event.clientX>right || event.clientY<top || event.clientY>bottom) dialog.close();
    }}>
    <div className="dm-dialog-head"><h2 id="dm-receipt-title">Phiếu giữ hộ</h2>
      <button type="button" aria-label="Đóng phiếu" onClick={()=>ref.current?.close()}><X/></button></div>
    {error ? <div role="alert"><p>Chưa tải được khoản giữ hộ này.</p><button type="button" className="dm-button dm-outline" onClick={onRetry}>Tải lại</button></div>
      : deal ? <ReceiptDetails deal={deal} stateLabel={stateLabel}/>
      : <p role="status">Đang cập nhật phiếu giữ hộ…</p>}
  </dialog>;
}

function ReceiptDetails({deal, stateLabel}: {deal:DealResponse; stateLabel:string}) {
  const last = deal.events.at(-1);
  const next = needsRole(deal);
  const nextLabel = isFinal(deal) ? 'Giao dịch đã kết thúc.' : deal.viewerRole ? turnLine(deal, deal.viewerRole)
    : next ? 'Đang chờ '+ROLE_NAME[next].toLowerCase()+'.' : 'Đang chờ cập nhật.';

  return <>
    <div className="dm-receipt-total"><span><LockKeyhole size={16}/>Đang giữ hộ</span><strong>{money(deal.balances.escrow)}</strong></div>
    <h3>{deal.product}</h3><small className="dm-reference">{deal.dealId}</small>
    <dl><div><dt>Trạng thái</dt><dd>{stateLabel}</dd></div><div><dt>Bước tiếp theo</dt><dd>{nextLabel}</dd></div>
      <div><dt>Cập nhật gần nhất</dt><dd>{last ? <>{eventText(last,deal)}<time dateTime={new Date(last.at).toISOString()}>{fmtTime(last.at)}</time></> : 'Chưa có sự kiện'}</dd></div>
    </dl>
    <Link href={'/d/'+encodeURIComponent(deal.dealId)} className="dm-button dm-dark">Mở giao dịch <ArrowRight/></Link>
  </>;
}
