import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';
import { DomainError } from '../../../../../lib/domain/types';
import { invalid } from '../../../../../lib/http';
import { recordEvidence } from '../../../../../lib/preset-actions/evidence';
import { returnIdentity } from '../../../../../lib/preset-actions/return-identity';

export const POST = dealPost(Bodies.returnReceive, async (deal, body) => {
  if (deal.state !== 'RETURN_DELIVERED') throw new DomainError('IllegalTransition');

  if (body.usePreset) {
    if (body.match !== undefined || body.damaged !== undefined || body.note !== undefined) throw invalid();
    const photo = deal.presetEvidence?.find(asset => asset.stage === 3 && asset.kind === 'return');
    if (!photo) throw new DomainError('IllegalTransition');
    await recordEvidence(deal, 3, [photo]);
    return;
  }

  if (body.damaged === undefined) throw invalid();
  const identity = await returnIdentity(deal.tx, deal.dealId, deal.shippedIds);
  if (identity === undefined) throw new DomainError('IllegalTransition');
  const match = identity === 'unknown' ? body.match : identity === 'match';
  if (match === undefined) throw invalid();
  await deal.act({type:'RETURN_RECEIVED', actor:body.role, match, damaged:body.damaged, note:body.note?.trim()});
});
