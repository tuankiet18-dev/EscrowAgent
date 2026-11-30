'use client';
import { Clock } from 'lucide-react';
import { ROLE_NAME } from '../../lib/client/labels';
import type { RoleName } from '../../lib/api-types';
import { Button, Card, ErrorText, Notice } from './ui';
import type { Ctx } from './useDeal';

export { Card, Notice };

export function ErrorLine({ ctx }: { ctx: Ctx }) {
  return ctx.error ? <ErrorText>{ctx.error}</ErrorText> : null;
}

/** Vai hiện tại không phải vai cần làm: nói rõ ai đang làm gì và có nút chuyển vai. */
export function WaitFor({ ctx, who, text }: { ctx: Ctx; who: RoleName; text: string }) {
  const name = ROLE_NAME[who].toLowerCase();
  return (
    <Card title={`Đang chờ ${name}`} icon={<Clock className="size-5" />}>
      <Notice tone="info">{text}</Notice>
      <Button onClick={() => ctx.setRole(who)}>
        {who === 'carrier' ? 'Mở bảng vận chuyển mô phỏng' : `Chuyển sang ${name}`}
      </Button>
    </Card>
  );
}
