'use client';
import Link from 'next/link';
import { ROLE_NAME } from '../../lib/client/labels';
import type { RoleName } from '../../lib/api-types';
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
  return (
    <Card title={`Đang chờ ${name}`} eyebrow="Chưa đến lượt bạn">
      <p className="max-w-xl text-[15px] leading-relaxed text-ink-900/80">{text}</p>
      {ctx.fixed ? (
        <div className="mt-5 border-t border-dashed border-cream-100 pt-4 text-sm text-ink-900/60">
          Trang tự cập nhật ngay khi {sim ? name : 'bên kia'} làm xong.
          {sim ? <> Bản dùng thử: <Link className="font-semibold text-brand-600 underline underline-offset-4" href={`/mo-phong?deal=${ctx.v.dealId}`}>mở bảng mô phỏng</Link> để thay {name}.</> : null}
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
