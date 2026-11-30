import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.decide, (deal, body) =>
  deal.act({ type:'ARBITER_DECIDE', actor:body.role, outcome:body.outcome, reason:body.reason.trim() }));
