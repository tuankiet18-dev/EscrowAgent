'use client';
import { useCallback, useEffect, useState } from 'react';
import type { Api, QueueDeal } from '../../lib/client/api';
import { ApiException } from '../../lib/client/api';
import { money } from '../../lib/client/labels';
import { Badge, Card } from './ui';

type Status = 'picked' | 'delivering' | 'delivered' | 'failed' | 'lost' | 'damaged' | 'returned_to_sender';
const NEXT: Record<string, { status: Status; label: string }> = {
  created: { status: 'picked', label: 'Đã lấy hàng' },
  picked: { status: 'delivering', label: 'Đang giao' },
  delivering: { status: 'delivered', label: 'Giao thành công' },
};
const STATUS_NAME: Record<string, string> = { created: 'Chờ lấy', picked: 'Đã lấy', delivering: 'Đang giao' };
const INCIDENTS: { status: Status; label: string }[] = [
  { status: 'failed', label: 'Giao không thành' }, { status: 'lost', label: 'Thất lạc' }, { status: 'damaged', label: 'Hàng hỏng' },
];

/** Màn của tài khoản đơn vị vận chuyển (mô phỏng): vận đơn đang chạy và các nút gửi trạng thái, giống hệ thống thật gọi webhook. */
export function CarrierDesk({ api }: { api: Api }) {
  const [rows, setRows] = useState<QueueDeal[] | null>(null);
  const [manual, setManual] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    try { const q = await api.staffQueue(); setRows(q.deals.filter(d => d.waybill)); setManual(q.manualMode); setError(null); }
    catch (e) { setError(e instanceof ApiException ? e.message : 'Chưa tải được danh sách vận đơn.'); }
  }, [api]);
  useEffect(() => {
    void load();
    const t = setInterval(() => { if (!document.hidden) void load(); }, 3000);
    return () => clearInterval(t);
  }, [load]);
  const toggleManual = async () => {
    setError(null);
    try { await api.carrierManualMode(!manual); await load(); }
    catch (e) { setError(e instanceof ApiException ? e.message : 'Chưa đổi được chế độ.'); }
  };
  const send = async (waybill: string, status: Status) => {
    setBusy(waybill); setError(null);
    try { await api.carrierSend({ waybill, status }); await load(); }
    catch (e) { setError(e instanceof ApiException ? e.message : 'Chưa gửi được trạng thái.'); }
    finally { setBusy(null); }
  };
  return (
    <section aria-label="Vận đơn đang chạy" className="mt-8">
      <h2 className="font-display text-2xl font-semibold text-ink-900">Vận đơn đang chạy</h2>
      <p className="mt-1 text-sm text-ink-900/65">Mỗi nút là một trạng thái đơn vị vận chuyển gửi về DealMate. Sự cố nằm trong mục "Sự cố".</p>
      <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-white p-3 ring-1 ring-cream-100">
        <button type="button" onClick={toggleManual}
          className={`rounded-md px-3.5 py-2 text-sm font-semibold ${manual ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-300' : 'bg-brand-600 text-white'}`}>
          {manual ? 'Đang ở chế độ bấm tay: bấm để cho chạy tự động lại' : 'Chuyển sang chế độ bấm tay'}
        </button>
        <span className="text-sm text-ink-900/65">{manual ? 'Máy chủ không tự gửi mốc nữa. Bạn gửi từng mốc hoặc sự cố bên dưới.' : 'Máy chủ đang tự gửi các mốc vận chuyển sau vài giây. Bật chế độ bấm tay để dựng sự cố.'}</span>
      </div>
      {error ? <p role="alert" className="mt-3 text-sm font-medium text-coral-600">{error}</p> : null}
      {rows && rows.length === 0 ? <Card className="mt-4" title="Chưa có vận đơn nào"><p className="text-[15px] text-ink-900/70">Khi người bán tạo vận đơn, nó sẽ hiện ở đây.</p></Card> : null}
      <ul className="mt-4 space-y-4">
        {(rows ?? []).map(r => {
          const next = NEXT[r.status ?? ''];
          return (
            <li key={r.waybill!} className="rounded-lg bg-white p-4 ring-1 ring-cream-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-sm font-bold text-ink-900">{r.waybill}</p>
                  <p className="text-sm text-ink-900/65">{r.product}{r.price ? ` · ${money(r.price)}` : ''} · {r.leg === 'return' ? 'Chiều trả về' : 'Chiều giao đi'}</p>
                </div>
                <Badge tone="info">{STATUS_NAME[r.status ?? ''] ?? r.status}</Badge>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {next ? (
                  <button type="button" disabled={busy === r.waybill} onClick={() => send(r.waybill!, next.status)}
                    className="rounded-md bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-60">{next.label}</button>
                ) : null}
                <details className="text-sm">
                  <summary className="cursor-pointer rounded-md px-3 py-2 font-medium text-ink-900/70 hover:bg-cream-50">Sự cố</summary>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {INCIDENTS.map(i => (
                      <button key={i.status} type="button" disabled={busy === r.waybill} onClick={() => send(r.waybill!, i.status)}
                        className="rounded-md px-3 py-1.5 font-medium text-coral-600 ring-1 ring-coral-500/40 hover:bg-coral-500/10 disabled:opacity-60">{i.label}</button>
                    ))}
                  </div>
                </details>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
