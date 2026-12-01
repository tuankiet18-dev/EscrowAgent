import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.returnShip, 'buyer', async (deal, _body, actor) => {
  await deal.act({ type:'RETURN_SHIP', actor:actor });
  return { waybill: await deal.createShipment('return') };
});
