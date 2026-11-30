import { expect, it } from 'vitest';
import { compareTerm, idsOf, sameItem, tierOf } from '../../lib/domain/terms';
import type { ReadValue, TermKey } from '../../lib/domain/types';

const read: ReadValue = {
  model: 'iPhone 15 Pro', dung_luong_gb: 256, pin_pct: 90, chu_ky_sac: 120,
  imei_4_cuoi: ['4102', '8842'], serial_cuoi: 'q7', ma_xac_thuc: null, mo_ta: null, do_tin_cay: 0.8,
};

it.each<[TermKey, string, Partial<ReadValue>, string]>([
  ['pin_toi_thieu_pct', '>=90%', {}, 'pass'], ['pin_toi_thieu_pct', '90', { pin_pct: 89 }, 'fail'],
  ['pin_toi_thieu_pct', '90', { pin_pct: null }, 'unknown'], ['pin_toi_thieu_pct', '90', { do_tin_cay: 0.79 }, 'unknown'],
  ['imei_4_so_cuoi', ' 8842 ', {}, 'pass'], ['imei_4_so_cuoi', '88 42', {}, 'pass'], ['imei_4_so_cuoi', '8824', {}, 'fail'],
  ['imei_4_so_cuoi', '8842', { imei_4_cuoi: [] }, 'unknown'], ['serial_cuoi', 'Q7', {}, 'pass'],
  ['chu_ky_sac_toi_da', '120', {}, 'pass'], ['chu_ky_sac_toi_da', '119', {}, 'fail'],
  ['model', 'iPhone 15 Pro', {}, 'pass'], ['model', 'iPhone 15 Pro', { model: 'iPhone 15' }, 'fail'],
  ['model', 'IPHÔNE  15 Pro', {}, 'pass'], ['model', 'iPhone 15', {}, 'fail'],
  ['dung_luong', '256GB', {}, 'pass'], ['dung_luong', '1TB', { dung_luong_gb: 1024 }, 'pass'],
  ['mau', 'grey', {}, 'unknown'], ['bao_hanh', 'one year', {}, 'unknown'],
])('compares %s %s with observed values', (key, value, delta, expected) => {
  expect(compareTerm({ key, value, tier: tierOf(key) }, { ...read, ...delta })).toBe(expected);
});

it('requires comparable identifiers and gives a conflict priority over a match', () => {
  expect([tierOf('model'), tierOf('mau'), tierOf('khac')]).toEqual([1, 2, 3]);
  expect(idsOf({ ...read, do_tin_cay: 0.79 })).toBeNull();
  expect(sameItem(null, read)).toBe('unknown');
  expect(sameItem({ imei_4_cuoi: ['8842'], serial_cuoi: null }, read)).toBe('match');
  expect(sameItem({ imei_4_cuoi: ['8842'], serial_cuoi: 'X' }, read)).toBe('mismatch');
  expect(sameItem({ imei_4_cuoi: [], serial_cuoi: 'Q7' }, read)).toBe('match');
  expect(sameItem({ imei_4_cuoi: ['8824'], serial_cuoi: null }, read)).toBe('mismatch');
  expect(sameItem({ imei_4_cuoi: ['8842'], serial_cuoi: null }, { ...read, imei_4_cuoi: [] })).toBe('unknown');
});
