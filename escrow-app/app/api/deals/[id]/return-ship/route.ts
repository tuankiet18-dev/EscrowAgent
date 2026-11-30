import { Bodies } from '../../../../../lib/api-types';
import { dealPost } from '../../../../../lib/deal-routes';

export const POST = dealPost(Bodies.returnShip, async (deal, body) => {
  await deal.act({ type:'RETURN_SHIP', actor:body.role });
  return { waybill: await deal.createShipment('return') };
});
