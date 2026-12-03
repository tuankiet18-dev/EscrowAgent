import { APP_HOST } from '../config';

export type HostStatus = 'official' | 'dev' | 'unknown';

// Bản xem trước của nhóm trên Vercel: chỉ đúng dự án và đúng tài khoản nhóm, không nhận mọi tên miền *.vercel.app.
const TEAM_PREVIEW = /^escrowagent-escrow-app-[a-z0-9-]+-tuankiet18-devs-projects\.vercel\.app$/;

/** Trang đang mở có phải trang chính thức không. Dùng để cảnh báo khi người dùng bị dẫn tới trang giữ tiền giả. */
export function hostStatus(host: string): HostStatus {
  if (host === APP_HOST) return 'official';
  if (host === 'localhost' || host === '127.0.0.1' || TEAM_PREVIEW.test(host)) return 'dev';
  return 'unknown';
}
