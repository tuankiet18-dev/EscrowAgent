import { ApiException, type Api } from './api';
import type { DealResponse } from '../api-types';

export async function loadPortfolio(api: Pick<Api, 'myDeals' | 'getDeal'>, signedIn: boolean, localIds: string[]) {
  const accountDeals = signedIn ? await api.myDeals() : [];
  const accountIds = new Set(accountDeals.map(deal => deal.dealId));
  const ids = [...new Set([...accountIds, ...localIds])];
  const deals: DealResponse[] = [];
  // Each read settles due events. Bound simultaneous requests to the same service.
  for (let i = 0; i < ids.length; i += 4) {
    const batch = await Promise.all(ids.slice(i, i + 4).map(async id => {
      try { return await api.getDeal(id); }
      catch (error) {
        if (error instanceof ApiException && [403, 404].includes(error.status) && !accountIds.has(id)) return null;
        throw error;
      }
    }));
    for (const deal of batch) if (deal) deals.push(deal);
  }
  return {deals, held: deals.reduce((sum, deal) => sum + deal.balances.escrow, 0)};
}
