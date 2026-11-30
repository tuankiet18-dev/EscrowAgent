import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.notReceived, (deal, body) =>
  deal.act({ type:'NOT_RECEIVED', actor:body.role }));
