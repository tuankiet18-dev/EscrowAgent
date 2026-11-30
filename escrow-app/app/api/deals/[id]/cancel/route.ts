import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.cancel, (deal, body) =>
  deal.act({ type: deal.state === 'LOCKED' || deal.state === 'SHIPPED' ? 'CANCEL_LATE' : 'CANCEL', actor: body.role }));
