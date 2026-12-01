import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.discountAnswer, 'buyer', (deal, body, actor) =>
  deal.act({ type:'BUYER_DISCOUNT', actor:actor, accept:body.accept }));
