import { describe, expect, it, vi } from 'vitest';
import { ApiException, type Api } from '../../lib/client/api';
import { loadPortfolio, PORTFOLIO_DETAIL_LIMIT } from '../../lib/client/portfolio';

describe('authorized portfolio', () => {
  it('reads each account or device deal once and totals the held ledger balances', async () => {
    const getDeal = vi.fn(async (id: string) => {
      if (id === 'expired') throw new ApiException(404, 'Missing', 'Missing');
      return {dealId:id, price:1000, balances:{escrow:id === 'held' ? 700 : 0}};
    });
    const api = {myDeals:async () => [{dealId:'released', held:0}, {dealId:'held', held:700}], getDeal} as unknown as Api;
    const result = await loadPortfolio(api, true, ['expired','held']);
    expect(result.deals.map(d => d.dealId)).toEqual(['released','held']);
    expect(result.held).toBe(700);
    expect(getDeal).toHaveBeenCalledTimes(3);
  });

  it('loads only the newest deals in full but still totals every held amount from the list', async () => {
    const deals = Array.from({length:25}, (_, i) => ({dealId:'d'+i, held:i === 22 ? 500 : 100}));
    const getDeal = vi.fn(async (id: string) => ({dealId:id, price:1000, balances:{escrow:100}}));
    const api = {myDeals:async () => deals, getDeal} as unknown as Api;
    const result = await loadPortfolio(api, true, []);
    expect(getDeal).toHaveBeenCalledTimes(PORTFOLIO_DETAIL_LIMIT);
    expect(result.deals).toHaveLength(PORTFOLIO_DETAIL_LIMIT);
    expect(result.total).toBe(25);
    expect(result.held).toBe(24 * 100 + 500);
  });

  it('never presents a partial ledger as the total after a server failure', async () => {
    const api = {getDeal:async () => { throw new ApiException(503, 'Unavailable', 'Unavailable'); }} as unknown as Api;
    await expect(loadPortfolio(api, false, ['pending'])).rejects.toThrow('Unavailable');
  });

  it('reports a sign-in requirement for saved links before displaying a balance', async () => {
    const api = {getDeal:async () => { throw new ApiException(401, 'NotSignedIn', 'Sign in'); }} as unknown as Api;
    await expect(loadPortfolio(api, false, ['saved'])).rejects.toMatchObject({status:401});
  });
});
