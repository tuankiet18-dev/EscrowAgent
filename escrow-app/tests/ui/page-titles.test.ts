import { expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => ({ push: vi.fn() }) }));

import { metadata as deals } from '../../app/giao-dich/page';
import { metadata as create } from '../../app/giao-dich/moi/page';
import { metadata as wallet } from '../../app/vi/page';
import { metadata as deal } from '../../app/d/[id]/page';
import { metadata as sim } from '../../app/mo-phong/page';
import { metadata as login } from '../../app/dang-nhap/page';

it('mỗi trang có tiêu đề riêng để phân biệt các tab và lịch sử trình duyệt', () => {
  const titles = [deals, create, wallet, deal, sim, login].map(m => String(m.title));
  expect(new Set(titles).size).toBe(titles.length);
  for (const t of titles) expect(t).toContain('DealMate');
});
