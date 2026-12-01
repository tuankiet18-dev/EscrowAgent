import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.cancel, 'buyer', (deal, _body, actor) =>
  deal.act({ type: deal.state === 'LOCKED' || deal.state === 'SHIPPED' ? 'CANCEL_LATE' : 'CANCEL', actor: actor }));
