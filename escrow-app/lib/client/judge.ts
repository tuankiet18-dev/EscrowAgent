// Lối tắt dùng thử (giao dịch mẫu, chat mẫu, nút "Điền sẵn" tài khoản, lối vào bảng vận hành): bản dự thi BẬT SẴN,
// để giám khảo chỉ cần một link và mọi tab, kể cả cửa sổ ẩn danh mở từ link mời, đều có lối tắt.
// Bản thật đặt NEXT_PUBLIC_DEMO_SHORTCUTS=0 để tắt. ?judge=0 tắt trong tab này (xem sản phẩm thuần), ?judge=1 bật lại.
// Máy chủ không phân biệt chế độ này: mọi quyền vẫn kiểm ở API.
import { useEffect, useState } from 'react';

const KEY = 'dealmate-judge';

export function readJudge(): boolean {
  const byDefault = process.env.NEXT_PUBLIC_DEMO_SHORTCUTS !== '0';
  try {
    const q = new URLSearchParams(window.location.search).get('judge');
    if (q === '1' || q === '0') sessionStorage.setItem(KEY, q);
    const stored = sessionStorage.getItem(KEY);
    return stored === null ? byDefault : stored === '1';
  } catch { return byDefault; }
}

/** `forced` dùng cho test; không truyền thì đọc từ địa chỉ trang và bộ nhớ tab. */
export function useJudge(forced?: boolean): boolean {
  const [judge, setJudge] = useState(!!forced);
  useEffect(() => { if (forced === undefined) setJudge(readJudge()); }, [forced]);
  return judge;
}
