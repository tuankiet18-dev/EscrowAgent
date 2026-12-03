import { expect, it } from 'vitest';
import { parseVnd } from '../../lib/client/parse-vnd';

it.each([
  ['1500000', 1_500_000],
  ['2.000.000', 2_000_000],
  ['2,000,000', 2_000_000],
  ['2 000 000', 2_000_000],
  ['  850.000 ', 850_000],
  ['1.500.000đ', 1_500_000],
  ['1.500.000 VND', 1_500_000],
])('reads %j as %d', (text, value) => {
  expect(parseVnd(text)).toBe(value);
});

it.each(['', '   ', 'abc', '15tr', '1,5 triệu', '1.5', '12abc34', '-5', '1..000', '1.00', '0x10', '1e6'])(
  'refuses %j instead of guessing a number',
  text => { expect(parseVnd(text)).toBeNull(); },
);
