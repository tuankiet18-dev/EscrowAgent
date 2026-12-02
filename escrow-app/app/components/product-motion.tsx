'use client';
import { useEffect, useRef, type ReactNode } from 'react';

export function ProductMotion({children}: {children: ReactNode}) {
  const root = useRef<HTMLDivElement>(null);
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
