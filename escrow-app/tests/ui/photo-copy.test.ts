import { expect, it } from 'vitest';
import { idPhotoCopy, inspectionPhotoCopy } from '../../lib/client/labels';

it('keeps the settings-screen wording when the deal has device terms', () => {
  for (const keys of [['model', 'pin_toi_thieu_pct'], ['model', 'imei_4_so_cuoi'], ['serial_cuoi'], ['chu_ky_sac_toi_da']]) {
    expect(inspectionPhotoCopy(keys).label).toBe('Ảnh Cài đặt → Pin, Giới thiệu');
    expect(idPhotoCopy(keys).label).toBe('Ảnh mã máy (không bắt buộc)');
  }
});

it('uses neutral wording for goods without device terms and names what to photograph', () => {
  const keys = ['model', 'dung_luong', 'bao_hanh'];
  const copy = inspectionPhotoCopy(keys);
  expect(copy.label).toBe('Ảnh món hàng, thấy rõ các mục cần kiểm');
  expect(copy.hint).toContain('Tên máy');
  expect(copy.hint).toContain('Bảo hành');
  expect(`${copy.label} ${copy.hint}`).not.toMatch(/Pin|Cài đặt|Giới thiệu|IMEI/);
  const id = idPhotoCopy(keys);
  expect(id.label).toBe('Ảnh tem hoặc số hiệu sản phẩm (nếu có)');
  expect(`${id.label} ${id.hint}`).not.toMatch(/Cài đặt|Giới thiệu|IMEI|máy/);
});

it('does not list internal-only terms and handles an empty list', () => {
  expect(inspectionPhotoCopy([]).label).toBe('Ảnh món hàng, thấy rõ các mục cần kiểm');
  expect(inspectionPhotoCopy(['giao_file', 'khac']).hint).not.toContain('Giao file');
});
