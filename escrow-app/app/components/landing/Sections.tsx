'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Minus, Plus } from 'lucide-react';
import { APP_NAME, APP_TAGLINE } from '../../../lib/config';
import { TEXT } from '../../../lib/client/labels';
import { CHAPTERS, FAQ, FEATURES } from './content';
import { HeroForm } from './HeroForm';

/** Dấu hiệu thương hiệu: con dấu tròn chữ D, thay cho biểu tượng khiên trong ô vuông. */
export function Mark({ className = '' }: { className?: string }) {
  return <span aria-hidden className={`grid size-8 place-items-center rounded-full border-[2.5px] border-current font-serif text-[17px] font-bold leading-none ${className}`}>D</span>;
}

export function DemoStrip() {
  return (
    <div className="border-b border-amber-300/70 bg-amber-100 px-4 py-1.5 text-center text-xs font-semibold text-amber-950">{TEXT.demoBanner}</div>
  );
}

export function Nav() {
  const link = 'px-1 py-1 text-sm font-medium text-ink-900/75 underline-offset-8 transition hover:text-ink-900 hover:underline decoration-coral-500 decoration-2';
  return (
    <header className="sticky top-0 z-40 border-b border-cream-100 bg-cream-50/95 text-ink-900 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5">
        <Link href="/" className="flex items-center gap-2.5" aria-label={`${APP_NAME}, trang chủ`}>
          <Mark />
          <span className="font-serif text-[1.45rem] font-bold tracking-tight">{APP_NAME}</span>
        </Link>
        <nav aria-label="Trang chủ" className="hidden items-center gap-7 md:flex">
          <a href="#quy-trinh" className={link}>Quy trình</a>
          <a href="#tinh-nang" className={link}>Tính năng</a>
          <a href="#hoi-dap" className={link}>Hỏi đáp</a>
          <Link href="/giao-dich" className={link}>Giao dịch của tôi</Link>
        </nav>
        <a href="#bat-dau" className="rounded-md border border-ink-900 px-4 py-2 text-sm font-semibold text-ink-900 transition hover:bg-ink-900 hover:text-white">Bắt đầu</a>
      </div>
      <DemoStrip />
    </header>
  );
}

export function HeroText() {
  return (
    <div className="mx-auto max-w-5xl text-center [text-wrap:balance]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-900/60">Giữ tiền hộ khi mua bán trên Zalo, Facebook</p>
      <h1 className="mt-2.5 font-serif text-[length:clamp(1.75rem,3vw,3rem)] font-semibold leading-[1.08] tracking-tight text-ink-900">
        Mua hàng qua chat, <em className="relative whitespace-nowrap italic after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[3px] after:rounded-full after:bg-coral-500">không lo mất tiền oan.</em>
      </h1>
      <p className="mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-ink-900/70">Tiền của bạn được giữ hộ, chỉ chuyển cho người bán khi bạn nhận đúng hàng.</p>
    </div>
  );
}

/** Hiện dần nhẹ khi cuộn tới (mờ và trượt 12px); tắt khi giảm chuyển động (CSS). */
function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') { el.classList.add('in'); return; }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { el.classList.add('in'); io.disconnect(); } }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

/** Quy trình năm bước, khớp thanh 5 bước trong ứng dụng. Kiểu mục lục sổ sách: số lớn, đường kẻ, không thẻ và biểu tượng. */
export function Process() {
  const ref = useReveal<HTMLOListElement>();
  return (
    <section id="quy-trinh" aria-labelledby="quy-trinh-h" className="scroll-mt-24 border-t border-cream-100 px-4 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-900/60">Quy trình</p>
        <h2 id="quy-trinh-h" className="mt-3 max-w-2xl font-serif text-[length:clamp(1.8rem,3.2vw,2.8rem)] font-semibold leading-[1.1] tracking-tight text-ink-900">Từ dán chat đến nhận tiền hoặc hoàn tiền, chỉ năm bước</h2>
        <ol ref={ref} className="reveal mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-5">
          {CHAPTERS.map((c, i) => (
            <li key={c.id} className="border-t-2 border-ink-900 pt-4" style={{ transitionDelay: `${i * 70}ms` }}>
              <span className="font-serif text-5xl font-medium leading-none text-ink-900/25">0{i + 1}</span>
              <h3 className="mt-4 text-base font-bold text-ink-900">{c.step}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-900/70">{c.title}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Features() {
  return (
    <section id="tinh-nang" aria-labelledby="tinh-nang-h" className="scroll-mt-24 border-y border-cream-100 bg-white px-4 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-900/60">Cách DealMate làm việc</p>
        <h2 id="tinh-nang-h" className="mt-3 max-w-3xl font-serif text-[length:clamp(1.8rem,3.2vw,2.8rem)] font-semibold leading-[1.1] tracking-tight text-ink-900">Mỗi bước đều rõ: tiền đang ở đâu, ai quyết định.</h2>
        <div className="mt-12 grid divide-ink-900/15 md:grid-cols-3 md:divide-x">
          {FEATURES.map((f, i) => (
            <div key={f.title} className={`py-6 md:py-0 ${i > 0 ? 'border-t border-ink-900/15 md:border-t-0 md:pl-8' : ''} ${i < FEATURES.length - 1 ? 'md:pr-8' : ''}`}>
              <h3 className="font-serif text-2xl font-semibold leading-tight text-ink-900">{f.title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-900/70">{f.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="hoi-dap" aria-labelledby="hoi-dap-h" className="scroll-mt-24 px-4 py-16 sm:py-24">
      <div className="mx-auto max-w-3xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-900/60">Hỏi đáp</p>
        <h2 id="hoi-dap-h" className="mt-3 font-serif text-[length:clamp(1.8rem,3.2vw,2.8rem)] font-semibold leading-[1.1] tracking-tight text-ink-900">Bạn có thể thắc mắc</h2>
        <div className="mt-10 divide-y divide-ink-900/15 border-y border-ink-900/15">
          {FAQ.map((f, i) => (
            <div key={f.q}>
              <h3>
                <button type="button" aria-expanded={open === i} aria-controls={`faq-${i}`} onClick={() => setOpen(open === i ? null : i)}
                  className="flex w-full items-center justify-between gap-4 py-5 text-left font-serif text-xl font-medium leading-snug text-ink-900">
                  {f.q}
                  {open === i ? <Minus className="size-5 shrink-0 text-ink-900/60" /> : <Plus className="size-5 shrink-0 text-ink-900/60" />}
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
      <div className="mx-auto max-w-4xl text-center">
        <h2 id="cta-h" className="font-serif text-[length:clamp(1.8rem,3.2vw,2.8rem)] font-semibold leading-[1.1] tracking-tight">Bắt đầu bằng đoạn chat bạn đang có.</h2>
        <div className="mt-8"><HeroForm id="bat-dau-cuoi" tone="ink" /></div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="bg-ink-950 px-4 py-12 text-center text-xs text-slate-400">
      <Mark className="mx-auto mb-3 text-slate-200" />
      <span className="mb-1 block font-serif text-lg text-slate-100">{APP_TAGLINE}</span>
      {TEXT.footer}
    </footer>
  );
}
