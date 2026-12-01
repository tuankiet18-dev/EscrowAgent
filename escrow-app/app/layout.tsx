import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, JetBrains_Mono, Newsreader } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';
import { APP_NAME, APP_SUBTITLE } from '../lib/config';

const font = Be_Vietnam_Pro({ subsets: ['latin', 'vietnamese'], weight: ['400', '500', '600', '700'], variable: '--font-be-vietnam', display: 'swap' });

const serif = Newsreader({ subsets: ['latin', 'vietnamese'], weight: ['400', '500', '600', '700'], style: ['normal', 'italic'], variable: '--font-newsreader', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin', 'vietnamese'], weight: ['500', '700'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = { title: `${APP_NAME}: Mua hàng qua chat, không lo mất tiền oan`, description: APP_SUBTITLE };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" className={`${font.variable} ${mono.variable} ${serif.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
