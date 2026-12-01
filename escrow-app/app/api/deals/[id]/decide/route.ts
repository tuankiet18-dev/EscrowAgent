import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.decide, 'arbiter', (deal, body, actor) =>
  deal.act({ type:'ARBITER_DECIDE', actor:actor, outcome:body.outcome, reason:body.reason.trim() }));
