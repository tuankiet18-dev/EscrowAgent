import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.fund, 'buyer', (deal, _body, actor) =>
  deal.act({ type: 'FUND', actor: actor }));
