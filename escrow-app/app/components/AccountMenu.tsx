'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Notifications } from './notifications';
import { LogIn, LogOut } from 'lucide-react';
import { useAccount } from '../../lib/client/useAccount';

const ROLE_LABEL = { user: '', staff: 'Nhân viên DealMate', carrier: 'Đơn vị vận chuyển (mô phỏng)' } as const;

/** Nút đăng nhập hoặc tên người đang đăng nhập kèm nút thoát. Không hiện ở chế độ mô phỏng trong trình duyệt. */
export function AccountMenu({ className = '' }: { className?: string }) {
  const { api, enabled, account, ready, refresh, updateAccount } = useAccount();
  const router = useRouter();
  if (!enabled || !ready) return null;
  if (!account) {
    return (
      <Link href="/dang-nhap" className={`inline-flex items-center gap-1.5 text-sm font-medium text-ink-900/75 hover:text-ink-900 ${className}`}>
        <LogIn className="size-4" aria-hidden /><span className="dm-login-label">Đăng nhập</span>
      </Link>
    );
  }
  const out = async () => {
    try {
      await api.logout();
      updateAccount(null);
    } catch {
      await refresh();
    }
    router.push('/');
  };
  return (
    <span className={`inline-flex items-center gap-2 text-sm ${className}`}>
      <span className="max-w-[10rem] truncate font-medium text-ink-900" title={account.email}>
        {account.name}{ROLE_LABEL[account.role] && !account.name.includes(ROLE_LABEL[account.role]) ? <span className="ml-1 font-normal text-ink-900/55">· {ROLE_LABEL[account.role]}</span> : null}
      </span>
      <Notifications key={account.id}/>
      <button type="button" onClick={out} title={account.name + ' · Thoát'} className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-ink-900/70 hover:bg-cream-50 hover:text-ink-900">
        <LogOut className="size-4" aria-hidden /><span className="max-sm:sr-only">Thoát</span>
      </button>
    </span>
  );
}
