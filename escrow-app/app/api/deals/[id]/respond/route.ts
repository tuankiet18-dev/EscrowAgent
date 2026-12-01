import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';
import { invalid } from '../../../../../lib/http';

export const POST = dealPost(Bodies.respond, 'seller', async (deal, body, actor) => {
  if (body.kind === 'discount') {
    if (body.amount === undefined) throw invalid();
    await deal.act({ type:'SELLER_DISCOUNT', actor:actor, amount:body.amount });
    return;
  }
  await deal.act({ type:body.kind === 'refund' ? 'SELLER_REFUND' : 'SELLER_CONTEST', actor:actor });
});
