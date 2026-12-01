import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.notReceived, 'buyer', (deal, _body, actor) =>
  deal.act({ type:'NOT_RECEIVED', actor:actor }));
