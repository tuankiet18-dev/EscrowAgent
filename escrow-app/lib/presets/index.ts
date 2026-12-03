import type { PresetId } from '../api-types';
import type { ExtractResult } from '../domain/types';
import { cachedRead, p1Chat, p1Code, p1Evidence, p1Extract, phoneEvidence } from './p1';

const wrongDevice = phoneEvidence(
  { file: 'device-8824.png', imageSha256: 'e15663e51c42f83d8c6b0dc237637010db9a9b5af4f0d1baf3b59056a264846e',
    cachedRead: cachedRead({ model:'iPhone 15 Pro', dung_luong_gb:256, imei_4_cuoi:['8824'] }) },
  { file: 'battery-81.png', imageSha256: '87a5abebd6cd65cedfc0c9567bc53c42ae8da7720a5cde6a88ec844a968cbe89',
    cachedRead: cachedRead({ pin_pct:81 }) },
);

const refusalChat = [
  'Mua: bạn ơi mình đặt cọc qua ví ký quỹ để an toàn nha',
  'Ban: ôi mất công lắm, chuyển khoản thẳng luôn cho nhanh, người ta đang hỏi nhiều đó',
  'Mua: mình muốn dùng ký quỹ, iphone 13 128GB 6tr nha',
  'Ban: không dùng thì thôi, 5 phút nữa bán cho người khác',
].join('\n');

function refusalExtract(): ExtractResult {
  return {
    san_pham:'iPhone 13', gia_vnd:6_000_000, coc_vnd:null, han_ban_giao:null, tu_choi_ky_quy:true,
    tieu_chi:[{key:'model',value:'iPhone 13',tier:1}, {key:'dung_luong',value:'128GB',tier:1}],
    thong_tin_con_thieu:[], can_xem_ky:[],
    trich_dan:{ model:'iphone 13', dung_luong:'128GB', gia_vnd:'6tr' },
    dau_hieu:[
      { loai:'chuyen_truoc', trich_dan:'chuyển khoản thẳng luôn cho nhanh' },
      { loai:'ne_ky_quy', trich_dan:'không dùng thì thôi' },
      { loai:'hoi_thuc', trich_dan:'5 phút nữa bán cho người khác' },
    ],
  };
}

export const presets = {
  p1: {chat:p1Chat, code:p1Code, extract:p1Extract, evidence:p1Evidence},
  p2: {chat:p1Chat, code:p1Code, extract:p1Extract, evidence:wrongDevice},
  p3: {chat:refusalChat, code:p1Code, extract:refusalExtract, evidence:[]},
} satisfies Record<PresetId, { chat:string; code:string; extract:(now:number) => ExtractResult; evidence:typeof p1Evidence }>;
