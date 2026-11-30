'use client';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';

const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'coral';
const VARIANT: Record<Variant, string> = {
  primary: 'btn-sheen bg-gradient-to-b from-brand-500 to-brand-600 text-white shadow-[0_6px_16px_-6px_rgb(37_99_235/0.7)] hover:from-brand-600 hover:to-brand-700 hover:shadow-[0_10px_22px_-8px_rgb(37_99_235/0.8)] active:translate-y-px',
  coral: 'btn-sheen bg-gradient-to-b from-coral-400 to-coral-500 text-white shadow-[0_8px_20px_-8px_rgb(244_63_94/0.8)] hover:from-coral-500 hover:to-coral-600 active:translate-y-px',
  secondary: 'bg-white text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50',
  danger: 'bg-white text-rose-700 ring-1 ring-rose-300 hover:bg-rose-50',
  ghost: 'text-slate-600 hover:bg-slate-100',
};

export function Button({ variant = 'secondary', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...p}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition duration-200',
        'disabled:cursor-progress disabled:opacity-50', VARIANT[variant], className,
      )}
    />
  );
}

export function Card({ title, sub, icon, children, className }: {
  title?: string; sub?: string; icon?: ReactNode; children?: ReactNode; className?: string;
}) {
  return (
    <section className={cx('anim-rise rounded-2xl bg-white/95 p-5 shadow-soft ring-1 ring-slate-200/70 backdrop-blur sm:p-6', className)}>
      {title ? (
        <header className="mb-4 flex items-start gap-3">
          {icon ? <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-50 to-white text-brand-600 ring-1 ring-brand-100">{icon}</span> : null}
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-ink-900">{title}</h2>
            {sub ? <p className="mt-0.5 text-sm leading-relaxed text-slate-500">{sub}</p> : null}
          </div>
        </header>
      ) : null}
      {children}
    </section>
  );
}

type Tone = 'info' | 'ok' | 'warn' | 'bad';
const NOTICE: Record<Tone, { box: string; icon: ReactNode }> = {
  info: { box: 'bg-brand-50 text-brand-900 ring-brand-100', icon: <Info className="size-4" /> },
  ok: { box: 'bg-emerald-50 text-emerald-900 ring-emerald-100', icon: <CheckCircle2 className="size-4" /> },
  warn: { box: 'bg-amber-50 text-amber-900 ring-amber-200', icon: <AlertTriangle className="size-4" /> },
  bad: { box: 'bg-rose-50 text-rose-900 ring-rose-100', icon: <XCircle className="size-4" /> },
};

export function Notice({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  return (
    <div className={cx('mb-4 flex gap-2.5 rounded-xl px-3.5 py-3 text-sm leading-relaxed ring-1', NOTICE[tone].box, className)}>
      <span className="mt-0.5 shrink-0">{NOTICE[tone].icon}</span>
      <div>{children}</div>
    </div>
  );
}

const BADGE: Record<'info' | 'ok' | 'warn' | 'bad' | 'mute', string> = {
  info: 'bg-brand-50 text-brand-700 ring-brand-100', ok: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  warn: 'bg-amber-50 text-amber-800 ring-amber-200', bad: 'bg-rose-50 text-rose-700 ring-rose-100',
  mute: 'bg-slate-100 text-slate-600 ring-slate-200',
};
export function Badge({ tone = 'mute', children }: { tone?: keyof typeof BADGE; children: ReactNode }) {
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1', BADGE[tone])}>{children}</span>;
}

export function SimTag({ children = 'mô phỏng' }: { children?: ReactNode }) {
  return <span className="whitespace-nowrap rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">{children}</span>;
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-900">{children}</span>
    </div>
  );
}

export function Field({ label, htmlFor, children, hint }: { label: string; htmlFor: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-slate-700">{label}</label>
      {children}
      {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

export const inputCls = 'w-full rounded-xl border-0 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm ring-1 ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-brand-600';

export function ErrorText({ children }: { children: ReactNode }) {
  return <p role="alert" className="mt-2 flex items-center gap-1.5 text-sm text-rose-700"><XCircle className="size-4 shrink-0" />{children}</p>;
}

export { cx };
