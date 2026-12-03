'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, ChevronDown, FileText, LockKeyhole, Package, ScanLine } from 'lucide-react';
import { APP_NAME, APP_TAGLINE } from '../../../lib/config';
import { useAccount } from '../../../lib/client/useAccount';
import { HeroForm } from './HeroForm';
import { ProductFooter, ProductNav } from '../product-nav';
import { ProductMotion } from '../product-motion';

const features = [
  {name:'Chốt cam kết', icon:FileText, title:'Cam kết mua bán', heading:'iPhone 15 Pro', rows:[['Dung lượng','256 GB'],['Pin tối thiểu','90%']]},
  {name:'Giữ tiền', icon:LockKeyhole, title:'Giữ hộ theo cam kết', heading:'Khoản giữ hộ', rows:[['Khi đặt tiền','Hai bên đã xác nhận'],['Khi thanh toán','Đủ điều kiện giải ngân']]},
  {name:'Kiểm hàng', icon:ScanLine, title:'Đối chiếu khi mở hộp', heading:'Kiểm tra máy', rows:[['Pin','So với mức tối thiểu'],['IMEI','So với mã đã chốt']]},
];
const questions = [
  ['Khi nào người bán nhận được tiền?', 'Khi việc kiểm hàng hoàn tất và các điều kiện thanh toán được đáp ứng, khoản giữ hộ được chuyển cho người bán.'],
  ['Nếu hàng khác với cam kết thì sao?', 'Người mua bấm "Báo hàng không đúng" ngay sau khi kiểm hàng. Khi hai bên đồng ý trả hàng, tiền vẫn được giữ trong quá trình gửi trả và đối chiếu.'],
  ['AI hỗ trợ phần nào?', 'AI trích điều kiện từ chat, đọc thông tin trên ảnh và tóm tắt tranh chấp. Việc đối chiếu bằng chứng và xử lý khoản giữ hộ tuân theo quy tắc của giao dịch.'],
];
export default function Landing() {
  const [feature,setFeature] = useState(0);
  const [composing, setComposing] = useState(false);
  const composer = useRef<HTMLDivElement>(null);
  const {account, ready} = useAccount();
  useEffect(() => {
    const openFromLink = () => {
      if (window.location.hash === '#bat-dau') setComposing(true);
    };
    openFromLink();
    window.addEventListener('hashchange', openFromLink);
    return () => window.removeEventListener('hashchange', openFromLink);
  }, []);
  useEffect(() => {
    if (composing) composer.current?.querySelector<HTMLElement>('textarea, [data-draft-heading]')?.focus();
  }, [composing, ready]);
  const active = features[feature];
  const [first,second] = APP_TAGLINE.split(', ');
  return <div className="dm-product"><ProductNav current="/"/><ProductMotion><main id="product-content" tabIndex={-1}>
    <section className="dm-hero"><div className="dm-lens"><img src="/images/dealmate-unboxing.webp" width={1680} height={840} fetchPriority="high" alt="Đôi tay đang lấy chiếc điện thoại màu titan ra khỏi hộp giao hàng."/></div>
      <div className="dm-wrap dm-hero-inner"><div className="dm-copy"><h1>{first}, <em>{second}</em></h1>
        <p>Từ lời hẹn trong đoạn chat đến món hàng trên tay. Chốt cam kết, giữ tiền và kiểm hàng cùng {APP_NAME}.</p>
        <div id="bat-dau" className="dm-links"><button type="button" className="dm-button dm-bright" aria-expanded={composing}
          aria-controls="dm-composer" onClick={()=>setComposing(!composing)}>{composing ? 'Thu gọn' : 'Tạo giao dịch'} <ArrowRight/></button>
          <a href="#quy-trinh">Cách hoạt động <ChevronDown size={16}/></a>
          <Link href="/giao-dich">Mở giao dịch của tôi <ArrowUpRight size={16}/></Link></div>
        <div id="dm-composer" ref={composer} hidden={!composing} className="dm-composer">
          {ready ? <HeroForm key={account?.id ?? 'guest'}/> : <p role="status">Đang mở biểu mẫu…</p>}
        </div></div>
        <a className="dm-tag" href="#method-card" onClick={()=>setFeature(2)}><i className="dm-tag-icon"><Package/></i><span><small>Kiểm hàng theo cam kết</small><strong>iPhone 15 Pro · 256 GB</strong></span><ArrowUpRight size={17}/></a>
      </div>
    </section>
    <section id="quy-trinh" className="dm-wrap dm-method"><div data-appear><h2>Từ tin nhắn <br/>đến <em>nhận hàng.</em></h2><p>Ba việc cần biết trước khi xuống tiền.</p>
      <div className="dm-features" role="group" aria-label="Cách hoạt động">{features.map(({name,icon:Icon},i)=><button key={name} type="button" aria-pressed={feature===i} aria-controls="method-card" onClick={()=>setFeature(i)}><Icon/>{name}<ArrowRight/></button>)}</div></div>
      <div className="dm-photo" data-appear><img src="/images/dealmate-parcel.webp" alt="" width={1080} height={810} loading="lazy"/><div id="method-card" aria-live="polite"><div className="dm-ticket" key={feature}><small><active.icon size={16}/>{active.title}</small><strong>{active.heading}</strong><dl>{active.rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div></div></div>
    </section>

    <section className="dm-questions" id="hoi-dap"><div className="dm-wrap dm-two dm-faq"><h2 data-appear>Bạn muốn biết gì?</h2><div data-appear>{questions.map(([q,a])=><details key={q}><summary>{q}<ChevronDown size={18}/></summary><p>{a}</p></details>)}</div></div></section>
  </main></ProductMotion><ProductFooter/></div>;
}
