'use client';
import Link from 'next/link';
import { Home, Layers, Wallet } from 'lucide-react';
import { APP_NAME } from '../../lib/config';
import { AccountMenu } from './AccountMenu';

const links = [
  {href:'/', label:'Trang chủ', icon:Home},
  {href:'/giao-dich', label:'Giao dịch', icon:Layers},
  {href:'/vi', label:'Ví giữ hộ', icon:Wallet},
];

export function ProductNav({current}: {current?: string}) {
  return <header className="dm-nav"><div className="dm-wrap dm-nav-inner">
    <Link className="dm-brand" href="/" aria-label={APP_NAME + ', trang chủ'}>
      <img src="/images/dealmate-mark.webp" alt="" width={39} height={29} />{APP_NAME}<b>.</b>
    </Link>
    <nav aria-label="Điều hướng chính">{links.map(({href,label,icon:Icon}) =>
      <Link key={href} href={href} aria-current={href === current ? 'page' : undefined}><Icon size={17} aria-hidden />{label}</Link>)}</nav>
    <AccountMenu className="dm-account"/>
  </div></header>;
}
