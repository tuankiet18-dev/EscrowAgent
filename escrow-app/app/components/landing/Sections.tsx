'use client';
import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Minus, Plus } from 'lucide-react';
import { APP_NAME, APP_TAGLINE } from '../../../lib/config';
import { TEXT } from '../../../lib/client/labels';
import { CHAPTERS, FAQ, FEATURES } from './content';
import { HeroForm } from './HeroForm';
import { AccountMenu } from '../AccountMenu';

/** Dấu hiệu thương hiệu: ô vuông mực, chữ D. */
export function Mark({ className = '' }: { className?: string }) {
  return <span aria-hidden className={`grid size-8 place-items-center rounded-lg bg-ink-900 font-display text-[17px] font-bold leading-none text-white ${className}`}>D</span>;
}

export function DemoStrip() {
  return <div className="bg-amber-100 px-4 py-1.5 text-center text-xs font-semibold text-amber-950">{TEXT.demoBanner}</div>;
}

export function Nav() {
  const link = 'text-sm font-medium text-ink-900/70 transition hover:text-ink-900';
  return (
    <header className="sticky top-0 z-40 border-b border-cream-100 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5">
        <Link href="/" className="flex items-center gap-2.5" aria-label={`${APP_NAME}, trang chủ`}>
          <Mark />
          <span className="font-display text-[1.35rem] font-semibold tracking-tight text-ink-900">{APP_NAME}</span>
        </Link>
        <nav aria-label="Trang chủ" className="hidden items-center gap-7 md:flex">
          <a href="#quy-trinh" className={link}>Cách hoạt động</a>
          <a href="#tinh-nang" className={link}>Vì sao an toàn</a>
          <a href="#hoi-dap" className={link}>Hỏi đáp</a>
          <Link href="/giao-dich" className={link}>Giao dịch của tôi</Link>
        </nav>
        <div className="flex items-center gap-4">
          <AccountMenu className="hidden sm:inline-flex" />
          <a href="#bat-dau" className="rounded-lg bg-ink-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-ink-800">Bắt đầu</a>
        </div>
      </div>
      <DemoStrip />
    </header>
  );
}

export function HeroText() {
  return (
    <>
      <h1 className="font-display text-[length:clamp(2.1rem,4.2vw,3.4rem)] font-semibold leading-[1.06] tracking-tight text-ink-900 [text-wrap:balance]">
        Mua hàng qua chat, không lo mất tiền oan.
      </h1>
      <p className="mt-4 max-w-lg text-[17px] leading-relaxed text-ink-900/70">Tiền của bạn được giữ hộ, chỉ chuyển cho người bán khi bạn nhận đúng hàng.</p>
    </>
  );
}

/** Năm bước, khớp thanh 5 bước trong ứng dụng. Danh sách thẳng, mỗi bước một hàng. */
export function Process() {
  return (
    <section id="quy-trinh" aria-labelledby="quy-trinh-h" className="scroll-mt-24 bg-white px-4 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <h2 id="quy-trinh-h" className="max-w-2xl font-display text-[length:clamp(1.8rem,3.2vw,2.7rem)] font-semibold leading-[1.1] tracking-tight text-ink-900">Từ dán chat đến nhận tiền hoặc hoàn tiền, chỉ năm bước</h2>
        <ol className="mt-10 divide-y divide-cream-100 border-y border-cream-100">
          {CHAPTERS.map((c, i) => (
            <li key={c.id} className="grid gap-x-8 gap-y-1 py-6 sm:grid-cols-[3rem_minmax(0,1fr)_minmax(0,1.3fr)] sm:items-baseline">
              <span className="font-display text-3xl font-semibold leading-none text-brand-600">{i + 1}</span>
              <h3 className="text-lg font-semibold text-ink-900">{c.step}</h3>
              <p className="text-[15px] leading-relaxed text-ink-900/70">{c.title}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Features() {
  return (
    <section id="tinh-nang" aria-labelledby="tinh-nang-h" className="scroll-mt-24 px-4 py-16 sm:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="mx-auto w-full max-w-sm rounded-2xl bg-cream-50 p-8 ring-1 ring-cream-100">
          <Image src="/images/vault.webp" alt="Két sắt, minh họa nơi DealMate giữ tiền hộ" width={900} height={953} className="h-auto w-full drop-shadow-[0_22px_24px_rgb(14_23_38/0.28)]" />
        </div>
        <div>
          <h2 id="tinh-nang-h" className="max-w-xl font-display text-[length:clamp(1.8rem,3.2vw,2.7rem)] font-semibold leading-[1.1] tracking-tight text-ink-900">Mỗi bước đều rõ: tiền đang ở đâu, ai quyết định.</h2>
          <div className="mt-8 space-y-6">
            {FEATURES.map(f => (
              <div key={f.title}>
                <h3 className="text-lg font-semibold text-ink-900">{f.title}</h3>
                <p className="mt-1 max-w-xl text-[15px] leading-relaxed text-ink-900/70">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="hoi-dap" aria-labelledby="hoi-dap-h" className="scroll-mt-24 bg-white px-4 py-16 sm:py-24">
      <div className="mx-auto max-w-3xl">
        <h2 id="hoi-dap-h" className="font-display text-[length:clamp(1.8rem,3.2vw,2.7rem)] font-semibold leading-[1.1] tracking-tight text-ink-900">Bạn có thể thắc mắc</h2>
        <div className="mt-8 divide-y divide-cream-100 border-y border-cream-100">
          {FAQ.map((f, i) => (
            <div key={f.q}>
              <h3>
                <button type="button" aria-expanded={open === i} aria-controls={`faq-${i}`} onClick={() => setOpen(open === i ? null : i)}
                  className="flex w-full items-center justify-between gap-4 py-5 text-left text-[17px] font-semibold leading-snug text-ink-900">
                  {f.q}
                  {open === i ? <Minus className="size-5 shrink-0 text-ink-900/55" /> : <Plus className="size-5 shrink-0 text-ink-900/55" />}
                </button>
              </h3>
              <div id={`faq-${i}`} hidden={open !== i} className="pb-6 pr-9 text-[15px] leading-relaxed text-ink-900/75">{f.a}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section aria-labelledby="cta-h" className="bg-ink-900 px-4 py-16 text-white sm:py-20">
      <div className="mx-auto max-w-2xl">
        <h2 id="cta-h" className="font-display text-[length:clamp(1.8rem,3.2vw,2.7rem)] font-semibold leading-[1.1] tracking-tight">Bắt đầu bằng đoạn chat bạn đang có.</h2>
        <div className="mt-7"><HeroForm id="bat-dau-cuoi" tone="ink" /></div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="bg-ink-950 px-4 py-12 text-center text-xs text-slate-400">
      <span className="mb-1 block font-display text-lg font-semibold text-slate-100">{APP_TAGLINE}</span>
      {TEXT.footer}
    </footer>
  );
}
