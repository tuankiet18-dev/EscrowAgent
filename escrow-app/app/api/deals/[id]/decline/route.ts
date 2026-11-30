import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.decline, (deal, body) =>
  deal.act({ type: 'DECLINE', actor: body.role }));
