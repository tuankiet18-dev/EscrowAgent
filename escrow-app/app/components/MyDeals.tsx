'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, LockKeyhole, Package, RefreshCw, Wallet } from 'lucide-react';
import type { DealResponse, DealStateName } from '../../lib/api-types';
import { ApiException } from '../../lib/client/api';
import { myDealIds } from '../../lib/client/identity';
import { isFinal, money, needsRole, turnLine } from '../../lib/client/labels';
import { loadPortfolio } from '../../lib/client/portfolio';
import { useAccount } from '../../lib/client/useAccount';
import { ProductFooter, ProductNav } from './product-nav';

const stateNames: Record<DealStateName,string> = {
  DRAFT:'Chờ xác nhận', AWAITING_FUNDS:'Chờ ký quỹ', LOCKED:'Đã giữ hộ', SHIPPED:'Chờ lấy hàng',
  IN_TRANSIT:'Đang giao hàng', INSPECTION:'Đang kiểm hàng', DISPUTED:'Tranh chấp', DISCOUNT_OFFERED:'Đề nghị giảm giá',
  RETURNING:'Chờ trả hàng', RETURN_SHIPPED:'Chờ lấy hàng trả', RETURN_IN_TRANSIT:'Đang giao trả',
  RETURN_DELIVERED:'Chờ kiểm hàng trả', ARBITER:'Đang xem xét', RELEASED:'Đã thanh toán',
  REFUNDED:'Đã hoàn tiền', PARTIAL_RELEASE:'Đã chia tiền', CANCELLED:'Đã hủy',
};
type Portfolio = Awaited<ReturnType<typeof loadPortfolio>>;
type Load = {owner:string; data?: Portfolio; error?: 'login'|'retry'};
const filters = ['Tất cả','Cần chú ý','Đã kết thúc'] as const;
function needsAttention(v: DealResponse) {
  return !isFinal(v) && (v.refusedEscrow || v.state==='DISPUTED' || v.state==='ARBITER' || needsRole(v)===v.viewerRole);
}

export default function MyDeals({wallet=false}: {wallet?: boolean}) {
  const {api, account, ready, failed, refresh} = useAccount();
  const owner = account?.id ?? '';
  const [result,setResult] = useState<Load | null>(null);
  const [version,setVersion] = useState(0);
  const [filter,setFilter] = useState<typeof filters[number]>('Tất cả');
  useEffect(()=>{
    if (!ready || failed) return;
    let alive = true;
    let pending = false;
    const update = async () => {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const data = await loadPortfolio(api, !!owner, myDealIds());
        if (alive) setResult({owner,data});
      } catch (error) {
        if (alive) setResult({owner,error:error instanceof ApiException && error.status===401 ? 'login':'retry'});
      }
      finally { pending = false; }
    };
    void update();
    const timer=window.setInterval(update, 20000);
    document.addEventListener('visibilitychange',update);
    window.addEventListener('storage',update);
    return ()=>{ alive=false; clearInterval(timer); document.removeEventListener('visibilitychange',update); window.removeEventListener('storage',update); };
  },[api,owner,ready,failed,version]);

  const load = ready && result?.owner===owner ? result : null;
  const error = failed || load?.error;
  const data = error ? undefined : load?.data;
  const shown = data?.deals.filter(v => wallet || filter===filters[0] || (filter===filters[2] ? isFinal(v) : needsAttention(v))) ?? [];
  const cover = <section className="dm-cover"><div className="dm-caption"><Wallet size={20}/>{wallet?'Tổng tiền đang giữ hộ':'Ví giữ hộ'}</div>
    <strong className="dm-amount">{data ? money(data.held) : '—'}</strong>
    <p>{data ? 'Đang giữ hộ cho '+data.deals.filter(v=>v.balances.escrow>0).length+' giao dịch.' : 'Tổng tiền theo sổ giao dịch.'}</p>
    {!wallet && <Link href="/vi" className="dm-button dm-glass">Xem chi tiết ví <ArrowRight/></Link>}</section>;
  return <div className="dm-product"><ProductNav current={wallet?'/vi':'/giao-dich'}/><main id="product-content" tabIndex={-1} className="dm-wrap dm-interior">
    <header className="dm-heading"><div><h1>{wallet?'Ví giữ hộ':'Giao dịch của tôi'}<b>.</b></h1><p>{wallet?'Theo dõi số tiền đang giữ và kết quả thanh toán theo từng giao dịch.':'Mở một giao dịch để xem cam kết, số tiền giữ hộ và việc cần xử lý.'}</p></div>
      {!wallet && <Link className="dm-button dm-dark" href="/#bat-dau">Tạo giao dịch <ArrowRight/></Link>}</header>
    <div className={wallet?'dm-wallet-grid':'dm-directory'}>{wallet && cover}<section aria-label={wallet?'Chi tiết từng khoản':'Danh sách giao dịch'}>
      {wallet ? <h2 className="dm-list-title">Chi tiết từng khoản</h2> : <div className="dm-filters" role="group" aria-label="Lọc giao dịch">{filters.map(f=><button key={f} type="button" aria-pressed={f===filter} onClick={()=>setFilter(f)}>{f}</button>)}</div>}
      {error === 'login' ? <div className="dm-empty" role="alert"><p>Đăng nhập để xem giao dịch và số tiền đang giữ hộ.</p><Link className="dm-button dm-outline" href={'/dang-nhap?next='+(wallet?'/vi':'/giao-dich')}>Đăng nhập</Link></div>
      : error ? <div className="dm-empty" role="alert"><p>Chưa tải đủ dữ liệu giao dịch. Vui lòng tải lại để xem số tiền chính xác.</p><button className="dm-button dm-outline" onClick={()=>{if(failed)void refresh();else setVersion(v=>v+1)}}><RefreshCw size={16}/>Tải lại</button></div>
      : !data ? <p role="status" className="dm-empty">Đang tải giao dịch…</p> : !shown.length ?
        <div className="dm-empty"><h2>{data.deals.length?'Chưa có giao dịch trong mục này':'Bạn chưa có giao dịch nào'}</h2>
          {!data.deals.length && <p>Dán đoạn chat để <Link href="/#bat-dau">tạo giao dịch</Link> hoặc mở link mời của bên kia.</p>}</div>
      : <ul className="dm-rows">{shown.map(v=><li key={v.dealId}><Link className="dm-row" href={'/d/'+encodeURIComponent(v.dealId)}>
        <span className="dm-symbol">{wallet?<LockKeyhole/>:<Package/>}</span><span className="dm-row-name"><strong>{v.product}</strong><small>{v.viewerRole ? turnLine(v,v.viewerRole) : stateNames[v.state]}</small></span>
        <span className="dm-row-money"><strong>{wallet ? money(v.balances.escrow) : v.price===null?'Chờ chốt giá':money(v.price)}</strong><small className="dm-state" data-tone={isFinal(v)?'closed':needsAttention(v)?'attention':'active'}>{stateNames[v.state]}</small></span><ArrowRight className="dm-row-arrow" size={17}/></Link></li>)}</ul>}
      {!account && ready && api.accounts && error!=='login' && <p className="dm-login-hint"><Link href={'/dang-nhap?next='+(wallet?'/vi':'/giao-dich')}>Đăng nhập</Link> để xem các giao dịch trên thiết bị khác.</p>}
    </section>{!wallet && cover}</div>
  </main><ProductFooter/></div>;
}
