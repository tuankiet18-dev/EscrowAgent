'use client';
import { useRef } from 'react';
import { FileText, X } from 'lucide-react';
import type { DealResponse } from '../../lib/api-types';
import { TERM_LABEL, money } from '../../lib/client/labels';

export function DealTerms({v}: {v:DealResponse}) {
  const trigger=useRef<HTMLButtonElement>(null);
  const ref=useRef<HTMLDialogElement>(null);
  return <><button ref={trigger} type="button" className="dm-button dm-outline" onClick={()=>ref.current?.showModal()}><FileText/> Xem cam kết</button>
    <dialog ref={ref} onClose={()=>trigger.current?.focus({preventScroll:true})}
      onClick={event=>{
        const dialog = event.currentTarget;
        if (event.target !== dialog) return;
        const box = dialog.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
      }} className="dm-dialog" aria-labelledby="dm-terms-title">
      <div className="dm-dialog-head"><h2 id="dm-terms-title">Cam kết mua bán</h2><button aria-label="Đóng cam kết" onClick={()=>ref.current?.close()}><X/></button></div>
      <p>{v.product}</p><dl><div><dt>Giá giao dịch</dt><dd>{v.price===null?'Chưa chốt':money(v.price)}</dd></div>
      {v.terms.map(t=><div key={t.key}><dt>{TERM_LABEL[t.key]}</dt><dd>{t.value}</dd></div>)}</dl>
    </dialog></>;
}
