import { Bodies } from '../../../../../lib/api-types';
import { PRICE_MAX, PRICE_MIN } from '../../../../../lib/config';
import { dealPost } from '../../../../../lib/deal-routes';
import { tierOf } from '../../../../../lib/domain/terms';
import { DomainError } from '../../../../../lib/domain/types';
import { invalid } from '../../../../../lib/http';

export const POST = dealPost(Bodies.terms, 'either', async (deal, body, actor) => {
  const { price, termsVersion } = body;
  if (price !== null && (!Number.isSafeInteger(price) || price < PRICE_MIN || price > PRICE_MAX)) throw new DomainError('InvalidAmount');
  const deadline = body.deadline === null ? null : Date.parse(body.deadline);
  if (deadline !== null && !Number.isFinite(deadline)) throw invalid();
  if (new Set(body.terms.map(term => term.key)).size !== body.terms.length) throw invalid();
  const terms = body.terms.map(term => ({ ...term, tier: tierOf(term.key) }));
  await deal.act({ type: 'EDIT_TERMS', actor: actor }, { edit: { termsVersion, terms, price, deadline } });
});
