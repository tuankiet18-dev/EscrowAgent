'use client';
import { useEffect, useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { APP_HOST, APP_NAME } from '../../lib/config';
import { hostStatus } from '../../lib/client/link-check';
import { shortCode } from '../../lib/client/labels';

/**
 * "Link này có đúng là DealMate?": giúp người dùng phân biệt trang thật với trang giữ tiền giả mạo.
 * `host` chỉ truyền vào khi test; không truyền thì đọc từ trình duyệt (sau khi tải xong để khớp với máy chủ).
 */
export function LinkCheck({ dealId, host }: { dealId: string; host?: string }) {
  const [current, setCurrent] = useState<string | null>(host ?? null);
  useEffect(() => { if (host === undefined) setCurrent(window.location.hostname); }, [host]);
  const unknown = current !== null && hostStatus(current) === 'unknown';
  return (
    <section aria-label={`Link này có đúng là ${APP_NAME}?`} className="dm-link-check">
      <h3>{unknown ? <ShieldAlert className="size-4" aria-hidden /> : <ShieldCheck className="size-4" aria-hidden />}Link này có đúng là {APP_NAME}?</h3>
      {unknown ? (
        <p role="alert" className="dm-link-alert">Bạn đang không ở trang chính thức của {APP_NAME}. Đừng nhập thông tin hay chuyển tiền ở đây. Trang chính thức là <b>{APP_HOST}</b>.</p>
      ) : null}
      <ul>
        <li>Tên miền chính thức: <b>{APP_HOST}</b></li>
        <li>Mã giao dịch: <b>{shortCode(dealId)}</b>. Hai bên đối chiếu mã này trong chat.</li>
        <li>{APP_NAME} không bao giờ yêu cầu chuyển khoản vào tài khoản cá nhân hay gửi mã OTP.</li>
      </ul>
    </section>
  );
}
