import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Bricolage_Grotesque, JetBrains_Mono } from 'next/font/google';
import type { ReactNode } from 'react';
import { AccountProvider } from '../lib/client/useAccount';
import './globals.css';
import './product.css';
import { APP_NAME, APP_SUBTITLE, APP_TAGLINE } from '../lib/config';

const font = Be_Vietnam_Pro({ subsets: ['latin', 'vietnamese'], weight: ['400', '500', '600', '700'], variable: '--font-be-vietnam', display: 'swap' });

const display = Bricolage_Grotesque({ subsets: ['latin', 'latin-ext', 'vietnamese'], weight: ['500', '600', '700'], variable: '--font-bricolage', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin', 'vietnamese'], weight: ['500', '700'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = { title: `${APP_NAME}: ${APP_TAGLINE}`, description: APP_SUBTITLE, icons: {icon:'/images/dealmate-mark.webp'} };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" data-scroll-behavior="smooth" className={`${font.variable} ${mono.variable} ${display.variable}`}>
      <body className="font-sans"><AccountProvider>{children}</AccountProvider></body>
    </html>
  );
}
