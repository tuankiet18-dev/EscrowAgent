'use client';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export function ProductMotion({children}: {children: ReactNode}) {
  const root = useRef<HTMLDivElement>(null);
  // Chỉ ẩn phần tử chờ hiện khi JS đã chạy và người dùng không tắt chuyển động
  useLayoutEffect(() => {
    const surface = root.current;
    if (!surface || typeof window.matchMedia !== 'function' || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
    surface.classList.add('dm-armed');
    return () => surface.classList.remove('dm-armed');
  }, []);
  useEffect(() => {
    const surface = root.current;
    if (!surface || typeof window.matchMedia !== 'function') return;
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
    const pointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      for (const {target,isIntersecting} of entries) if (isIntersecting) {
        if (motion.matches) target.classList.add('dm-arrived');
        observer?.unobserve(target);
      }
    }, {threshold:.12});
    surface.querySelectorAll('[data-appear]').forEach(el => observer?.observe(el));
    const hero = surface.querySelector<HTMLElement>('.dm-hero');
    let frame = 0;
    function reset() {
      cancelAnimationFrame(frame); frame = 0;
      hero?.style.removeProperty('--px'); hero?.style.removeProperty('--py');
    }
    function move(event: PointerEvent) {
      if (!hero || frame || !motion.matches || !pointer.matches || event.pointerType === 'touch') return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const box = hero.getBoundingClientRect();
        hero.style.setProperty('--px', ((event.clientX-box.left)/box.width*10-5)+'px');
        hero.style.setProperty('--py', ((event.clientY-box.top)/box.height*6-3)+'px');
      });
    }
    hero?.addEventListener('pointermove', move);
    hero?.addEventListener('pointerleave', reset);
    motion.addEventListener('change', reset);
    pointer.addEventListener('change', reset);
    return () => {
      observer?.disconnect(); reset();
      hero?.removeEventListener('pointermove', move); hero?.removeEventListener('pointerleave', reset);
      motion.removeEventListener('change', reset); pointer.removeEventListener('change', reset);
    };
  }, []);
  return <div ref={root}>{children}</div>;
}

/** Số tiền chạy từ giá trị cũ sang giá trị mới. Tắt chuyển động thì hiện luôn. */
export function CountUp({value, format}: {value: number; format: (n: number) => string}) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value || typeof window.matchMedia !== 'function' || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      from.current = value; setShown(value); return;
    }
    const t0 = performance.now(), dur = 900;
    let frame = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / dur), eased = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(start + (value - start) * eased));
      if (k < 1) frame = requestAnimationFrame(tick); else from.current = value;
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); from.current = value; };
  }, [value]);
  return <>{format(shown)}</>;
}
