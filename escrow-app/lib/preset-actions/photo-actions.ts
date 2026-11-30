import { idsOf } from '../domain/terms';
import { DomainError } from '../domain/types';
import type { LockedPresetDeal, PresetAsset } from './contract';
import { hasCode, inspection, recordEvidence, sameEvidenceBatch, savedEvidence, saveCodeResults, type EvidencePhoto } from './evidence';

export async function shipPhotos(deal: LockedPresetDeal, assets: readonly EvidencePhoto[], priorWaybill?: string) {
  const label = assets.find(a => a.kind === 'package');
  if (!label) throw new DomainError('IllegalTransition');
  const identity = assets.find(a => a.kind === 'id')?.cachedRead;
  const codeFound = hasCode(label.cachedRead, deal.secretCode);
  const shippedIds = identity ? idsOf(identity) : null;
  let waybill = priorWaybill;
  if (!waybill) {
    await recordEvidence(deal, 1, assets);
    waybill = await deal.createShipment('out');
    await deal.act({ type: 'SHIP_EVIDENCE', actor: 'seller' }, { shippedIds });
  }
  const view = await deal.view();
  return { ...view, codeFound, shippedIds, waybill };
}

export async function inspectionResponse(deal: LockedPresetDeal) {
  const current = await inspection(deal);
  await saveCodeResults(deal, current.results);
  await deal.saveInspection(current.flags);
  return inspectionView(deal, current);
}

export async function inspectionView(deal: LockedPresetDeal,
    current?: Awaited<ReturnType<typeof inspection>>) {
  const { results, gate, needsBuyer } = current ?? await inspection(deal);
  const view = await deal.view();
  return { ...view, results, needsBuyer, gate };
}

export async function inspectPhotos(deal: LockedPresetDeal, assets: readonly EvidencePhoto[]) {
  await recordEvidence(deal, 2, assets);
  return inspectionResponse(deal);
}

export async function ensurePresetBatch(deal: LockedPresetDeal, stage: PresetAsset['stage'], assets: readonly PresetAsset[]) {
  const saved = await savedEvidence(deal, stage);
  if (saved.length && !sameEvidenceBatch(assets, saved)) throw new DomainError('IllegalTransition');
}
