'use client';
import Link from 'next/link';
import { useJudge } from '../../lib/client/judge';
import { ROLE_NAME, turnLine } from '../../lib/client/labels';
import type { RoleName } from '../../lib/api-types';
import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, ErrorText, Notice } from './ui';
import type { Ctx } from './useDeal';

export { Card, Notice };

export function ErrorLine({ ctx }: { ctx: Ctx }) {
  return ctx.error ? <ErrorText>{ctx.error}</ErrorText> : null;
}

/** Chưa đến lượt bạn: nói rõ đang chờ ai làm gì. Có danh tính riêng thì không đổi vai; bản dùng thử một người xem cả hai bên thì có nút chuyển. */
export function WaitFor({ ctx, who, text }: { ctx: Ctx; who: RoleName; text: string }) {
  const name = ROLE_NAME[who].toLowerCase();
  const sim = who === 'carrier' || who === 'arbiter';
  const judge = useJudge();
  const [copied, setCopied] = useState(false);
  const person = who === 'buyer' || who === 'seller';
  const reminder = person ? `Giao dịch "${ctx.v.product}" trên DealMate: ${turnLine(ctx.v, who as 'buyer' | 'seller').replace('Đến lượt bạn', 'Đang chờ bạn')} Bạn mở link giao dịch của mình để làm tiếp nhé.` : '';
  const copy = async () => { try { await navigator.clipboard.writeText(reminder); } catch { /* chọn thủ công */ } setCopied(true); setTimeout(() => setCopied(false), 2000); };
  return (
    <Card title={`Đang chờ ${name}`} eyebrow="Chưa đến lượt bạn">
      <p className="max-w-xl text-[15px] leading-relaxed text-ink-900/80">{text}</p>
      {ctx.fixed && person ? (
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-dashed border-cream-100 pt-4">
          <Button onClick={copy}>{copied ? <><Check className="size-4" />Đã sao chép</> : <><Copy className="size-4" />Sao chép lời nhắc gửi {name}</>}</Button>
          <span className="text-sm text-ink-900/60">Trang tự cập nhật ngay khi bên kia làm xong. Muốn nhắc nhanh thì gửi lời nhắc qua Zalo hoặc Facebook.</span>
        </div>
      ) : ctx.fixed ? (
        <div className="mt-5 border-t border-dashed border-cream-100 pt-4 text-sm text-ink-900/60">
          Trang tự cập nhật ngay khi {sim ? name : 'bên kia'} làm xong.
          {sim && judge ? <> Chế độ giám khảo: <Link className="font-semibold text-brand-600 underline underline-offset-4" href={`/mo-phong?deal=${ctx.v.dealId}`}>mở bảng mô phỏng</Link> để thay {name}.</> : null}
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-dashed border-cream-100 pt-4">
          <span className="text-xs text-ink-900/55">Bản dùng thử:</span>
          <Button onClick={() => ctx.setRole(who)}>
            {who === 'carrier' ? 'Mở bảng vận chuyển mô phỏng' : `Chuyển sang ${name}`}
          </Button>
        </div>
      )}
    </Card>
  );
}
