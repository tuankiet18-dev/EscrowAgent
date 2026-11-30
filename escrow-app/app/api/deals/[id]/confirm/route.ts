import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.confirm, (deal, body) =>
  deal.act({ type: 'CONFIRM', actor: body.role, party: body.role, termsVersion: body.termsVersion }));
