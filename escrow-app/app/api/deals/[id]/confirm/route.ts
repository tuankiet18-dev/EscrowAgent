import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.confirm, 'either', (deal, body, actor) =>
  deal.act({ type: 'CONFIRM', actor: actor, party: actor, termsVersion: body.termsVersion }));
