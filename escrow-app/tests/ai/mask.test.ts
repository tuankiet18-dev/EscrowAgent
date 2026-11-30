import { expect, it } from 'vitest';
import { maskPii } from '../../lib/ai/mask';

it('masks Vietnamese phones while retaining IMEI tails, amounts and storage', () => {
  expect(maskPii('IMEI đuôi 8842, giá 15.000.000, SĐT 0912 345 678'))
    .toBe('IMEI đuôi 8842, giá 15.000.000, SĐT [SĐT]');
  expect(maskPii('Máy 256 GB, giá 12tr5, cọc 2 triệu; +84 (0)912 345 678'))
    .toBe('Máy 256 GB, giá 12tr5, cọc 2 triệu; [SĐT]');
  expect(maskPii('Giá 125.000.000đ; ĐT (024) 1234-5678'))
    .toBe('Giá 125.000.000đ; ĐT [SĐT]');
});

it('distinguishes labeled accounts and citizen IDs and masks email', () => {
  expect(maskPii('STK 0123456789012; Số tài khoản: 001.203.456.789; CCCD: 001 203 456 789'))
    .toBe('STK [STK]; Số tài khoản: [STK]; CCCD: [CCCD]');
  expect(maskPii('Mail test+demo@example.test, mã 123456789, 001203456789'))
    .toBe('Mail [EMAIL], mã [STK], [CCCD]');
  expect(maskPii('Mail test!demo@example.test')).toBe('Mail [EMAIL]');
});

it('keeps an adjacent storage value and masks two adjacent contact numbers', () => {
  expect(maskPii('SĐT 0912 345 678 256GB; STK 001203456789 0912345678'))
    .toBe('SĐT [SĐT] 256GB; STK [STK] [SĐT]');
});

it.each([
  ['SĐT 0912 345 678. 0987 654 321', 'SĐT [SĐT]. [SĐT]'],
  ['SĐT 0912 345 678 0987 654 321', 'SĐT [SĐT] [SĐT]'],
  ['Giá 15 000 000 0912-345-678', 'Giá 15 000 000 [SĐT]'],
  ['STK 0012034567890123 0023045678901234, giá 15.000.000', 'STK [STK] [STK], giá 15.000.000'],
  ['STK 001 203 456 789 002 304 567 890, giá 15.000.000', 'STK [STK], giá 15.000.000'],
])('masks adjacent formatted identifiers while preserving amounts (%s)', (input, expected) => {
  expect(maskPii(input)).toBe(expected);
});

it.each([
  ['Điện thoại 0912  345  678; gọi 0987  654  321', 'Điện thoại [SĐT]; gọi [SĐT]'],
  ['STK 0012  0345  6789', 'STK [STK]'],
  ['0912–345–678', '[SĐT]'],
  ['SĐT 0912\t \u00a0345  678  256\u00a0GB, giá 15\u00a0000 000\u00a0đ',
    'SĐT [SĐT]  256\u00a0GB, giá 15\u00a0000 000\u00a0đ'],
  ['STK – 0012‑0345‑6789', 'STK – [STK]'],
])('masks numbers with repeated horizontal whitespace or Unicode dashes (%s)', (input, expected) => {
  expect(maskPii(input)).toBe(expected);
});
