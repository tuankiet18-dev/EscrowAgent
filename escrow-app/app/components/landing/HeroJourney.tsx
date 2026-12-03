'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, LockKeyhole, Pause, Play, UserRound } from 'lucide-react';

export function HeroJourney() {
  const [paused, setPaused] = useState(false);
  const [outcome, setOutcome] = useState<'release' | 'hold'>('release');
  const MotionIcon = paused ? Play : Pause;
  const motionLabel = paused ? 'Tiếp tục chuyển động' : 'Tạm dừng chuyển động';

  return <section className="dm-journey" data-paused={paused} data-outcome={outcome} aria-labelledby="dm-journey-title">
    <div className="dm-wrap dm-journey-inner">
      <div className="dm-journey-intro">
        <h2 id="dm-journey-title">Khoản tiền đi đâu?</h2>
        <p>Thử hai kết quả kiểm hàng để xem khoản giữ hộ được xử lý thế nào.</p>
        <Link href="/giao-dich" className="dm-journey-link">Mở giao dịch của tôi <ArrowUpRight size={16} aria-hidden /></Link>
      </div>
      <div className="dm-journey-demo">
        <div className="dm-journey-controls">
          <div className="dm-journey-options" role="group" aria-label="Kết quả kiểm hàng">
            <button type="button" aria-pressed={outcome === 'release'} onClick={() => setOutcome('release')}>Đủ điều kiện</button>
            <button type="button" aria-pressed={outcome === 'hold'} onClick={() => setOutcome('hold')}>Báo hàng không đúng</button>
          </div>
          <button type="button" className="dm-journey-pause" aria-label={motionLabel} title={motionLabel} onClick={() => setPaused(previous => !previous)}>
            <MotionIcon size={17} aria-hidden />
          </button>
        </div>
        <div key={outcome} className="dm-journey-sequence">
          <div className="dm-escrow-flow">
            <span className="dm-escrow-track" aria-hidden><span className="dm-escrow-token" /></span>
            <ol aria-label="Luồng giữ hộ">
              <li><span className="dm-escrow-node"><UserRound size={21} aria-hidden /></span><span>Người mua</span></li>
              <li><span className="dm-escrow-node"><LockKeyhole size={22} aria-hidden /></span><span>Ví giữ hộ</span></li>
              <li><span className="dm-escrow-node"><UserRound size={21} aria-hidden /></span><span>Người bán</span></li>
            </ol>
          </div>
          <div className="dm-escrow-phases" aria-hidden>
            <strong>Người mua đặt tiền sau khi hai bên xác nhận</strong>
            <strong>Tiền được giữ trong lúc giao và kiểm hàng</strong>
            <strong>{outcome === 'release' ? 'Tiền chuyển cho người bán khi đủ điều kiện' : 'Tiền tiếp tục được giữ hộ'}</strong>
          </div>
        </div>
        <p className="sr-only" aria-live="polite">{outcome === 'release'
          ? 'Người mua đặt tiền sau khi cả hai xác nhận cam kết. Tiền được giữ trong lúc giao và kiểm hàng, rồi chuyển cho người bán khi đủ điều kiện.'
          : 'Khi người mua báo hàng không đúng, tiền tiếp tục được giữ hộ trong lúc hai bên xử lý.'}</p>
      </div>
    </div>
  </section>;
}
