// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import MyDeals from '../../app/components/MyDeals';
import {AccountProvider} from '../../lib/client/useAccount';
import {getApi, type Api} from '../../lib/client/api';

vi.mock('next/navigation', () => ({usePathname:()=>'/vi', useRouter:()=>({})}));

beforeEach(()=>{
  localStorage.clear();
  sessionStorage.clear();
  HTMLDialogElement.prototype.showModal=function(){this.open=true};
  HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new Event('close'))};
});
afterEach(cleanup);

it.each([true,false])('opens the correct receipt and restores the originating control (wallet %s)', async wallet=>{
  const api=getApi();
  const created=await api.createDealAs({chat:'',preset:'p3'},'seller');
  await api.decline(created!.view.dealId,{role:'seller'});
  render(<MyDeals wallet={wallet}/>,{wrapper:AccountProvider});
  if(!wallet) fireEvent.click(screen.getByRole('button',{name:'Đã kết thúc'}));
  const row=await screen.findByRole('button',{name:/Xem nhanh.*iPhone 13/});
  expect(row.getAttribute('aria-describedby')?.split(' ').map(id=>document.getElementById(id)?.textContent).join(' ')).toContain('Đã hủy');
  fireEvent.click(row);
  const receipt=within(await screen.findByRole('dialog'));
  expect(await receipt.findByText('Đã hủy')).toBeTruthy();
  expect(receipt.getByText('0đ')).toBeTruthy();
  expect(receipt.getByRole('link',{name:'Mở giao dịch'}).getAttribute('href')).toBe('/d/'+created!.view.dealId);
  fireEvent.click(receipt.getByRole('button',{name:'Đóng phiếu'}));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(row);
  if(!wallet) expect(screen.getByRole('button',{name:'Đã kết thúc'}).getAttribute('aria-pressed')).toBe('true');
});

it('re-reads the selected deal on open and uses its current state and balance', async () => {
  const api:Api=getApi();
  const created=await api.createDealAs({chat:'',preset:'p3'},'seller');
  render(<MyDeals wallet/>,{wrapper:AccountProvider});
  const row=await screen.findByRole('button',{name:/Xem nhanh.*iPhone 13/});
  await api.decline(created!.view.dealId,{role:'seller'});
  fireEvent.click(row);
  expect(await within(await screen.findByRole('dialog')).findByText('Đã hủy')).toBeTruthy();
});

it('includes a draft awaiting the seller in their attention filter and receipt', async () => {
  await getApi().createDealAs({chat:'',preset:'p1'},'seller');
  render(<MyDeals/>,{wrapper:AccountProvider});
  fireEvent.click(screen.getByRole('button',{name:'Cần chú ý'}));
  fireEvent.click(await screen.findByRole('button',{name:/Xem nhanh/}));
  const receipt=within(await screen.findByRole('dialog'));
  expect(await receipt.findByText(/Đến lượt bạn.*đồng ý/i)).toBeTruthy();
});

it('returns focus to the heading if the refreshed filter removes the originating row', async () => {
  const api=getApi();
  const created=await api.createDealAs({chat:'',preset:'p3'},'seller');
  render(<MyDeals/>,{wrapper:AccountProvider});
  fireEvent.click(screen.getByRole('button',{name:'Cần chú ý'}));
  const row=await screen.findByRole('button',{name:/Xem nhanh/});
  fireEvent.click(row);
  const receipt=within(await screen.findByRole('dialog'));
  await receipt.findByText('Đang giữ hộ');
  await api.decline(created!.view.dealId,{role:'seller'});
  fireEvent.click(receipt.getByRole('button',{name:'Đóng phiếu'}));
  await waitFor(()=>expect(row.isConnected).toBe(false));
  expect(document.activeElement).toBe(screen.getByRole('heading',{level:1}));
});
