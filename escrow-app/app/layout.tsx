import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Bricolage_Grotesque, JetBrains_Mono, Newsreader } from 'next/font/google';
import type { ReactNode } from 'react';
import { AccountProvider } from '../lib/client/useAccount';
import './globals.css';
import './product.css';
import { APP_NAME, APP_SUBTITLE, APP_TAGLINE } from '../lib/config';

const font = Be_Vietnam_Pro({ subsets: ['latin', 'vietnamese'], weight: ['400', '500', '600', '700'], variable: '--font-be-vietnam', display: 'swap' });

const display = Bricolage_Grotesque({ subsets: ['latin', 'latin-ext', 'vietnamese'], weight: ['500', '600', '700'], variable: '--font-bricolage', display: 'swap' });
// Chữ nghiêng nhấn mạnh ở tiêu đề: cần bộ ký tự tiếng Việt, Georgia không có nên dấu bị tách rời.
const serif = Newsreader({ subsets: ['latin', 'vietnamese'], style: ['italic'], weight: ['400'], variable: '--font-serif', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin', 'vietnamese'], weight: ['500', '700'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = { title: `${APP_NAME}: ${APP_TAGLINE}`, description: APP_SUBTITLE, icons: {icon:[{url:'/images/dealmate-icon.png',type:'image/png',sizes:'256x256'}],apple:'/images/dealmate-icon.png'} };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" data-scroll-behavior="smooth" className={`${font.variable} ${mono.variable} ${display.variable} ${serif.variable}`}>
      <body className="font-sans"><AccountProvider>{children}</AccountProvider></body>
    </html>
  );
}
