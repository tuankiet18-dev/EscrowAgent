import type { Db } from '../db';
import { invalid, notFound } from '../http';
import { withDeal } from '../service';
import { DomainError, type CarrierStatus, type ShipStatus } from './types';

export async function applyCarrierEvent(db: Db, sessionId: string, waybill: string, status: CarrierStatus, at?: number) {
  const found = await db.query<{ deal_id: string; leg: 'out' | 'return' }>(
    'SELECT s.deal_id,s.leg FROM shipments s JOIN deals d ON d.id=s.deal_id WHERE s.waybill=$1 AND d.session_id=$2',
    [waybill, sessionId]);
  const shipment = found.rows[0];
  if (!shipment) throw notFound();
  const returnPickup = shipment.leg === 'return' && status === 'picked' ? { waybill, at } : undefined;
  return withDeal(db, sessionId, shipment.deal_id, async deal => {
    const repeatable = status === 'delivering' || status === 'failed';
    const keyPrefix = `carrier:${waybill}:`;
    const idemKey = repeatable ? null : keyPrefix + status;
    if (idemKey) {
      const existing = await deal.tx.query('SELECT id FROM shipment_events WHERE idem_key=$1', [idemKey]);
      if (existing.rows.length) return deal.view();
    }
    const { rows: [milestones] } = await deal.tx.query<{
      status: ShipStatus; created_at: number | string; picked_at: number | string | null;
    }>(
      `SELECT s.status, s.created_at, pickup.at AS picked_at FROM shipments s
       LEFT JOIN shipment_events pickup ON pickup.idem_key=$2 WHERE s.waybill=$1`,
      [waybill, keyPrefix + 'picked']);
    if (!milestones) throw notFound();
    // Arbitration can start a new return leg. A completed waybill cannot move that leg.
    if (['lost', 'damaged', 'returned_to_sender', 'delivered'].includes(milestones.status)) {
      throw new DomainError('IllegalTransition');
    }
    if (at !== undefined) {
      if (at > deal.now) throw invalid();
      // Delivery attempts may reach the webhook out of order after pickup.
      const earliest = Math.max(Number(milestones.created_at), Number(milestones.picked_at ?? milestones.created_at));
      if (at < earliest) throw invalid();
    }
    const occurredAt = at ?? deal.now;
    await deal.act({type:'CARRIER', actor:'carrier', leg:shipment.leg, status}, { carrierAt: occurredAt });
    await deal.tx.query(
      "INSERT INTO shipment_events(waybill,status,at,source,idem_key) VALUES ($1,$2,$3,'simulated',$4)",
      [waybill,status,occurredAt,idemKey]);
    if (status !== 'failed') {
      await deal.tx.query('UPDATE shipments SET status=$2 WHERE waybill=$1', [waybill,status]);
    }
    // A late delivery can start a review window that has already elapsed.
    if (status === 'delivered' && occurredAt < deal.now) await deal.settleDue();
    return deal.view();
  }, returnPickup);
}
