import { describe, expect, it } from 'vitest';
import { inviteMessage } from '../../lib/client/labels';

const link = 'https://dealmate-escrow.vercel.app/d/d2-1opejs#t=abc';
const term = (key: string, value: string, tier: 1 | 2 | 3) => ({ key, value, tier });
const base = {
  dealId: 'd2-1opejs', product: 'iPhone 15 Pro 256GB', price: 15_000_000, deadline: '2026-12-05T05:00:00.000Z',
  terms: [
    term('mau', 'Titan tự nhiên', 2), term('model', 'iPhone 15 Pro', 1), term('pin_toi_thieu_pct', '90', 1),
    term('imei_4_so_cuoi', '8842', 1), term('tinh_trang_khung', 'Không trầy', 2),
  ],
};

describe('tin mời kèm tóm tắt cam kết', () => {
  it('có tên hàng, giá, link, mã giao dịch và câu nhắc không chuyển khoản cá nhân', () => {
    const text = inviteMessage(base, link);
    expect(text).toContain('iPhone 15 Pro 256GB');
    expect(text).toContain('15.000.000đ');
    expect(text).toContain(link);
    expect(text).toContain('d2-1opejs');
    expect(text).toMatch(/không bao giờ yêu cầu chuyển khoản vào tài khoản cá nhân/i);
  });

  it('chỉ nêu tối đa 3 điều kiện và ưu tiên mục tự kiểm bằng ảnh', () => {
    const line = inviteMessage(base, link).split('\n').find(l => l.startsWith('Điều kiện chính'))!;
    expect(line).toContain('Pin từ (%): 90');
    expect(line).toContain('4 số cuối IMEI: 8842');
    expect(line).toContain('Tên máy: iPhone 15 Pro');
    expect(line).not.toContain('Titan');
    expect(line.split(';')).toHaveLength(3);
  });

  it('bỏ dòng điều kiện, giá hay hạn khi không có', () => {
    const text = inviteMessage({ ...base, terms: [], price: null, deadline: null }, link);
    expect(text).not.toContain('Điều kiện chính');
    expect(text).not.toContain('Hạn giao');
    expect(text).not.toContain('đ.');
    expect(text).toContain('iPhone 15 Pro 256GB');
  });

  it('lấy tên sản phẩm từ cấu hình, không viết cứng', () => {
    expect(inviteMessage(base, link)).toContain('DealMate');
  });
});
