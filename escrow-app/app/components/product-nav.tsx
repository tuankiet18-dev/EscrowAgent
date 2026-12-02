'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowUpRight, Home, Layers, Wallet } from 'lucide-react';
import { APP_NAME } from '../../lib/config';
import { AccountMenu } from './AccountMenu';

const links = [
  {href:'/', label:'Trang chủ', icon:Home},
  {href:'/giao-dich', label:'Giao dịch', icon:Layers},
  {href:'/vi', label:'Ví giữ hộ', icon:Wallet},
];

export function ProductNav({current}: {current?: string}) {
  return <header className="dm-nav">{current && <a className="dm-skip" href="#product-content">Đến nội dung chính</a>}<div className="dm-wrap dm-nav-inner">
    <Link className="dm-brand" href="/" aria-label={APP_NAME + ', trang chủ'}>
      <img src="/images/dealmate-mark.webp" alt="" width={39} height={29} />{APP_NAME}<b>.</b>
    </Link>
    <nav aria-label="Điều hướng chính">{links.map(({href,label,icon:Icon}) =>
      <Link key={href} href={href} aria-current={href === current ? 'page' : undefined}><Icon size={17} aria-hidden />{label}</Link>)}</nav>
    <AccountMenu className="dm-account"/>
  </div></header>;
}

export function ProductFooter({children}: {children?: ReactNode}) {
  return <footer className="dm-wrap dm-footer">
    <Link href="/" className="dm-wordmark">{APP_NAME}<b>.</b></Link>
    <div>{children}<Link href="/#hoi-dap">Hỏi đáp <ArrowUpRight size={16}/></Link></div>
  </footer>;
}
