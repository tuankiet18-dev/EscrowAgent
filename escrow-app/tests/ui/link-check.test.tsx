// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { hostStatus } from '../../lib/client/link-check';
import { LinkCheck } from '../../app/components/link-check';

afterEach(cleanup);

describe('nhận biết trang chính thức', () => {
  it.each([
    ['dealmate-escrow.vercel.app', 'official'],
    ['localhost', 'dev'],
    ['127.0.0.1', 'dev'],
    ['escrowagent-escrow-app-git-kiet-a74689-tuankiet18-devs-projects.vercel.app', 'dev'],
  ])('%s là %s', (host, status) => expect(hostStatus(host)).toBe(status));

  it.each([
    'dealmate-escrow.vercel.app.evil.example', 'dealmate-escrow-vercel.app', 'evil.vercel.app',
    'dealmate.vercel.app', 'escrowagent-escrow-app-x-attacker-projects.vercel.app', '',
  ])('%s là trang lạ', host => expect(hostStatus(host)).toBe('unknown'));
});

describe('khối "Link này có đúng là DealMate?"', () => {
  it('trang chính thức: nêu tên miền, mã giao dịch và lời nhắc, không cảnh báo', () => {
    render(<LinkCheck dealId="d2-1opejs" host="dealmate-escrow.vercel.app" />);
    expect(screen.getByText('dealmate-escrow.vercel.app')).toBeTruthy();
    expect(screen.getByText('d2-1opejs')).toBeTruthy();
    expect(screen.getByText(/không bao giờ yêu cầu chuyển khoản vào tài khoản cá nhân/i)).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('trang lạ: cảnh báo rõ và nêu tên miền chính thức', () => {
    render(<LinkCheck dealId="d2-1opejs" host="dealmate-escrow.vercel.app.evil.example" />);
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('không ở trang chính thức');
    expect(alert.textContent).toContain('dealmate-escrow.vercel.app');
  });

  it('máy dev hoặc bản xem trước của nhóm không bị cảnh báo', () => {
    render(<LinkCheck dealId="d1" host="localhost" />);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
