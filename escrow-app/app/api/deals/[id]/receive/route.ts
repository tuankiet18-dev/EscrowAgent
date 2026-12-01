import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.receive, 'buyer', (deal, _body, actor) =>
  deal.act({ type: 'RECEIVE', actor: actor }));
