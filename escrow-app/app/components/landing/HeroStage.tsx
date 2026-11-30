'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { CheckCircle2, Lock } from 'lucide-react';
import { cx } from '../ui';
import { HERO_IMAGES } from './content';

/** Một lớp của sân khấu: lớp ngoài dịch theo chuột (thị sai theo độ sâu), lớp trong lắc lư bằng CSS. */
function Layer({ depth, sway, className, children }: { depth: number; sway: string; className: string; children: ReactNode }) {
  const style = { '--d': depth } as CSSProperties;
  return (
    <div className={cx('absolute will-change-transform [transform:translate3d(calc(var(--px,0)*var(--d)*14px),calc(var(--py,0)*var(--d)*10px),0)]', className)} style={style}>
      <div className={sway}>{children}</div>
    </div>
  );
}

/** Két vẽ bằng CSS: dùng khi chưa có ảnh siêu thực (docs/hero-images-prompts.md). */
function CssVault() {
  return (
    <div aria-hidden className="relative size-56 rounded-[28px] bg-[linear-gradient(145deg,#2a3444,#121a26_60%,#0b111b)] shadow-[0_30px_60px_-20px_rgb(0_0_0/0.6),inset_0_1px_0_rgb(255_255_255/0.08)] ring-1 ring-white/10 sm:size-64">
      <div className="absolute inset-5 rounded-[22px] ring-1 ring-black/40 [box-shadow:inset_0_2px_6px_rgb(0_0_0/0.5)]" />
      <div className="absolute left-1/2 top-1/2 grid size-28 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[conic-gradient(from_200deg,#9aa6b8,#e6ebf2,#7d889a,#cfd6e0,#9aa6b8)] shadow-[0_6px_16px_rgb(0_0_0/0.5)] sm:size-32">
        <div className="grid size-20 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#3a4558,#141c28)] sm:size-24">
          <div className="size-3 rounded-full bg-[#cfd6e0]" />
        </div>
      </div>
      <div className="absolute right-3 top-1/2 h-14 w-2 -translate-y-1/2 rounded-full bg-[linear-gradient(90deg,#8d98aa,#e6ebf2,#8d98aa)]" />
      <div className="absolute -left-1 top-10 h-8 w-2 rounded-sm bg-[#0b111b]" />
      <div className="absolute -left-1 bottom-10 h-8 w-2 rounded-sm bg-[#0b111b]" />
    </div>
  );
}

export function HeroStage() {
  const stage = useRef<HTMLDivElement>(null);

  // Thị sai theo chuột: chỉ máy có chuột, không bật khi giảm chuyển động
  useEffect(() => {
    const el = stage.current;
    if (!el || typeof window.matchMedia !== 'function') return;
    if (!window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0, tx = 0, ty = 0, x = 0, y = 0;
    const tick = () => {
      x += (tx - x) * 0.08; y += (ty - y) * 0.08;
      el.style.setProperty('--px', x.toFixed(3)); el.style.setProperty('--py', y.toFixed(3));
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(tick) : 0;
    };
    const onMove = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth - 0.5) * 2; ty = (e.clientY / window.innerHeight - 0.5) * 2;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => { window.removeEventListener('pointermove', onMove); if (raf) cancelAnimationFrame(raf); };
  }, []);

  const img = HERO_IMAGES;
  if (!img.ready) return <CssStage stage={stage} />;
  return (
    <div ref={stage} className="relative mx-auto h-[420px] w-full max-w-[580px] sm:h-[500px]">
      {/* Một vệt sáng rất nhẹ phía sau để tách vật thể khỏi nền, không phải hào quang màu */}
      <div aria-hidden className="absolute inset-x-4 top-6 bottom-10 rounded-full bg-[radial-gradient(closest-side,rgb(140_165_210/0.16),transparent)]" />

      <Layer depth={0.2} sway="bob-slow" className="left-1/2 top-2 w-[46%] -translate-x-1/2">
        <img src={img.vault} alt="" width={900} height={953} className="w-full blur-[0.6px] brightness-[0.92] drop-shadow-[0_30px_40px_rgb(0_0_0/0.55)]" />
      </Layer>

      <Layer depth={0.6} sway="sway-a" className="-left-4 bottom-0 w-[50%] sm:-left-8">
        <img src={img.left} alt="Bàn tay cầm điện thoại, minh họa bên mua" width={1162} height={956} className="w-full drop-shadow-[0_24px_30px_rgb(0_0_0/0.5)]" />
      </Layer>

      <Layer depth={0.7} sway="sway-b" className="-right-6 bottom-8 w-[58%] sm:-right-10">
        <img src={img.right} alt="Bàn tay ngửa cầm xấp tiền, minh họa tiền chỉ được trao khi đủ điều kiện" width={1363} height={532} className="w-full drop-shadow-[0_24px_30px_rgb(0_0_0/0.5)]" />
      </Layer>

      <Layer depth={0.9} sway="bob-mid" className="-left-2 top-0 hidden sm:block">
        <CommitCard />
      </Layer>

      <Layer depth={1} sway="bob-fast" className="right-0 top-[44%] sm:top-10">
        <HeldCard />
      </Layer>
    </div>
  );
}

function CommitCard() {
  return (
    <div className="w-[15.5rem] rounded-xl bg-white p-4 text-ink-900 shadow-[0_20px_40px_-16px_rgb(0_0_0/0.55)]">
      <div className="text-xs font-semibold uppercase tracking-wide text-ink-900/55">Bảng cam kết</div>
      <ul className="mt-2 space-y-1.5 text-sm">
        {[['iPhone 15 Pro 256GB', 'Máy'], ['từ 90%', 'Pin'], ['đuôi 8842', 'IMEI']].map(([v, k]) => (
          <li key={k} className="flex items-center justify-between gap-3">
            <span><span className="text-ink-900/55">{k}: </span><b className="font-semibold">{v}</b></span>
            <CheckCircle2 className="size-4 shrink-0 text-vault-500" />
          </li>
        ))}
      </ul>
      <div className="mt-3 border-t border-dashed border-cream-100 pt-2 text-xs text-ink-900/60">Hai bên đã xác nhận</div>
    </div>
  );
}

function HeldCard() {
  return (
    <div className="w-56 rounded-xl bg-ink-800/95 p-4 text-white shadow-[0_20px_40px_-16px_rgb(0_0_0/0.6)] ring-1 ring-vault-400/60">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-vault-400"><Lock className="size-3.5" />Đang giữ hộ</span>
        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">Ví Demo</span>
      </div>
      <div className="mt-1.5 font-mono text-xl font-bold tracking-tight">15.000.000đ</div>
      <div className="mt-1 text-xs text-slate-300">Chỉ chuyển cho bên bán khi hàng đúng cam kết</div>
    </div>
  );
}

/** Sân khấu khi chưa có ảnh siêu thực: két CSS và hai thẻ. */
function CssStage({ stage }: { stage: React.RefObject<HTMLDivElement | null> }) {
  return (
    <div ref={stage} className="relative mx-auto h-[400px] w-full max-w-[560px] sm:h-[480px]">
      <div aria-hidden className="absolute inset-x-6 top-10 bottom-6 rounded-full bg-[radial-gradient(closest-side,rgb(120_150_200/0.16),transparent)]" />
      <Layer depth={0.2} sway="bob-slow" className="left-1/2 top-1/2 -translate-x-1/2 -translate-y-[58%]"><CssVault /></Layer>
      <Layer depth={0.9} sway="bob-mid" className="left-0 top-2 sm:-left-4"><CommitCard /></Layer>
      <Layer depth={1} sway="bob-fast" className="bottom-2 right-0 sm:-right-4"><HeldCard /></Layer>
    </div>
  );
}
