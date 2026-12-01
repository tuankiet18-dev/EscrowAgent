'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Check, Copy, Plus } from 'lucide-react';
import { APP_NAME, APP_TAGLINE } from '../../lib/config';
import { ROLE_NAME, TEXT, money, needsRole, stepOf, turnLine } from '../../lib/client/labels';
import { dealLink, getIdentity } from '../../lib/client/identity';
import { AccountMenu } from './AccountMenu';
import { Aside, StepperBar } from './Chrome';
import { Screen } from './Screen';
import { useJudge } from '../../lib/client/judge';
import { Button, Card, cx } from './ui';
import { DemoStrip, Mark } from './landing/Sections';
import type { Ctx } from './useDeal';
import { useParty } from './useParty';

/** Thanh trên của trang giao dịch: logo, bạn là ai, lối sang danh sách và tạo mới. */
export function AppBar({ you }: { you?: 'buyer' | 'seller' }) {
  return (
    <header className="border-b border-cream-100 bg-white text-ink-900">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" aria-label="Về trang chủ" className="flex items-center gap-2.5">
          <Mark />
          <span className="font-display text-[1.35rem] font-semibold tracking-tight">{APP_NAME}</span>
        </Link>
        <nav aria-label="Tài khoản" className="flex items-center gap-2 sm:gap-4">
          {you ? <span className="rounded-full bg-brand-50 px-3 py-1 text-sm text-brand-700"><span className="max-sm:hidden">Bạn là </span><b className="font-semibold">{ROLE_NAME[you]}</b></span> : null}
          <Link href="/giao-dich" className="hidden text-sm font-medium text-ink-900/75 hover:text-ink-900 sm:inline">Giao dịch của tôi</Link>
          <AccountMenu className="max-sm:[&>span:first-child]:hidden" />
          <Link href="/#bat-dau" className="inline-flex items-center gap-1.5 rounded-lg bg-ink-900 px-3 py-2 text-sm font-semibold text-white hover:bg-ink-800"><Plus className="size-4" /><span className="max-sm:sr-only">Giao dịch mới</span></Link>
        </nav>
      </div>
    </header>
  );
}

/** Người tạo giao dịch gửi link riêng cho bên kia. Hiện tới khi bên kia mở link. Mất link thì tạo link mới (link cũ hết hiệu lực). */
function InvitePanel({ id, other, joined, run, error }: {
  id: string; other: 'buyer' | 'seller'; joined: boolean; run: Ctx['run']; error: string | null;
}) {
  const [copied, setCopied] = useState(false);
  const [stored, setStored] = useState<string | undefined>(() => getIdentity(id)?.invite);
  const name = ROLE_NAME[other].toLowerCase();
  const link = stored ? dealLink(id, stored) : null;
  const copy = async () => {
    if (!link) return;
    try { await navigator.clipboard.writeText(link); } catch { /* chọn thủ công */ }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };
  const renew = async () => {
    const ok = await run(async a => { const r = await a.rotateInvite(id); setStored(r.inviteToken); return a.getDeal(id); });
    if (ok) setCopied(false);
  };
  return (
    <Card title={`Mời ${name} vào giao dịch`} eyebrow="Bước đầu tiên">
      <p className="max-w-xl text-[15px] leading-relaxed text-ink-900/75">Gửi link này cho {name} qua Zalo hoặc Facebook. Họ mở link, đăng nhập{process.env.NEXT_PUBLIC_REQUIRE_LOGIN === '1' ? '' : ' (hoặc không cần)'} là thấy đúng giao dịch này.</p>
      {link ? (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input readOnly aria-label={`Link mời ${name}`} value={link} onFocus={e => e.currentTarget.select()}
            className="min-w-0 flex-1 rounded-md border-0 bg-cream-50 px-3.5 py-2.5 font-mono text-[13px] text-ink-900 ring-1 ring-ink-900/20" />
          <Button variant="primary" onClick={copy}>{copied ? <><Check className="size-4" />Đã sao chép</> : <><Copy className="size-4" />Sao chép link</>}</Button>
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

  if (!d.ready) {
    return <Shell><p className="py-24 text-center text-ink-900/60">Đang mở giao dịch…</p></Shell>;
  }
  if (d.needLogin) {
    return (
      <Shell>
        <Card title="Đăng nhập để vào giao dịch" eyebrow="Cần tài khoản">
          <p className="max-w-xl text-[15px] leading-relaxed text-ink-900/75">DealMate cần biết bạn là ai để gắn đúng vai người mua hay người bán trong giao dịch này. Đăng nhập (hoặc tạo tài khoản) rồi bạn sẽ quay lại đúng giao dịch.</p>
          <div className="mt-5 flex gap-3"><Link href={`/dang-nhap?next=${encodeURIComponent('/d/' + id)}`} className="rounded-md bg-ink-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ink-800">Đăng nhập</Link></div>
        </Card>
      </Shell>
    );
  }
  if (d.missing || !v) {
    return (
      <Shell>
        <Card title="Không mở được giao dịch" eyebrow="Link chưa đúng">
          <p className="max-w-xl text-[15px] leading-relaxed text-ink-900/75">Link không đúng, đã hết hạn, hoặc giao dịch này không nằm trên trình duyệt này. Hãy mở lại đúng link mà người kia gửi cho bạn.</p>
          <div className="mt-5 flex gap-3"><Link href="/giao-dich" className="rounded-md border border-ink-900 px-4 py-2.5 text-sm font-semibold hover:bg-ink-900 hover:text-white">Giao dịch của tôi</Link></div>
        </Card>
      </Shell>
    );
  }

  const you = v.viewerRole ?? 'buyer';
  const other = you === 'buyer' ? 'seller' : 'buyer';
  const ctx: Ctx = { api: d.api, v, role: you, setRole: () => {}, busy: d.busy, error: d.error, run: d.run, fail: d.setError, fixed: true };
  const mine = needsRole(v) === you;

  return (
    <Shell you={you} busy={d.busy} dealId={v.dealId}>
      <section className="mb-6" aria-label="Giao dịch">
        
        <h1 className="mt-1 font-display text-[length:clamp(1.6rem,3vw,2.4rem)] font-semibold leading-tight tracking-tight text-ink-900">{v.product}</h1>
        <p className="mt-1 text-[15px] text-ink-900/70">
          {v.price ? <span className="font-mono font-bold text-ink-900">{money(v.price)}</span> : null}
          {v.price ? <span aria-hidden> · </span> : null}
          <span className={cx('font-semibold', mine ? 'text-ink-900' : 'text-ink-900/70')}>
            {mine ? <span aria-hidden className="mr-1.5 inline-block size-2 rounded-full bg-coral-500 align-middle" /> : null}{turnLine(v, you)}
          </span>
        </p>
      </section>
      <StepperBar current={stepOf(v)} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <main aria-busy={d.busy} className="min-w-0 space-y-5">
          {!v.parties?.[other] && v.state === 'DRAFT' ? <InvitePanel id={v.dealId} other={other} joined={false} run={d.run} error={d.error} /> : null}
          <div key={v.state} className="anim-fade"><Screen ctx={ctx} onNew={() => { window.location.href = '/#bat-dau'; }} /></div>
        </main>
        <Aside v={v} you={you} />
      </div>
    </Shell>
  );
}

function Shell({ children, you, busy, dealId }: { children: React.ReactNode; you?: 'buyer' | 'seller'; busy?: boolean; dealId?: string }) {
  const judge = useJudge();
  return (
    <div className="min-h-screen">
      {busy ? <div role="progressbar" aria-label="Đang xử lý" className="fixed inset-x-0 top-0 z-50 h-1 animate-pulse bg-brand-600" /> : null}
      <DemoStrip />
      <AppBar you={you} />
      <div className="mx-auto max-w-6xl px-4 py-7">{children}
        <footer className="mt-12 border-t border-cream-100 pt-6 pb-8 text-center text-xs text-ink-900/55">
          <span className="mb-1 block font-display text-base text-ink-900/70">{APP_TAGLINE}</span>
          {TEXT.footer}
          {dealId && judge ? <> <Link href={`/mo-phong?deal=${dealId}`} className="font-semibold underline underline-offset-4">Hệ thống bên ngoài (mô phỏng)</Link></> : null}
        </footer>
      </div>
    </div>
  );
}
