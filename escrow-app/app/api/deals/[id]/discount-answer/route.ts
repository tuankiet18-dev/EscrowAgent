import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.discountAnswer, (deal, body) =>
  deal.act({ type:'BUYER_DISCOUNT', actor:body.role, accept:body.accept }));
