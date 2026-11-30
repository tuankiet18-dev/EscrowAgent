'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ShieldCheck, TriangleAlert } from 'lucide-react';
import { APP_NAME, APP_TAGLINE } from '../../../lib/config';
import { TEXT } from '../../../lib/client/labels';
import { cx } from '../ui';
import { CHAPTERS, FAQ, FEATURES } from './content';
import { HeroForm } from './HeroForm';

export function Nav() {
  const link = 'rounded-md px-2.5 py-1.5 text-sm text-slate-200 transition hover:bg-white/10 hover:text-white';
  return (
    <header className="sticky top-0 z-40 bg-ink-950/95 text-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5" aria-label={`${APP_NAME}, trang chủ`}>
          <span className="grid size-9 place-items-center rounded-lg bg-brand-600"><ShieldCheck className="size-5" /></span>
          <span className="text-lg font-bold tracking-tight">{APP_NAME}</span>
        </Link>
        <nav aria-label="Trang chủ" className="hidden items-center gap-1 md:flex">
          <a href="#quy-trinh" className={link}>Quy trình</a>
          <a href="#tinh-nang" className={link}>Tính năng</a>
          <a href="#hoi-dap" className={link}>Hỏi đáp</a>
          <Link href="/app" className={link}>Giao dịch của tôi</Link>
        </nav>
        <a href="#bat-dau" className="rounded-lg px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/35 transition hover:bg-white/10">Bắt đầu</a>
      </div>
      <div className="bg-amber-600/95 px-4 py-1.5 text-center text-xs font-semibold text-ink-950">
        <TriangleAlert className="mr-1.5 inline size-3.5 -translate-y-px" />{TEXT.demoBanner}
      </div>
    </header>
  );
}

export function HeroText() {
  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-vault-400">Ký quỹ cho mua bán trên chat</p>
      <h1 className="mt-4 text-[clamp(2.1rem,3.9vw,3.4rem)] font-extrabold leading-[1.1] tracking-tight text-white">
        Mua bán qua chat? Giữ tiền có điều kiện, kiểm tra hàng theo cam kết.
      </h1>
      <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-300">Mua bán trên chat, tiền được giữ hộ đến khi nhận đúng hàng.</p>
    </>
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

/** Quy trình năm bước, khớp thanh 5 bước trong ứng dụng. */
export function Process() {
  const ref = useReveal<HTMLOListElement>();
  return (
    <section id="quy-trinh" aria-labelledby="quy-trinh-h" className="scroll-mt-24 bg-cream-50 px-4 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <p className="text-sm font-semibold text-brand-600">Quy trình</p>
        <h2 id="quy-trinh-h" className="mt-2 max-w-2xl text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">Tiền chỉ đi khi mọi bước đã rõ ràng</h2>
        <ol ref={ref} className="reveal mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {CHAPTERS.map((c, i) => (
            <li key={c.id} className="flex flex-col rounded-xl bg-white p-5 ring-1 ring-cream-100" style={{ transitionDelay: `${i * 70}ms` }}>
              <div className="flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-lg bg-brand-50 text-brand-600"><c.icon className="size-5" /></span>
                <span className="font-mono text-sm font-bold text-ink-900/35">0{i + 1}</span>
              </div>
              <h3 className="mt-4 text-base font-bold text-ink-900">{c.step}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{c.title}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Features() {
  return (
    <section id="tinh-nang" aria-labelledby="tinh-nang-h" className="scroll-mt-24 bg-ink-900 px-4 py-16 text-white sm:py-20">
      <div className="mx-auto max-w-6xl">
        <h2 id="tinh-nang-h" className="max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">AI đọc, code quyết, tiền luôn có chỗ để nằm.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {FEATURES.map(f => (
            <div key={f.title} className="rounded-xl bg-white/[0.06] p-6 ring-1 ring-white/12">
              <f.icon className="size-6 text-vault-400" />
              <h3 className="mt-4 text-lg font-bold">{f.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-300">{f.text}</p>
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
    <section id="hoi-dap" aria-labelledby="hoi-dap-h" className="scroll-mt-24 bg-cream-50 px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-3xl">
        <h2 id="hoi-dap-h" className="text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">Hỏi đáp, nói thẳng giới hạn</h2>
        <div className="mt-8 divide-y divide-ink-900/10 rounded-xl bg-white ring-1 ring-ink-900/10">
          {FAQ.map((f, i) => (
            <div key={f.q}>
              <h3>
                <button type="button" aria-expanded={open === i} aria-controls={`faq-${i}`} onClick={() => setOpen(open === i ? null : i)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-base font-semibold text-ink-900">
                  {f.q}<ChevronDown className={cx('size-5 shrink-0 transition-transform', open === i && 'rotate-180')} />
                </button>
              </h3>
              <div id={`faq-${i}`} hidden={open !== i} className="px-5 pb-5 text-[15px] leading-relaxed text-ink-900/75">{f.a}</div>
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
      <div className="mx-auto max-w-3xl">
        <h2 id="cta-h" className="text-3xl font-extrabold tracking-tight sm:text-4xl">Bắt đầu bằng đoạn chat bạn đang có.</h2>
        <div className="mt-6"><HeroForm id="bat-dau-cuoi" /></div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="bg-ink-950 px-4 py-10 text-center text-xs text-slate-400">
      <span className="mb-1 block text-sm font-medium text-slate-200">{APP_TAGLINE}</span>
      {TEXT.footer}
    </footer>
  );
}
