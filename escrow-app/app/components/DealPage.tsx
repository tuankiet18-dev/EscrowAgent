'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Copy, LockKeyhole, MessageSquareText } from 'lucide-react';
import type { DealResponse } from '../../lib/api-types';
import { ROLE_NAME, eventText, fmtTime, inviteMessage, money, shortCode, stepOf, turnLine } from '../../lib/client/labels';
import { dealLink, getIdentity } from '../../lib/client/identity';
import { ProductFooter, ProductNav } from './product-nav';
import { CountUp, ProductMotion } from './product-motion';
import { DealTerms } from './deal-terms';
import { LinkCheck } from './link-check';
import { ReputationCard } from './reputation-card';
import { InviteWelcome, dismissInviteWelcome, showInviteWelcome } from './invite-welcome';
import { StepperBar } from './Chrome';
import { ShipmentCard } from './Aside';
import { Screen } from './Screen';
import { useJudge } from '../../lib/client/judge';
import { Button, Card, cx } from './ui';
import type { Ctx } from './useDeal';
import { useParty } from './useParty';

/** Người tạo giao dịch gửi link riêng cho bên kia. Hiện tới khi bên kia mở link. Mất link thì tạo link mới (link cũ hết hiệu lực). */
export function InvitePanel({ id, other, joined, run, error, deal }: {
  id: string; other: 'buyer' | 'seller'; joined: boolean; run: Ctx['run']; error: string | null; deal: DealResponse;
}) {
  const [copied, setCopied] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [stored, setStored] = useState<string | undefined>(() => getIdentity(id)?.invite);
  const name = ROLE_NAME[other].toLowerCase();
  const link = stored ? dealLink(id, stored) : null;
  const copy = async () => {
    if (!link) return;
    try { await navigator.clipboard.writeText(link); } catch { /* chọn thủ công */ }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };
  const copyMessage = async () => {
    if (!link) return;
    try { await navigator.clipboard.writeText(inviteMessage(deal, link)); } catch { /* chọn thủ công */ }
    setCopiedMessage(true); setTimeout(() => setCopiedMessage(false), 2000);
  };
  const renew = async () => {
    const ok = await run(async a => { const r = await a.rotateInvite(id); setStored(r.inviteToken); return a.getDeal(id); });
    if (ok) setCopied(false);
  };
  return (
    <Card title={`Mời ${name} vào giao dịch`} eyebrow="Bước đầu tiên">
      <p className="max-w-xl text-[15px] leading-relaxed text-ink-900/75">Gửi link này cho {name} qua Zalo hoặc Facebook. Họ mở link{process.env.NEXT_PUBLIC_REQUIRE_LOGIN === '1' ? ' và đăng nhập' : ''} là thấy đúng giao dịch này.</p>
      {link ? (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input readOnly aria-label={`Link mời ${name}`} value={link} onFocus={e => e.currentTarget.select()}
            className="min-w-0 flex-1 rounded-md border-0 bg-cream-50 px-3.5 py-2.5 font-mono text-[13px] text-ink-900 ring-1 ring-ink-900/20" />
          <Button variant="primary" onClick={copy}>{copied ? <><Check className="size-4" />Đã sao chép</> : <><Copy className="size-4" />Sao chép link</>}</Button>
        </div>
      ) : null}
      {link ? (
        <div className="mt-3">
          <Button variant="ghost" onClick={copyMessage}>{copiedMessage ? <><Check className="size-4" />Đã sao chép tin mời</> : <><MessageSquareText className="size-4" />Sao chép tin mời có tóm tắt</>}</Button>
          <p className="mt-1.5 text-xs text-ink-900/60">Tin gồm tên hàng, giá, điều kiện chính và link, để {name} đọc là hiểu ngay.</p>
        </div>
      ) : (
        <p className="mt-4 text-sm text-ink-900/70">Trình duyệt này không còn giữ link mời. Tạo link mới để gửi lại.</p>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm text-ink-900/70" aria-live="polite">
          <span className={cx('size-2 rounded-full', joined ? 'bg-vault-500' : 'animate-pulse bg-amber-500')} />
          {joined ? `${ROLE_NAME[other]} đã vào giao dịch.` : `Chờ ${name} mở link…`}
        </p>
        {!joined ? <button type="button" onClick={renew} className="text-sm font-semibold text-brand-600 underline underline-offset-4">{link ? 'Đổi sang link mới' : 'Tạo link mới'}</button> : null}
      </div>
      {error ? <p role="alert" className="mt-2 text-sm font-medium text-coral-600">{error}</p> : null}
    </Card>
  );
}

/**
 * Trang giao dịch cho một người: vai cố định theo link, không đổi qua lại. Bên kia làm gì, trang tự cập nhật.
 * Những việc nằm ngoài hệ thống (đơn vị vận chuyển, nhân viên DealMate) mô phỏng ở /mo-phong, chỉ mở ở chế độ giám khảo.
 */
export default function DealPage({ id }: { id: string }) {
  const d = useParty(id);
  const { v } = d;
  const [welcomed, setWelcomed] = useState(false);

  if (!d.ready) {
    return <Shell><div role="status" aria-label="Đang mở giao dịch" className="space-y-4 py-6"><div className="dm-skeleton h-10 w-2/3"/><div className="dm-skeleton h-24"/><div className="dm-skeleton h-56"/></div></Shell>;
  }
  if (d.needLogin) {
    return (
      <Shell>
        <Card title="Đăng nhập để vào giao dịch" eyebrow="Cần tài khoản">
          <p className="max-w-xl text-[15px] leading-relaxed text-ink-900/75">DealMate cần biết bạn là ai để gắn đúng vai người mua hay người bán trong giao dịch này. Đăng nhập (hoặc tạo tài khoản) rồi bạn sẽ quay lại đúng giao dịch.</p>
          <div className="mt-5 flex gap-3"><Link href={`/dang-nhap?next=${encodeURIComponent('/d/' + id)}`} className="rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">Đăng nhập</Link></div>
        </Card>
      </Shell>
    );
  }
  if (d.missing || !v) {
    return (
      <Shell>
        <Card title="Không mở được giao dịch" eyebrow="Link chưa đúng">
          <p className="max-w-xl text-[15px] leading-relaxed text-ink-900/75">Link không đúng, đã hết hạn, hoặc giao dịch này không nằm trên trình duyệt này. Hãy mở lại đúng link mà người kia gửi cho bạn.</p>
          <div className="mt-5 flex gap-3"><Link href="/giao-dich" className="rounded-md border border-ink-900 px-4 py-2.5 text-sm font-semibold hover:bg-brand-600 hover:text-white">Giao dịch của tôi</Link></div>
        </Card>
      </Shell>
    );
  }

  if (!welcomed && showInviteWelcome(v)) {
    return (
      <Shell busy={d.busy} dealId={v.dealId}>
        <InviteWelcome deal={v} onContinue={() => { dismissInviteWelcome(v.dealId); setWelcomed(true); }}
          onDecline={() => d.run((a, did) => a.decline(did, { role: 'seller' }))} />
      </Shell>
    );
  }
  const you = v.viewerRole ?? 'buyer';
  const other = you === 'buyer' ? 'seller' : 'buyer';
  const ctx: Ctx = { api: d.api, v, role: you, setRole: () => {}, busy: d.busy, error: d.error, run: d.run, fail: d.setError, fixed: true };
  return (
    <Shell busy={d.busy} dealId={v.dealId}>
      <Link href="/giao-dich" className="dm-back"><ArrowLeft size={17}/> Giao dịch của tôi</Link>
      <header className="dm-heading"><div><small className="dm-reference">{shortCode(v.dealId)}</small>
        <h1>{v.product}</h1><p>{ROLE_NAME[you]} · {turnLine(v,you)}{v.price!==null && <> · {money(v.price)}</>}</p>
      </div><DealTerms v={v}/></header>
      <div className="dm-directory"><div aria-busy={d.busy} className="min-w-0 space-y-4">
        <StepperBar current={stepOf(v)} />
        <ReputationCard who={other} reputation={v.counterparty?.reputation ?? null} />
        <p className="dm-mobile-held">Đang giữ hộ <strong>{money(v.balances.escrow)}</strong></p>
        {!v.parties?.[other] && v.state === 'DRAFT' ? <InvitePanel id={v.dealId} other={other} joined={false} run={d.run} error={d.error} deal={v} /> : null}
        <div key={v.state} className="dm-action"><Screen ctx={ctx} onNew={() => { window.location.href = '/#bat-dau'; }} /></div>
      </div><aside className="min-w-0 space-y-4">
        <section className="dm-cover" aria-label="Khoản giữ hộ"><div className="dm-caption"><LockKeyhole size={20}/> Khoản giữ hộ</div>
          <strong className="dm-amount"><CountUp value={v.balances.escrow} format={money}/></strong>
          <div className="dm-moneyline" aria-hidden="true"><i data-held={v.balances.escrow>0}/></div>
          <dl><div><dt>Ví của bạn</dt><dd>{money(v.balances[you] ?? 0)}</dd></div></dl></section>
        {[...v.shipments].reverse().map(s=><ShipmentCard key={s.waybill} s={s} showSource={false}/>)}
        <LinkCheck dealId={v.dealId}/>
      </aside></div>
      <section className="dm-history" data-appear><h2>Nhật ký giao dịch</h2><ol>
        {v.events.map((e,i)=><li key={i}><div>{eventText(e,v)}</div><small>{e.actor===you?'Bạn':ROLE_NAME[e.actor]} · <time>{fmtTime(e.at)}</time></small></li>).reverse()}
      </ol></section>
    </Shell>
  );
}

function Shell({ children, busy, dealId }: { children: React.ReactNode; busy?: boolean; dealId?: string }) {
  const judge = useJudge();
  return <div className="dm-product"><ProductNav current="/giao-dich"/>
    {busy && <div role="progressbar" aria-label="Đang xử lý" className="fixed inset-x-0 top-0 z-50 h-1 animate-pulse bg-brand-600"/>}
    <ProductMotion key={dealId ?? 'loading'}><main id="product-content" tabIndex={-1} className="dm-wrap dm-interior">{children}</main></ProductMotion>
    <ProductFooter>{dealId && judge && <Link href={'/mo-phong?deal='+encodeURIComponent(dealId)}>Bảng vận hành</Link>}</ProductFooter></div>;
}
