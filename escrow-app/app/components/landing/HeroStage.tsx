'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { cx } from '../ui';
import { HERO_IMAGES } from './content';

/** Một lớp của sân khấu: lớp ngoài dịch theo chuột (thị sai theo độ sâu), lớp trong lắc lư bằng CSS. */
function Layer({ depth, sway, className, children }: { depth: number; sway: string; className: string; children: ReactNode }) {
  const style = { '--d': depth } as CSSProperties;
  return (
    <div className={cx('absolute will-change-transform [transform:translate3d(calc(var(--px,0)*var(--d)*14px),calc(var(--py,0)*var(--d)*10px),0)]', className)} style={style}>
      <div className={cx(sway, 'h-full')}>{children}</div>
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
  // Sân khấu tràn hết chiều ngang trang: hai bàn tay sát hai mép, két ở giữa, hai thẻ nổi hai bên két.
  // Kích thước theo chiều cao còn lại của hero (h-full) nên hero luôn vừa một màn hình.
  const ph = 'h-full w-auto max-w-none';
  return (
    <div ref={stage} className="absolute inset-0">

      <Layer depth={0.2} sway="bob-slow" className="bottom-[2%] left-1/2 h-[58%] -translate-x-1/2 sm:h-[80%]">
        {img.ready
          ? <img src={img.vault} alt="" width={900} height={953} className={cx(ph, ' drop-shadow-[0_26px_30px_rgb(16_28_51/0.32)]')} />
          : <CssVault />}
      </Layer>

      {img.ready ? (
        <>
          <Layer depth={0.6} sway="sway-a" className="-bottom-[3%] -left-[4%] h-[76%] sm:-left-[2%] sm:h-[92%]">
            <img src={img.left} alt="Bàn tay cầm điện thoại, minh họa người mua" width={1162} height={956} className={cx(ph, 'drop-shadow-[0_18px_22px_rgb(16_28_51/0.28)]')} />
          </Layer>
          <Layer depth={0.7} sway="sway-b" className="-right-[4%] bottom-[2%] h-[34%] sm:-right-[2%] sm:bottom-[4%] sm:h-[56%]">
            <img src={img.right} alt="Bàn tay ngửa cầm xấp tiền, minh họa tiền chỉ được trao khi đủ điều kiện" width={1363} height={532} className={cx(ph, 'drop-shadow-[0_18px_22px_rgb(16_28_51/0.28)]')} />
          </Layer>
        </>
      ) : null}
    </div>
  );
}
