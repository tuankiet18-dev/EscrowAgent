// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import {InspectionReadings} from '../../app/components/inspection-readings';
import {MockBackend} from '../../lib/client/mock/backend';
import type {DealResponse} from '../../lib/api-types';

afterEach(cleanup);
function inspection(): DealResponse {
  const view = new MockBackend().createDeal({preset:'p2',chat:''});
  return {...view, results:[
    {key:'model',verdict:'pass',shown:'iPhone 15 Pro',source:'code'},
    {key:'pin_toi_thieu_pct',verdict:'fail',shown:'81',source:'code'},
    {key:'imei_4_so_cuoi',verdict:'fail',shown:'8824',source:'code'},
    {key:'mau',verdict:'unknown'},
  ]};
}

it('filters only confirmed mismatches and quantifies the battery gap', () => {
  render(<InspectionReadings v={inspection()}/>);
  expect(screen.getByText('Thấp hơn 9 điểm phần trăm')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:/Chỉ xem điểm lệch/}));
  const table=within(screen.getByRole('table'));
  expect(table.queryByText('iPhone 15 Pro')).toBeNull();
  expect(table.getByText('8824')).toBeTruthy();
  expect(table.getByText('81%')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:/Tất cả tiêu chí/}));
  expect(within(screen.getByRole('table')).getAllByText('iPhone 15 Pro').length).toBeGreaterThan(0);
});

it('distinguishes pending criteria from confirmed differences in the empty filter', () => {
  const view=inspection();
  render(<InspectionReadings v={{...view,results:[{key:'model',verdict:'unknown'}]}}/>);
  fireEvent.click(screen.getByRole('button',{name:/Chỉ xem điểm lệch/}));
  expect(screen.getByText(/chưa có điểm lệch/i)).toBeTruthy();
  expect(screen.getByText(/cần xác nhận/i)).toBeTruthy();
});

it('keeps the real photo retake action usable while the difference filter is active', async () => {
  const {InspectCard} = await import('../../app/components/Steps45');
  const {createMockApi} = await import('../../lib/client/api');
  const view=inspection();
  render(<InspectCard ctx={{v:{...view,state:'INSPECTION',preset:null,results:[{key:'model',verdict:'unknown'}]},role:'buyer',
    api:createMockApi(),busy:false,error:null,fixed:true,setRole:()=>{},fail:()=>{},run:async()=>true}}/>);
  fireEvent.click(screen.getByRole('button',{name:/Chỉ xem điểm lệch/}));
  fireEvent.click(screen.getAllByRole('button',{name:/^Chụp lại \(còn 2 lần\)$/})[0]);
  expect(screen.getByRole('button',{name:'Gửi ảnh chụp lại'})).toHaveProperty('disabled',true);
  expect(document.querySelector('input[type=file]')).toBeTruthy();
});

it('locks the retake button for a criterion whose retakes are used up', async () => {
  const {InspectCard} = await import('../../app/components/Steps45');
  const {createMockApi} = await import('../../lib/client/api');
  const view=inspection();
  render(<InspectCard ctx={{v:{...view,state:'INSPECTION',preset:null,results:[{key:'model',verdict:'unknown'}],retakesLeft:{model:0}},role:'buyer',
    api:createMockApi(),busy:false,error:null,fixed:true,setRole:()=>{},fail:()=>{},run:async()=>true}}/>);
  const locked=screen.getAllByRole('button',{name:'Hết lượt chụp lại'});
  expect(locked[0]).toHaveProperty('disabled',true);
});

it('shows a failed "use saved photos" attempt right under the buttons, not at the bottom of the card', async () => {
  const {InspectCard} = await import('../../app/components/Steps45');
  const {createMockApi} = await import('../../lib/client/api');
  const view=inspection();
  const run=vi.fn(async()=>false);
  render(<InspectCard ctx={{v:{...view,state:'INSPECTION',preset:'p2',results:[],gate:{delivered:true,noDispute:true,noOpenIssue:true,noIdMismatch:true}},role:'buyer',
    api:createMockApi(),busy:false,error:'Hành động chưa phù hợp với trạng thái giao dịch.',fixed:true,setRole:()=>{},fail:()=>{},run}}/>);
  const saved=screen.getByRole('button',{name:'Dùng ảnh đã lưu'});
  fireEvent.click(saved);
  expect(run).toHaveBeenCalledTimes(1);
  const alert=screen.getByRole('alert');
  expect(alert.textContent).toContain('chưa phù hợp');
  expect(saved.parentElement?.nextElementSibling).toBe(alert);
});

it('opens the reason box under the item being failed and explains why the other buttons are locked', async () => {
  const {InspectCard} = await import('../../app/components/Steps45');
  const {createMockApi} = await import('../../lib/client/api');
  const view=inspection();
  render(<InspectCard ctx={{v:{...view,state:'INSPECTION',preset:null,results:[{key:'model',verdict:'unknown'}]},role:'buyer',
    api:createMockApi(),busy:false,error:null,fixed:true,setRole:()=>{},fail:()=>{},run:async()=>true}}/>);
  fireEvent.click(screen.getAllByRole('button',{name:'Không đạt'})[0]);
  const box=screen.getByLabelText(/Lý do "Không đạt"/);
  const row=box.closest('li');
  expect(row?.textContent).toContain('Tên máy');
  const others=screen.getAllByRole('button',{name:'Không đạt'}).filter(b=>!row?.contains(b));
  expect(others.length).toBeGreaterThan(0);
  for(const b of others){
    expect(b).toHaveProperty('disabled',true);
    expect(b.getAttribute('title')).toContain('Lưu hoặc hủy');
  }
});

it('names what to photograph for goods without battery or device code', async () => {
  const {InspectCard} = await import('../../app/components/Steps45');
  const {createMockApi} = await import('../../lib/client/api');
  const view=inspection();
  const terms=view.terms.filter(t=>t.key==='model'||t.key==='mau');
  render(<InspectCard ctx={{v:{...view,terms,state:'INSPECTION',preset:null,results:[]},role:'buyer',
    api:createMockApi(),busy:false,error:null,fixed:true,setRole:()=>{},fail:()=>{},run:async()=>true}}/>);
  expect(screen.getByText('Ảnh món hàng, thấy rõ các mục cần kiểm')).toBeTruthy();
  expect(screen.queryByText(/Cài đặt → Pin/)).toBeNull();
});

it.each(['>=90%', '90,5%'])('uses the same effective threshold as the comparison for %s', value=>{
  const view=inspection();
  view.terms=view.terms.map(t => t.key==='pin_toi_thieu_pct' ? {...t,value} : t);
  render(<InspectionReadings v={view}/>);
  expect(screen.getByText(value)).toBeTruthy();
  expect(screen.getByText('Thấp hơn 9 điểm phần trăm so với ngưỡng đối chiếu 90%')).toBeTruthy();
});
