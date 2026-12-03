// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CountUp } from '../../app/components/product-motion';

const money = (n: number) => `${n}đ`;
let now = 0;

function setMotion(allowed: boolean) {
  window.matchMedia = ((q: string) => ({ matches: allowed && q.includes('no-preference'), media: q,
    addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => { now += 100; cb(now); }, 0) as unknown as number);
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
  vi.useFakeTimers();
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('counts from the old amount to the new one, passing through values in between', async () => {
  setMotion(true);
  const view = render(<CountUp value={0} format={money} />);
  expect(view.container.textContent).toBe('0đ');
  view.rerender(<CountUp value={1000} format={money} />);
  await act(async () => { await vi.advanceTimersByTimeAsync(0); });
  const mid = Number(view.container.textContent!.replace('đ', ''));
  expect(mid).toBeGreaterThanOrEqual(0);
  expect(mid).toBeLessThan(1000);
  await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
  expect(view.container.textContent).toBe('1000đ');
});

it('jumps straight to the new amount when the user asked for reduced motion', async () => {
  setMotion(false);
  const view = render(<CountUp value={0} format={money} />);
  view.rerender(<CountUp value={1000} format={money} />);
  await act(async () => { await vi.advanceTimersByTimeAsync(0); });
  expect(view.container.textContent).toBe('1000đ');
});
