'use client';
import { Bell } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { DealStateName } from '../../lib/api-types';
import { stateNames } from '../../lib/client/state-names';

type Notice = { dealId: string; product: string; state: DealStateName };

export function Notifications() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notice[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setItems(null);
    setError(false);
    async function load() {
      try {
        const response = await fetch('/api/my/notifications', {cache:'no-store', signal:controller.signal});
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) setItems(data.notifications);
      } catch { if (!controller.signal.aborted) setError(true); }
    }
    void load();
    return () => controller.abort();
  }, [open]);
  return <span className="relative" onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}>
    <button type="button" aria-label="Thông báo" title="Thông báo" aria-expanded={open}
      className="rounded-md p-2" onClick={() => setOpen(!open)}><Bell size={18}/></button>
    {open && <span className="absolute right-0 top-full z-50 grid w-64 gap-2 rounded-lg border bg-white p-3 shadow-lg max-h-80 overflow-auto">
      <strong>Thông báo giao dịch</strong>
      {error ? 'Chưa tải được thông báo.' : !items ? 'Đang tải…' : !items.length ? 'Chưa có thông báo.' :
        items.map(n => <Link key={n.dealId} className="grid border-t py-2" href={'/d/'+n.dealId} onClick={() => setOpen(false)}>
          <strong>{n.product}</strong><small>{stateNames[n.state]}</small></Link>)}
    </span>}
  </span>;
}
