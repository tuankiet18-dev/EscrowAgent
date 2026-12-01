import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.decline, 'seller', (deal, _body, actor) =>
  deal.act({ type: 'DECLINE', actor: actor }));
