import { ApiException, type Api } from './api';
import type { DealResponse } from '../api-types';

/** Chỉ mở đầy đủ số giao dịch mới nhất này; phần còn lại đã có tóm tắt (tiền giữ hộ) từ danh sách. */
export const PORTFOLIO_DETAIL_LIMIT = 20;

export async function loadPortfolio(api: Pick<Api, 'myDeals' | 'getDeal'>, signedIn: boolean, localIds: string[]) {
  const accountDeals = signedIn ? await api.myDeals() : [];
  const accountIds = new Set(accountDeals.map(deal => deal.dealId));
  // Danh sách tài khoản đã xếp mới nhất trước: chỉ mở đầy đủ những giao dịch gần đây, giao dịch ở thiết bị này luôn mở.
  const detailed = new Set(accountDeals.slice(0, PORTFOLIO_DETAIL_LIMIT).map(deal => deal.dealId));
  const ids = [...new Set([...detailed, ...localIds.filter(id => !accountIds.has(id) || detailed.has(id))])];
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
  // Tổng giữ hộ lấy từ danh sách cho cả giao dịch chưa mở đầy đủ, cộng giao dịch chỉ có ở thiết bị này.
  const listed = accountDeals.reduce((sum, deal) => sum + (deal.held ?? 0), 0);
  const deviceOnly = deals.filter(deal => !accountIds.has(deal.dealId)).reduce((sum, deal) => sum + deal.balances.escrow, 0);
  const noSummary = accountDeals.some(deal => deal.held === undefined);
  const held = noSummary ? deals.reduce((sum, deal) => sum + deal.balances.escrow, 0) : listed + deviceOnly;
  return {deals, held, total: accountIds.size + deals.filter(deal => !accountIds.has(deal.dealId)).length};
}
