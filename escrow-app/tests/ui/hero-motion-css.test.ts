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

it('hero headline italic has a light sweep, only when motion is allowed', () => {
  expect(motionBlocks(css)).toMatch(/\.dm-copy h1 em\s*\{[^}]*animation:\s*dm-shimmer/);
  expect(motionBlocks(css)).toMatch(/@keyframes dm-shimmer/);
  expect(outsideMotion(css)).not.toMatch(/animation:\s*dm-shimmer/);
});

it('hero create button pulses a ring, only when motion is allowed', () => {
  expect(motionBlocks(css)).toMatch(/\.dm-hero \.dm-bright[^{]*\{[^}]*animation:\s*dm-ring/);
  expect(motionBlocks(css)).toMatch(/@keyframes dm-ring/);
  expect(outsideMotion(css)).not.toMatch(/animation:\s*dm-ring/);
});
