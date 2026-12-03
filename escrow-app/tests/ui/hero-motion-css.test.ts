import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync(new URL('../../app/product.css', import.meta.url), 'utf8');

/** Nội dung các khối @media (prefers-reduced-motion:no-preference), cân ngoặc nhọn. */
function motionBlocks(src: string): string {
  const out: string[] = [];
  const re = /@media\s*\(\s*prefers-reduced-motion\s*:\s*no-preference\s*\)\s*\{/g;
  for (let m = re.exec(src); m; m = re.exec(src)) {
    let depth = 1, i = re.lastIndex;
    while (i < src.length && depth) { depth += src[i] === '{' ? 1 : src[i] === '}' ? -1 : 0; i++; }
    out.push(src.slice(re.lastIndex, i - 1));
  }
  return out.join('\n');
}
const outsideMotion = (src: string) => src.replace(/@media\s*\(\s*prefers-reduced-motion\s*:\s*no-preference\s*\)\s*\{/g, '@@').split('@@')[0];

it('hero artwork moves only when motion is allowed', () => {
  expect(motionBlocks(css)).toMatch(/\.dm-hero-artwork img\s*\{[^}]*animation:\s*dm-hero-float/);
  expect(motionBlocks(css)).toMatch(/@keyframes dm-hero-float/);
  expect(outsideMotion(css)).not.toMatch(/animation:\s*dm-hero-float/);
});

it('the explanatory animation can pause and has a reduced-motion fallback', () => {
  expect(css).toContain('--dm-escrow-play:paused');
  expect(css).toContain('animation-play-state:var(--dm-escrow-play)');
  expect(css).toMatch(/@media\s*\(prefers-reduced-motion:reduce\)/);
});
