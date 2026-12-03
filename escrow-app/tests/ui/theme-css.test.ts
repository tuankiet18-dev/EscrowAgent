import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const globalCss = readFileSync(new URL('../../app/globals.css', import.meta.url), 'utf8');
const productCss = readFileSync(new URL('../../app/product.css', import.meta.url), 'utf8');
const landingCss = readFileSync(new URL('../../app/styles/landing.css', import.meta.url), 'utf8');

it('all routes retain the light theme when the operating system prefers dark', () => {
  expect(globalCss).toMatch(/html\s*\{[^}]*color-scheme:\s*light/);
  for (const css of [globalCss, productCss, landingCss]) {
    expect(css).not.toMatch(/prefers-color-scheme\s*:\s*dark|color-scheme:\s*dark/);
  }
});

it('the navigation selected state does not depend on visiting the landing page first', () => {
  expect(productCss).toMatch(/\.dm-nav nav a\[aria-current=page\]\s*\{[^}]*background:\s*var\(--dm-blue-tint\)/);
  expect(landingCss).not.toMatch(/^\.dm-nav nav a/m);
});
