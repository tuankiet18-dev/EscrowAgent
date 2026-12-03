'use client';

import { useState } from 'react';
import { ArrowRight, FileText, MessageSquareText, ShieldAlert } from 'lucide-react';
import { APP_NAME } from '../../../lib/config';
import { money } from '../../../lib/client/labels';

const quotes = {
  accessories: 'kèm dây đeo và sạc',
  price: 'giá 1,2 triệu',
  risk: 'Bạn chuyển cọc trước 200 nghìn để mình giữ hàng nhé.',
};
const sellerTerms = `Máy ảnh cũ ${quotes.accessories}, ${quotes.price}.`;
const buyerReply = `Mình chốt giá đó, dùng ${APP_NAME} giữ tiền nhé.`;

export const AI_EXAMPLE_CHAT = [
  `Người bán: ${sellerTerms} ${quotes.risk}`,
  `Người mua: ${buyerReply}`,
].join('\n');

export function AiPreview() {
  const [selected, setSelected] = useState<keyof typeof quotes>('accessories');

  return <section className="dm-ai-preview" aria-label="AI đọc gì từ đoạn chat?">
    <section className="dm-ai-source" id="dm-ai-source" aria-labelledby="dm-ai-source-title">
      <h3 id="dm-ai-source-title"><MessageSquareText size={18} aria-hidden /> Đoạn chat gốc</h3>
      <div className="dm-ai-chat">
        <div><strong>Người bán</strong>
          <p>Máy ảnh cũ <mark data-highlight={selected === 'accessories'}>{quotes.accessories}</mark>, <mark data-highlight={selected === 'price'}>{quotes.price}</mark>.</p>
          <p><mark className="dm-ai-risk-quote" data-highlight={selected === 'risk'}>{quotes.risk}</mark></p>
        </div>
        <div><strong>Người mua</strong><p>{buyerReply}</p></div>
      </div>
    </section>
    <span className="dm-ai-bridge" aria-hidden><ArrowRight size={22} /></span>
    <section className="dm-ai-result" aria-labelledby="dm-ai-result-title">
      <h3 id="dm-ai-result-title"><FileText size={18} aria-hidden /> Cam kết từ chat</h3>
      <p className="dm-ai-instruction">Chọn điều khoản hoặc cảnh báo để xem câu gốc.</p>
      <div className="dm-ai-terms">
        <button type="button" aria-controls="dm-ai-source" aria-pressed={selected === 'price'} onClick={() => setSelected('price')}>
          <span>Giá giao dịch</span><strong>{money(1_200_000)}</strong>
        </button>
        <button type="button" aria-controls="dm-ai-source" aria-pressed={selected === 'accessories'} onClick={() => setSelected('accessories')}>
          <span>Phụ kiện</span><strong>Dây đeo và sạc</strong>
        </button>
      </div>
      <button type="button" className="dm-ai-warning" aria-controls="dm-ai-source" aria-pressed={selected === 'risk'} onClick={() => setSelected('risk')}>
        <ShieldAlert size={18} aria-hidden /> <strong>Yêu cầu chuyển cọc trước</strong>
      </button>
      <p className="dm-ai-selected-quote sr-only max-sm:not-sr-only" aria-live="polite"><strong>Câu gốc</strong> <q>{quotes[selected]}</q></p>
    </section>
  </section>;
}
