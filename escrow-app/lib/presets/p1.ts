import { DAY } from '../config';
import type { ExtractResult, ReadValue } from '../domain/types';
import type { PresetAsset } from '../preset-actions/contract';

export const p1Chat = 'Mua iPhone 15 Pro 256GB titan tự nhiên, khung không trầy, pin từ 90%, IMEI đuôi 8842. Giá 15 triệu, giao trong 2 ngày.';
export const p1Code = '4821';
export function p1Extract(now: number): ExtractResult {
  return {
    san_pham: 'iPhone 15 Pro 256GB', gia_vnd: 15_000_000, coc_vnd: null,
    han_ban_giao: new Date(now + 2 * DAY).toISOString(), tu_choi_ky_quy: false,
    thong_tin_con_thieu: ['Chưa nói tình trạng màn hình'], can_xem_ky: [],
    tieu_chi: [
      { key: 'model', value: 'iPhone 15 Pro', tier: 1 },
      { key: 'dung_luong', value: '256GB', tier: 1 },
      { key: 'pin_toi_thieu_pct', value: '90', tier: 1 },
      { key: 'imei_4_so_cuoi', value: '8842', tier: 1 },
      { key: 'mau', value: 'Titan tự nhiên', tier: 2 },
      { key: 'tinh_trang_khung', value: 'Khung không trầy', tier: 2 },
    ],
    // Câu trích có thật trong p1Chat, như AI trích ở giao dịch từ chat.
    trich_dan: { model: 'iPhone 15 Pro', dung_luong: '256GB', pin_toi_thieu_pct: 'pin từ 90%', imei_4_so_cuoi: 'IMEI đuôi 8842',
      mau: 'titan tự nhiên', tinh_trang_khung: 'khung không trầy', gia_vnd: 'Giá 15 triệu' },
    dau_hieu: [],
  };
}
export function cachedRead(values: Partial<ReadValue>): ReadValue {
  return { model: null, dung_luong_gb: null, pin_pct: null, imei_4_cuoi: [], serial_cuoi: null,
    chu_ky_sac: null, ma_xac_thuc: null, mo_ta: null, do_tin_cay: 1, ...values };
}

type Photo = { file: string; imageSha256: string; cachedRead: ReadValue };

export function phoneEvidence(device: Photo, battery: Photo): (PresetAsset & {file:string})[] {
  return [
    { stage: 1, kind: 'package', file: 'parcel.png', imageSha256: '89317bf05b0f60cb6dd2e9a41c961c7354ced317b440e193a987cd735a573ef9', cachedRead: cachedRead({ ma_xac_thuc: p1Code }) },
    { stage: 1, kind: 'id', ...device },
    { stage: 2, kind: 'inspect', ...device },
    { stage: 2, kind: 'inspect', ...battery },
    { stage: 2, kind: 'unbox', file: 'unboxing.png', imageSha256: '4700207573fcb4b09d2f670f7e5109d384fc8aa670d9da72b14ed935fe66d44d', cachedRead: cachedRead({ ma_xac_thuc: p1Code }) },
    { stage: 3, kind: 'return', ...device },
  ];
}

export const p1Evidence = phoneEvidence(
  { file: 'device.png', imageSha256: '555bf2f39948fedb7ccfd5528d2f7a236a8afddbf5935c8fc27c5a083f492e69',
    cachedRead: cachedRead({ model:'iPhone 15 Pro', dung_luong_gb:256, imei_4_cuoi:['8842'] }) },
  { file: 'battery.png', imageSha256: '095e59c19eb99cfaa883d9c7f01a6412a4e76dbadd627accabf116af22b7eb32',
    cachedRead: cachedRead({ pin_pct:92 }) },
);
