// Chế độ giám khảo (?judge=1): bật những lối tắt chỉ có ở bản dùng thử: giao dịch mẫu có sẵn, lối vào bảng mô phỏng
// (hệ thống của đơn vị vận chuyển và nhân viên DealMate), tua giờ. Người dùng thường KHÔNG thấy các lối này:
// sản phẩm mặc định là đúng nghiệp vụ thật, người mua và người bán chỉ làm việc của chính mình.
// Cờ được nhớ trong tab (sessionStorage); ?judge=0 tắt.
import { useEffect, useState } from 'react';

const KEY = 'dealmate-judge';

export function readJudge(): boolean {
  try {
    const q = new URLSearchParams(window.location.search).get('judge');
    if (q === '1') sessionStorage.setItem(KEY, '1');
    if (q === '0') sessionStorage.removeItem(KEY);
    return sessionStorage.getItem(KEY) === '1';
  } catch { return false; }
}

/** `forced` dùng cho test; không truyền thì đọc từ địa chỉ trang và bộ nhớ tab. */
export function useJudge(forced?: boolean): boolean {
  const [judge, setJudge] = useState(!!forced);
  useEffect(() => { if (forced === undefined) setJudge(readJudge()); }, [forced]);
  return judge;
}
