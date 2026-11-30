'use client';
import type { ReactNode } from 'react';
import { ROLE_NAME } from '../../lib/client/labels';
import type { RoleName } from '../../lib/api-types';
import type { Ctx } from './useDeal';

export function Card({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      {sub ? <p className="sub">{sub}</p> : null}
      {children}
    </section>
  );
}

export function Notice({ tone, children }: { tone: 'info' | 'ok' | 'warn' | 'bad'; children: ReactNode }) {
  return <p className={`notice n-${tone}`}>{children}</p>;
}

export function ErrorLine({ ctx }: { ctx: Ctx }) {
  return ctx.error ? <p className="err" role="alert">{ctx.error}</p> : null;
}

/** Vai hiện tại không phải vai cần làm: nói rõ ai đang làm gì và có nút chuyển vai. */
export function WaitFor({ ctx, who, text }: { ctx: Ctx; who: RoleName; text: string }) {
  const name = ROLE_NAME[who].toLowerCase();
  return (
    <Card title={`Đang chờ ${name}`}>
      <Notice tone="info">{text}</Notice>
      <button onClick={() => ctx.setRole(who)}>
        {who === 'carrier' ? 'Mở bảng vận chuyển mô phỏng' : `Chuyển sang ${name}`}
      </button>
    </Card>
  );
}
