import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.receive, (deal, body) =>
  deal.act({ type: 'RECEIVE', actor: body.role }));
