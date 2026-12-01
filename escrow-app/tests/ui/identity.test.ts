// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { dealLink, forgetIdentity, getIdentity, myDealIds, saveIdentity, tokenFromHash } from '../../lib/client/identity';

beforeEach(() => { sessionStorage.clear(); localStorage.clear(); });

describe('danh tính theo link riêng', () => {
  it('đọc mã từ phần sau dấu # và dựng link', () => {
    expect(tokenFromHash('#t=abcdef123456')).toBe('abcdef123456');
    expect(tokenFromHash('#x=1&t=abcdef123456')).toBe('abcdef123456');
    expect(tokenFromHash('')).toBeNull();
    expect(tokenFromHash('#t=ngan')).toBeNull();
    expect(dealLink('d1', 'tok12345678', 'https://dealmate.example')).toBe('https://dealmate.example/d/d1#t=tok12345678');
  });

  it('mỗi tab giữ mã của riêng nó: mã đầu tiên được nhớ lâu dài, mã mới ở tab khác không ghi đè', () => {
    saveIdentity('d1', { token: 'ma-nguoi-mua-1', role: 'buyer' });
    expect(getIdentity('d1')?.token).toBe('ma-nguoi-mua-1');
    // tab khác (sessionStorage mới) mở link người bán
    sessionStorage.clear();
    saveIdentity('d1', { token: 'ma-nguoi-ban-2' });
    expect(getIdentity('d1')?.token).toBe('ma-nguoi-ban-2'); // tab này là người bán
    const remembered = JSON.parse(localStorage.getItem('dealmate-identities-v1') ?? '{}');
    expect(remembered.d1.token).toBe('ma-nguoi-mua-1'); // bộ nhớ lâu dài vẫn là người mua
    expect(myDealIds()).toEqual(['d1']);
  });

  it('quên giao dịch xóa ở cả hai nơi', () => {
    saveIdentity('d2', { token: 'ma-abcdefgh' });
    forgetIdentity('d2');
    expect(getIdentity('d2')).toBeNull();
  });
});
