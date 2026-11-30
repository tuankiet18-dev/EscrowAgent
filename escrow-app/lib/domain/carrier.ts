import type { Db } from '../db';
import { notFound } from '../http';
import { withDeal } from '../service';
import type { CarrierStatus } from './types';

export async function applyCarrierEvent(db: Db, sessionId: string, waybill: string, status: CarrierStatus, at?: number) {
  const found = await db.query<{ deal_id: string; leg: 'out' | 'return' }>(
    'SELECT s.deal_id,s.leg FROM shipments s JOIN deals d ON d.id=s.deal_id WHERE s.waybill=$1 AND d.session_id=$2',
    [waybill, sessionId]);
  const shipment = found.rows[0];
  if (!shipment) throw notFound();
  return withDeal(db, sessionId, shipment.deal_id, async deal => {
    const repeatable = status === 'delivering' || status === 'failed';
    const idemKey = repeatable ? null : 'carrier:' + waybill + ':' + status;
    if (idemKey) {
      const existing = await deal.tx.query('SELECT id FROM shipment_events WHERE idem_key=$1', [idemKey]);
      if (existing.rows.length) return deal.view();
    }
    await deal.act({type:'CARRIER', actor:'carrier', leg:shipment.leg, status});
    await deal.tx.query(
      "INSERT INTO shipment_events(waybill,status,at,source,idem_key) VALUES ($1,$2,$3,'simulated',$4)",
      [waybill,status,at ?? deal.now,idemKey]);
    await deal.tx.query('UPDATE shipments SET status=$2 WHERE waybill=$1', [waybill,status]);
    return deal.view();
  });
}
