import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { APP_NAME, APP_SUBTITLE } from '../lib/config';

export const metadata: Metadata = { title: `${APP_NAME}: ${APP_SUBTITLE}`, description: APP_SUBTITLE };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
