import { randomUUID } from 'node:crypto';
import type { Db } from '../db';
import { HttpError } from '../http';
import type { LockedPresetDeal } from './contract';

// Stage 0 is reserved for in-flight uploads. No original image or OCR result is kept here.
// Real time keeps expiry independent of the session's accelerated demo clock.
const LEASE_MS = 90_000;
export const uploadBusy = () => new HttpError(409, 'UploadInProgress', 'Ảnh đang được xử lý. Vui lòng thử lại sau.');

export async function uploadLease(deal: LockedPresetDeal, scope: string) {
  const { rows: [lease] } = await deal.tx.query<{id: string; at: number | string}>(
    'SELECT id,at FROM evidence WHERE deal_id=$1 AND stage=0 AND kind=$2 ORDER BY at DESC,id DESC LIMIT 1',
    [deal.dealId, scope]);
  return lease && { token: lease.id, active: Number(lease.at) > Date.now() - LEASE_MS };
}

export async function hasLiveUpload(deal: LockedPresetDeal, scope: string) {
  return (await uploadLease(deal, scope))?.active === true;
}

export async function claimUpload(deal: LockedPresetDeal, scope: string, imageSha256: string) {
  // The caller holds the deal row lock. An expired claim can be replaced after a worker stops.
  await deal.tx.query('DELETE FROM evidence WHERE deal_id=$1 AND stage=0 AND kind=$2', [deal.dealId, scope]);
  const token = randomUUID();
  await deal.tx.query(
    'INSERT INTO evidence (id,deal_id,stage,kind,image_sha256,read_value,at) VALUES ($1,$2,0,$3,$4,$5,$6)',
    [token, deal.dealId, scope, imageSha256, '{}', Date.now()]);
  return token;
}

const deleteLease = 'DELETE FROM evidence WHERE stage=0 AND id=$1';

export async function finishUpload(deal: LockedPresetDeal, token: string) {
  const { rows } = await deal.tx.query(deleteLease + ' AND deal_id=$2 RETURNING id', [token, deal.dealId]);
  if (!rows.length) throw uploadBusy();
}

export async function releaseUpload(db: Db, token: string) {
  // An expired request must never remove a replacement claim.
  await db.query(deleteLease, [token]).catch(() => undefined);
}
