import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.fund, (deal, body) =>
  deal.act({ type: 'FUND', actor: body.role }));
