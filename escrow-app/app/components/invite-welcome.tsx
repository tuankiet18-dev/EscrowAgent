'use client';
import { LockKeyhole } from 'lucide-react';
import type { DealResponse } from '../../lib/api-types';
import { APP_NAME } from '../../lib/config';
import { ROLE_NAME, money } from '../../lib/client/labels';
import { Button } from './ui';
import { LinkCheck } from './link-check';
import { ReputationCard } from './reputation-card';

const key = (id: string) => `dm-welcome-${id}`;

/** Chỉ chào bên được mời, khi giao dịch còn nháp, bên này chưa đồng ý và chưa bấm "Xem cam kết". */
export function showInviteWelcome(v: Pick<DealResponse, 'dealId' | 'state' | 'viewerRole' | 'creatorRole' | 'confirmed'>): boolean {
  if (!v.viewerRole || !v.creatorRole || v.viewerRole === v.creatorRole) return false;
  if (v.state !== 'DRAFT' || v.confirmed[v.viewerRole]) return false;
  try { return sessionStorage.getItem(key(v.dealId)) === null; } catch { return true; }
}
export function dismissInviteWelcome(id: string) {
  try { sessionStorage.setItem(key(id), '1'); } catch { /* trình duyệt chặn lưu: màn chào sẽ hiện lại, không sao */ }
}

const STEPS = {
  seller: ['Xem cam kết người mua đề xuất: hàng gì, giá, điều kiện nhận hàng.', 'Đồng ý, sửa hoặc từ chối. Chưa ai mất tiền ở bước này.', `Người mua đặt tiền vào ${APP_NAME}, rồi bạn mới giao hàng. Tiền về ví sau khi người mua nhận đúng hàng.`],
  buyer: ['Xem cam kết người bán đề xuất: hàng gì, giá, điều kiện nhận hàng.', `Đồng ý rồi đặt tiền vào ${APP_NAME}. Người bán chỉ giao hàng khi tiền đã được giữ.`, 'Nhận hàng, kiểm tra theo cam kết. Tiền chỉ chuyển cho người bán khi hàng đúng.'],
} as const;

export function InviteWelcome({ deal: v, onContinue, onDecline, host }: {
  deal: DealResponse; onContinue: () => void; onDecline: () => void; host?: string;
}) {
  const you = v.viewerRole === 'seller' ? 'seller' : 'buyer';
  const inviter = ROLE_NAME[v.creatorRole ?? (you === 'buyer' ? 'seller' : 'buyer')];
  return (
    <section className="dm-welcome" aria-label="Lời mời giao dịch">
      <h1><LockKeyhole className="size-6" aria-hidden /> {inviter} mời bạn vào giao dịch giữ tiền</h1>
      <div className="dm-welcome-card">
        <strong>{v.product}</strong>
        {v.price !== null ? <span>{money(v.price)}</span> : null}
      </div>
      <ol className="dm-welcome-steps">{STEPS[you].map(s => <li key={s}>{s}</li>)}</ol>
      <p className="dm-welcome-free">Tham gia không mất phí.</p>
      <ReputationCard who={v.creatorRole ?? 'seller'} reputation={v.counterparty?.reputation ?? null} />
      <LinkCheck dealId={v.dealId} host={host} />
      <div className="dm-welcome-actions">
        <Button variant="primary" onClick={onContinue}>Xem cam kết</Button>
        {you === 'seller' ? <Button variant="danger" onClick={onDecline}>Từ chối</Button> : null}
      </div>
    </section>
  );
}
