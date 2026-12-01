'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { DealResponse } from '../../lib/api-types';
import { getApi } from '../../lib/client/api';
import { getIdentity, myDealIds } from '../../lib/client/identity';
import { ROLE_NAME, money, turnLine } from '../../lib/client/labels';
import { useAccount } from '../../lib/client/useAccount';
import { Card } from './ui';
import { AppBar } from './DealPage';
import { DemoStrip } from './landing/Sections';

/** Danh sách giao dịch của người dùng trên trình duyệt này (mỗi giao dịch có link riêng). */
export default function MyDeals() {
  const api = useMemo(() => getApi(), []);
  const { enabled, account, ready } = useAccount();
  const [deals, setDeals] = useState<DealResponse[] | null>(null);

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    (async () => {
      // Giao dịch có link trên trình duyệt này, cộng giao dịch gắn với tài khoản (mở được ở mọi thiết bị).
      const ids = new Set(myDealIds());
      if (account) { try { for (const d of await api.myDeals()) ids.add(d.dealId); } catch { /* bỏ qua */ } }
      const out: DealResponse[] = [];
      for (const id of ids) {
        try { out.push(await api.getDeal(id)); } catch { /* giao dịch không còn */ }
      }
      if (alive) setDeals(out);
    })();
    return () => { alive = false; };
  }, [api, ready, account]);

  return (
    <div className="min-h-screen">
      <DemoStrip />
      <AppBar />
      <div className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="font-display text-[length:clamp(1.7rem,3vw,2.5rem)] font-semibold leading-tight tracking-tight text-ink-900">Giao dịch của tôi</h1>
        {enabled && ready && !account ? (
          <p className="mt-3 text-[15px] text-ink-900/70">Đây là giao dịch trên trình duyệt này. <Link href="/dang-nhap?next=/giao-dich" className="font-semibold text-brand-600 underline underline-offset-4">Đăng nhập</Link> để thấy cả giao dịch ở thiết bị khác.</p>
        ) : null}
        {deals === null ? <p className="mt-6 text-ink-900/60">Đang tải…</p> : null}
        {deals && deals.length === 0 ? (
          <Card className="mt-6" title="Bạn chưa có giao dịch nào" eyebrow="Trống">
            <p className="max-w-xl text-[15px] leading-relaxed text-ink-900/75">Dán một đoạn chat mua bán ở trang chủ để tạo giao dịch, hoặc mở link mà người kia gửi cho bạn.</p>
            <Link href="/#bat-dau" className="mt-4 inline-flex items-center gap-2 rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">Tạo giao dịch<ArrowRight className="size-4" /></Link>
          </Card>
        ) : null}
        <ul className="mt-6 divide-y divide-cream-100 border-y border-cream-100">
          {(deals ?? []).map(v => {
            const you = v.viewerRole ?? getIdentity(v.dealId)?.role ?? 'buyer';
            return (
              <li key={v.dealId}>
                <Link href={`/d/${v.dealId}`} className="flex items-center justify-between gap-4 py-4 hover:bg-white/60">
                  <div className="min-w-0">
                    <p className="font-display text-xl font-semibold text-ink-900">{v.product}</p>
                    <p className="mt-0.5 text-sm text-ink-900/65">{turnLine(v, you)}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    {v.price ? <p className="font-mono text-sm font-bold text-ink-900">{money(v.price)}</p> : null}
                    <p className="text-xs text-ink-900/55">Bạn là {ROLE_NAME[you].toLowerCase()}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
