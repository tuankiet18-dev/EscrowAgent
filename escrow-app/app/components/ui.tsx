'use client';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';

const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'coral';
const VARIANT: Record<Variant, string> = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 active:translate-y-px',
  coral: 'bg-coral-500 text-white hover:bg-coral-600 active:translate-y-px',
  secondary: 'bg-white text-ink-900 ring-1 ring-ink-900/25 hover:bg-cream-50',
  danger: 'bg-white text-rose-700 ring-1 ring-rose-300 hover:bg-rose-50',
  ghost: 'text-ink-900/70 hover:bg-cream-100',
};

export function Button({ variant = 'secondary', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...p}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold transition duration-200',
        'disabled:cursor-progress disabled:opacity-50', VARIANT[variant], className,
      )}
    />
  );
}

export function Card({ title, sub, eyebrow, children, className }: {
  title?: string; sub?: string; icon?: ReactNode; eyebrow?: string; children?: ReactNode; className?: string;
}) {
  return (
    <section className={cx('anim-rise rounded-lg bg-white p-5 ring-1 ring-cream-100 sm:p-7', className)}>
      {title ? (
        <header className="mb-5">
          {eyebrow ? <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-900/55">{eyebrow}</p> : null}
          <h2 className="font-serif text-[1.55rem] font-semibold leading-tight tracking-tight text-ink-900">{title}</h2>
          {sub ? <p className="mt-1.5 max-w-xl text-[15px] leading-relaxed text-ink-900/65">{sub}</p> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}

type Tone = 'info' | 'ok' | 'warn' | 'bad';
const NOTICE: Record<Tone, { box: string; icon: ReactNode }> = {
  info: { box: 'border-brand-600 bg-brand-50 text-ink-900', icon: <Info className="size-4 text-brand-600" /> },
  ok: { box: 'border-vault-500 bg-emerald-50 text-ink-900', icon: <CheckCircle2 className="size-4 text-vault-600" /> },
  warn: { box: 'border-amber-500 bg-amber-50 text-amber-950', icon: <AlertTriangle className="size-4 text-amber-600" /> },
  bad: { box: 'border-coral-500 bg-rose-50 text-ink-900', icon: <XCircle className="size-4 text-coral-600" /> },
};

export function Notice({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  return (
    <div className={cx('mb-4 flex gap-2.5 rounded-r-md border-l-[3px] px-3.5 py-3 text-[15px] leading-relaxed', NOTICE[tone].box, className)}>
      <span className="mt-1 shrink-0">{NOTICE[tone].icon}</span>
      <div>{children}</div>
    </div>
  );
}

const BADGE: Record<'info' | 'ok' | 'warn' | 'bad' | 'mute', string> = {
  info: 'border-brand-600/30 bg-brand-50 text-brand-700', ok: 'border-vault-500/40 bg-emerald-50 text-emerald-800',
  warn: 'border-amber-500/40 bg-amber-50 text-amber-900', bad: 'border-coral-500/40 bg-rose-50 text-rose-800',
  mute: 'border-cream-100 bg-cream-50 text-ink-900/70',
};
export function Badge({ tone = 'mute', children }: { tone?: keyof typeof BADGE; children: ReactNode }) {
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded border px-2 py-0.5 text-xs font-semibold', BADGE[tone])}>{children}</span>;
}

export function SimTag({ children = 'mô phỏng' }: { children?: ReactNode }) {
  return <span className="whitespace-nowrap rounded border border-amber-500/50 bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-950">{children}</span>;
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
      <span className="text-ink-900/60">{label}</span>
      <span className="text-right font-medium text-ink-900">{children}</span>
    </div>
  );
}

export function Field({ label, htmlFor, children, hint }: { label: string; htmlFor: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink-900/80">{label}</label>
      {children}
      {hint ? <p className="mt-1 text-xs text-ink-900/60">{hint}</p> : null}
    </div>
  );
}

export const inputCls = 'w-full rounded-md border-0 bg-white px-3.5 py-2.5 text-[15px] text-ink-900 ring-1 ring-ink-900/25 placeholder:text-ink-900/40 focus:ring-2 focus:ring-brand-600';

export function ErrorText({ children }: { children: ReactNode }) {
  return <p role="alert" className="mt-2 flex items-center gap-1.5 text-sm text-rose-700"><XCircle className="size-4 shrink-0" />{children}</p>;
}

export { cx };
