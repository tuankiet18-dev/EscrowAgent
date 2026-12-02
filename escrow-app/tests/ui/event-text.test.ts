import { expect, it } from 'vitest';
import { eventText } from '../../lib/client/labels';
import type { DealView } from '../../lib/api-types';

const v = { price: 15_000_000 } as DealView;
const ev = (type: string, extra: object = {}) => ({ at: 1, actor: 'buyer' as const, type, ...extra }) as DealView['events'][number];

it('nhật ký phân biệt người mua chấp nhận hàng với báo hàng không đúng', () => {
  expect(eventText(ev('INSPECT_RESULT', { detail: 'dispute' }), v)).toBe('Người mua báo hàng không đúng, tiền vẫn được giữ');
  expect(eventText(ev('INSPECT_RESULT', { detail: 'accept' }), v)).toBe('Người mua chấp nhận hàng, tiền chuyển cho người bán');
});

it('nhật ký của nhân viên nói rõ quyết định là gì', () => {
  const a = (detail: string) => eventText(ev('ARBITER_DECIDE', { actor: 'arbiter', detail, note: 'Ảnh khớp' }), v);
  expect(a('release')).toBe('DealMate quyết định chuyển tiền cho người bán: Ảnh khớp');
  expect(a('refund')).toBe('DealMate quyết định hoàn tiền cho người mua: Ảnh khớp');
  expect(a('split')).toBe('DealMate quyết định chia tiền cho hai bên: Ảnh khớp');
});

import { shownLabel } from '../../lib/client/labels';

it('giá trị ảnh đọc được có đơn vị như cam kết', () => {
  expect(shownLabel('dung_luong', '256')).toBe('256GB');
  expect(shownLabel('pin_toi_thieu_pct', '92')).toBe('92%');
  expect(shownLabel('dung_luong', '256GB')).toBe('256GB');
  expect(shownLabel('imei_4_so_cuoi', '8842')).toBe('8842');
  expect(shownLabel('model', null)).toBeNull();
});

import { walletAmount } from '../../lib/client/labels';

it('dòng ví của giao dịch đã xong hiện số tiền đã đi, khớp nhãn trạng thái', () => {
  const deal = (state: string, escrow: number, price: number | null) => ({ state, price, balances: { buyer: null, escrow, seller: null } }) as never;
  expect(walletAmount(deal('LOCKED', 15_000_000, 15_000_000))).toBe(15_000_000);
  expect(walletAmount(deal('RELEASED', 0, 15_000_000))).toBe(15_000_000);
  expect(walletAmount(deal('REFUNDED', 0, 15_000_000))).toBe(15_000_000);
  expect(walletAmount(deal('PARTIAL_RELEASE', 0, 15_000_000))).toBe(15_000_000);
  expect(walletAmount(deal('CANCELLED', 0, 6_000_000))).toBe(0);
  expect(walletAmount(deal('DRAFT', 0, null))).toBe(0);
});
