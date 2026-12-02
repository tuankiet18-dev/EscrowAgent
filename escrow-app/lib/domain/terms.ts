import { CONF_MIN } from '../config';
import type { ItemIds, ReadValue, Term, TermKey, Tier, Verdict } from './types';

const tiers: Record<TermKey, Tier> = {
  model: 1, dung_luong: 1, pin_toi_thieu_pct: 1, imei_4_so_cuoi: 1, serial_cuoi: 1, chu_ky_sac_toi_da: 1,
  mau: 2, tinh_trang_khung: 2, tinh_trang_man_hinh: 2, phu_kien_kem: 2,
  bao_hanh: 3, giao_file: 3, so_lan_chinh_sua: 3, khac: 3,
};

export function tierOf(key: TermKey): Tier { return tiers[key]; }

function verdict(equal: boolean): Verdict { return equal ? 'pass' : 'fail'; }

function normalizeModel(model: string) {
  return model.toLowerCase().normalize('NFD').replace(/[\p{M}\s]/gu, '');
}

export function firstTermNumber(value: string): number | null {
  const digits = value.match(/\d+/)?.[0];
  return digits === undefined ? null : Number(digits);
}

export function compareTerm(term: Term, read: ReadValue): Verdict {
  const expected = term.value.trim();
  if (!expected || !(read.do_tin_cay >= CONF_MIN) || tierOf(term.key) !== 1) return 'unknown';
  const amount = firstTermNumber(expected);
  switch (term.key) {
    case 'model': {
      const left = normalizeModel(expected);
      const right = normalizeModel(read.model ?? '');
      if (!left || !right) return 'unknown';
      return verdict(left === right);
    }
    case 'dung_luong': {
      if (amount === null || read.dung_luong_gb === null) return 'unknown';
      return verdict(read.dung_luong_gb === amount * (/tb/i.test(expected) ? 1024 : 1));
    }
    case 'pin_toi_thieu_pct':
      return amount === null || read.pin_pct === null ? 'unknown' : verdict(read.pin_pct >= amount);
    case 'chu_ky_sac_toi_da':
      return amount === null || read.chu_ky_sac === null ? 'unknown' : verdict(read.chu_ky_sac <= amount);
    case 'imei_4_so_cuoi':
      return read.imei_4_cuoi.length ? verdict(read.imei_4_cuoi.includes(expected.replace(/\s/g, ''))) : 'unknown';
    case 'serial_cuoi':
      return read.serial_cuoi ? verdict(read.serial_cuoi.toLowerCase() === expected.toLowerCase()) : 'unknown';
    default:
      return 'unknown';
  }
}

export function idsOf(read: ReadValue): ItemIds | null {
  if (!(read.do_tin_cay >= CONF_MIN) || (!read.imei_4_cuoi.length && !read.serial_cuoi)) return null;
  return { imei_4_cuoi: [...read.imei_4_cuoi], serial_cuoi: read.serial_cuoi };
}

export function sameItem(shipped: ItemIds | null, read: ReadValue): 'match' | 'mismatch' | 'unknown' {
  const received = idsOf(read);
  if (!shipped || !received) return 'unknown';
  const comparisons: boolean[] = [];
  if (shipped.imei_4_cuoi.length && received.imei_4_cuoi.length) {
    comparisons.push(received.imei_4_cuoi.some(tail => shipped.imei_4_cuoi.includes(tail)));
  }
  if (shipped.serial_cuoi && received.serial_cuoi) {
    comparisons.push(shipped.serial_cuoi.toLowerCase() === received.serial_cuoi.toLowerCase());
  }
  if (comparisons.includes(false)) return 'mismatch';
  return comparisons.length ? 'match' : 'unknown';
}
