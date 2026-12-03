import { BadgeCheck } from 'lucide-react';
import { APP_NAME } from '../../lib/config';
import { ROLE_NAME } from '../../lib/client/labels';

export interface ReputationData { completed: number; refunded: number; split: number; joined: string }

/** Uy tín của bên kia: chỉ số đếm từ giao dịch đã kết thúc. Không sao, không nhận xét, không cảnh báo đỏ. */
export function ReputationCard({ who, reputation }: { who: 'buyer' | 'seller'; reputation: ReputationData | null }) {
  const total = reputation ? reputation.completed + reputation.refunded + reputation.split : 0;
  const [year, month] = reputation?.joined.split('-') ?? [];
  const parts = reputation && total > 0 ? [
    `${reputation.completed} giao dịch hoàn tất`,
    ...(reputation.refunded ? [`${reputation.refunded} hoàn tiền`] : []),
    ...(reputation.split ? [`${reputation.split} chia tiền`] : []),
    `tham gia ${month}/${year}`,
  ].join(' · ') : null;
  return (
    <section aria-label={`${ROLE_NAME[who]} trên ${APP_NAME}`} className="dm-reputation">
      <h3><BadgeCheck className="size-4" aria-hidden />{ROLE_NAME[who]} trên {APP_NAME}</h3>
      {!reputation ? <p>Chưa có thông tin: bên kia chưa mở link hoặc chưa đăng nhập.</p>
        : parts ? <p>{parts}</p> : <p>Giao dịch đầu tiên trên {APP_NAME}</p>}
      <small>Số liệu đếm từ các giao dịch đã kết thúc trên {APP_NAME}.</small>
    </section>
  );
}
