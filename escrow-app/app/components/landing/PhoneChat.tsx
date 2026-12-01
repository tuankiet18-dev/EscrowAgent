import type { CSSProperties, ReactNode } from 'react';
import { Check, Lock } from 'lucide-react';

const at = (s: number) => ({ '--d': `${s}s` }) as CSSProperties;

function Bubble({ side, delay, children }: { side: 'them' | 'me'; delay: number; children: ReactNode }) {
  return (
    <div style={at(delay)} className={side === 'me'
      ? 'msg ml-auto max-w-[80%] rounded-2xl rounded-br-md bg-brand-600 px-3.5 py-2.5 text-[14px] leading-snug text-white'
      : 'msg mr-auto max-w-[80%] rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 text-[14px] leading-snug text-ink-900'}>
      {children}
    </div>
  );
}

/**
 * Cuộc trò chuyện mẫu: hai người chốt giá, DealMate chen vào làm chứng. Chỉ để minh họa, không phải dữ liệu thật.
 * Các tin hiện lần lượt một lần khi mở trang (tắt khi người dùng giảm chuyển động).
 */
export function PhoneChat() {
  return (
    <figure className="mx-auto w-full max-w-[22rem]" aria-label="Ví dụ một cuộc trò chuyện mua bán có DealMate làm chứng">
      <div className="overflow-hidden rounded-[1.75rem] bg-ink-900 p-2 shadow-[0_24px_48px_-24px_rgb(14_23_38/0.5)]">
        <div className="rounded-[1.4rem] bg-cream-50">
          <div className="flex items-center gap-2.5 border-b border-cream-100 px-4 py-3">
            <span aria-hidden className="grid size-8 place-items-center rounded-full bg-brand-100 text-[13px] font-semibold text-brand-700">H</span>
            <div className="leading-tight">
              <div className="text-[14px] font-semibold text-ink-900">Anh Hưng</div>
              <div className="text-[12px] text-ink-900/55">Người bán</div>
            </div>
          </div>
          <div className="flex min-h-[21rem] flex-col gap-2.5 px-3 py-4">
            <Bubble side="them" delay={0.3}>Máy còn bảo hành 6 tháng nha, giá 15 triệu.</Bubble>
            <Bubble side="me" delay={1.1}>Ok chốt. Mình dùng DealMate giữ tiền nhé.</Bubble>
            <div style={at(1.9)} className="msg rounded-2xl bg-ink-900 px-3.5 py-3 text-[13.5px] leading-snug text-white">
              <div className="mb-1.5 flex items-center gap-1.5 text-[13px] font-semibold"><Lock aria-hidden className="size-3.5 text-vault-400" />DealMate</div>
              <div className="text-slate-200">iPhone 15 Pro 256GB, pin từ 90%, IMEI đuôi 8842. Giá 15.000.000đ. Hai bên đồng ý thì mình giữ tiền.</div>
            </div>
            <div style={at(2.9)} className="msg rounded-2xl bg-ink-900 px-3.5 py-3 text-[13.5px] leading-snug text-white">
              <div className="flex items-center gap-1.5 font-semibold"><Check aria-hidden className="size-4 text-vault-400" />Hai bên đã đồng ý</div>
              <div className="mt-0.5 text-slate-200">15.000.000đ đang được giữ hộ. Người bán gửi hàng đi nhé.</div>
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}
