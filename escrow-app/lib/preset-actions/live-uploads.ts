import { readEvidence } from '../ai/read-evidence';
import { requireLiveAi, requestQuota } from '../ai/quota';
import { MAX_RETAKES } from '../config';
import { openDb } from '../db';
import { tierOf } from '../domain/terms';
import { DomainError } from '../domain/types';
import { errorResponse, HttpError, invalid } from '../http';
import { withDeal } from '../service';
import { readAccess, partyView, privateJson } from '../deal-access';
import type { LockedPresetDeal } from './contract';
import { inspection, recordEvidence, retakeKind, sameEvidenceBatch, savedEvidence, type EvidencePhoto } from './evidence';
import { mediaType, readUpload, type UploadAction, type UploadedPhoto } from './multipart';
import { inspectionResponse, inspectionView, inspectPhotos, shipPhotos } from './photo-actions';
import { claimUpload, finishUpload, hasLiveUpload, releaseUpload, uploadBusy, uploadLease } from './upload-lease';

const targets = {
  ship: { role: 'seller', state: 'LOCKED', stage: 1 },
  evidence: { role: 'buyer', state: 'INSPECTION', stage: 2 },
  retake: { role: 'buyer', state: 'INSPECTION', stage: 2 },
  return: { role: 'seller', state: 'RETURN_DELIVERED', stage: 3 },
} as const;
type Upload = Awaited<ReturnType<typeof readUpload>>;
type UploadPlan = { cached: object } | { attempt?: number };

async function existingShipment(deal: LockedPresetDeal) {
  const { rows } = await deal.tx.query<{waybill: string}>(
    "SELECT waybill FROM shipments WHERE deal_id=$1 AND leg='out' ORDER BY created_at DESC, waybill DESC LIMIT 1",
    [deal.dealId]);
  if (!rows.length) throw new DomainError('IllegalTransition');
  return rows[0].waybill;
}

async function planRetake(deal: LockedPresetDeal, upload: Upload): Promise<UploadPlan> {
  const term = deal.terms.find(t => t.key === upload.key);
  if (!term || tierOf(term.key) !== 1) throw invalid();
  const kind = retakeKind(term.key);
  const previous = await savedEvidence(deal, 2, kind);
  if (previous.some(photo => photo.imageSha256 === upload.photos[0].imageSha256)) {
    return { cached: await inspectionView(deal) };
  }
  const running = await hasLiveUpload(deal, kind);
  if (previous.length + Number(running) >= MAX_RETAKES) {
    throw new HttpError(429, 'RetakeLimit', 'Bạn đã hết lượt chụp lại cho tiêu chí này.');
  }
  if (running) throw uploadBusy();
  const current = await inspection(deal);
  if (!current.hasReads || current.results.find(result => result.key === term.key)?.verdict !== 'unknown') {
    throw new DomainError('IllegalTransition');
  }
  return { attempt: previous.length + 1 };
}

async function planUpload(deal: LockedPresetDeal, action: UploadAction, upload: Upload): Promise<UploadPlan> {
  const target = targets[action];
  const shippingReplay = action === 'ship' && deal.state === 'SHIPPED';
  if (deal.state !== target.state && !shippingReplay) throw new DomainError('IllegalTransition');
  if (action === 'retake') return planRetake(deal, upload);
  const existing = await savedEvidence(deal, target.stage);
  if (existing.length || shippingReplay) {
    // Initial evidence belongs to one submission. A network retry of that batch reuses its result.
    if (!sameEvidenceBatch(upload.photos, existing)) throw new DomainError('IllegalTransition');
    if (shippingReplay) return { cached: await shipPhotos(deal, existing, await existingShipment(deal)) };
    if (action === 'evidence') return { cached: await inspectionView(deal) };
    if (action === 'return') return { cached: await deal.view() };
    throw new DomainError('IllegalTransition');
  }
  if (await hasLiveUpload(deal, action)) throw uploadBusy();
  return {};
}

function uniqueImages(photos: UploadedPhoto[]) {
  return new Map(photos.map(photo => [photo.imageSha256, photo]));
}

async function readBatch(photos: UploadedPhoto[], unique: ReturnType<typeof uniqueImages>, beforeFallback: () => Promise<void>): Promise<EvidencePhoto[]> {
  const completed = await Promise.allSettled([...unique.values()].map(async ({imageSha256, bytes, mime}) =>
    [imageSha256, await readEvidence(bytes, mime, beforeFallback)] as const));
  const reads = new Map(completed.map(result => {
    if (result.status === 'rejected') throw result.reason;
    return result.value;
  }));
  return photos.map(({kind, imageSha256}) => ({ kind, imageSha256, cachedRead: reads.get(imageSha256)! }));
}

async function storeReads(deal: LockedPresetDeal, action: UploadAction, photos: EvidencePhoto[], attempt?: number) {
  if (action === 'ship') return shipPhotos(deal, photos);
  if (action === 'evidence') return inspectPhotos(deal, photos);
  if (action === 'return') {
    await recordEvidence(deal, 3, photos);
    return deal.view();
  }
  await recordEvidence(deal, 2, photos, attempt);
  return inspectionResponse(deal);
}

type Context = { params: Promise<{ id: string }> };
type Handler = (request: Request, context: Context) => Promise<Response>;

export function photoPost(action: UploadAction, jsonPost?: Handler): Handler {
  return async (request, context) => {
    const type = mediaType(request);
    if (type === 'application/json' && jsonPost) return jsonPost(request, context);
    let quota: ReturnType<typeof requestQuota> | undefined;
    try {
      if (type !== 'multipart/form-data') {
        throw new HttpError(415, 'UnsupportedMediaType', 'Yêu cầu này cần tải ảnh dạng multipart/form-data.');
      }
      const db = openDb();
      const { id } = await context.params;
      const access = await readAccess(db, request, id);
      if (access.role !== targets[action].role) throw new DomainError('Forbidden');
      const upload = await readUpload(request, action);
      const scope = upload.key ? retakeKind(upload.key) : action;
      const prepared = await withDeal(db, access, id, async deal => {
        const plan = await planUpload(deal, action, upload);
        if ('cached' in plan) return { cached:await partyView(deal.tx, id, access.role, plan.cached) };
        requireLiveAi();
        const token = await claimUpload(deal, scope, upload.photos[0].imageSha256);
        return { token };
      });
      if ('cached' in prepared) return privateJson(prepared.cached);
      try {
        const unique = uniqueImages(upload.photos);
        const visitor = requestQuota(db, request);
        quota = visitor;
        await visitor.reserve(unique.size);
        if (action === 'evidence') {
          await withDeal(db, access, id, async deal => {
            if (deal.state !== 'INSPECTION') throw new DomainError('IllegalTransition');
            const lease = await uploadLease(deal, scope);
            if (!lease?.active || lease.token !== prepared.token) throw uploadBusy();
            // After admission, a worker or provider failure leaves this submission unresolved.
            await deal.holdInspectionOpen();
          });
        }
        const reads = await readBatch(upload.photos, unique, () => visitor.reserve());
        const result = await withDeal(db, access, id, async deal => {
          await finishUpload(deal, prepared.token);
          const plan = await planUpload(deal, action, upload);
          if ('cached' in plan) return partyView(deal.tx, id, access.role, plan.cached);
          const view = await storeReads(deal, action, reads, plan.attempt);
          if (action === 'evidence' && await deal.settleDue()) {
            return partyView(deal.tx, id, access.role, await deal.view());
          }
          return partyView(deal.tx, id, access.role, view);
        });
        return visitor.respond(privateJson(result));
      } catch (error) {
        if (action === 'evidence') {
          // This worker owns the lease even if its party credential was revoked during OCR.
          await withDeal(db, access.sessionId, id, async deal => {
            await finishUpload(deal, prepared.token);
            await deal.settleDue();
          }).catch(() => undefined);
        } else {
          await releaseUpload(db, prepared.token);
        }
        throw error;
      }
    } catch (error) {
      const response = errorResponse(error);
      return quota ? quota.respond(response) : response;
    }
  };
}
