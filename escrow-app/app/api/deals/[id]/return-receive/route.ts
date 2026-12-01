import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';
import { DomainError } from '../../../../../lib/domain/types';
import { invalid } from '../../../../../lib/http';
import { recordEvidence } from '../../../../../lib/preset-actions/evidence';
import { photoPost } from '../../../../../lib/preset-actions/live-uploads';
import { ensurePresetBatch } from '../../../../../lib/preset-actions/photo-actions';
import { returnIdentity } from '../../../../../lib/preset-actions/return-identity';
import { hasLiveUpload, uploadBusy } from '../../../../../lib/preset-actions/upload-lease';

export const maxDuration = 60;
export const POST = photoPost('return', dealPost(Bodies.returnReceive, 'seller', async (deal, body, actor) => {
  if (deal.state !== 'RETURN_DELIVERED') throw new DomainError('IllegalTransition');

  if (body.usePreset) {
    if (body.match !== undefined || body.damaged !== undefined || body.note !== undefined) throw invalid();
    if (await hasLiveUpload(deal, 'return')) throw uploadBusy();
    const photo = deal.presetEvidence?.find(asset => asset.stage === 3 && asset.kind === 'return');
    if (!photo) throw new DomainError('IllegalTransition');
    await ensurePresetBatch(deal, 3, [photo]);
    await recordEvidence(deal, 3, [photo]);
    return;
  }

  if (body.damaged === undefined) throw invalid();
  const identity = await returnIdentity(deal.tx, deal.dealId, deal.shippedIds);
  if (identity === undefined) throw new DomainError('IllegalTransition');
  const match = identity === 'unknown' ? body.match : identity === 'match';
  if (match === undefined) throw invalid();
  await deal.act({type:'RETURN_RECEIVED', actor:actor, match, damaged:body.damaged, note:body.note?.trim()});
}));
