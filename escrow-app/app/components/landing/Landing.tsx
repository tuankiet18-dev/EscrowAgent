'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, BadgeCheck, ChevronDown, FileText, Handshake, LockKeyhole, MessageSquareText, ScanLine } from 'lucide-react';
import { APP_NAME, APP_TAGLINE } from '../../../lib/config';
import { useAccount } from '../../../lib/client/useAccount';
import { AiPreview } from './AiPreview';
import { HeroForm } from './HeroForm';
import { ProductFooter, ProductNav } from '../product-nav';
import { ProductMotion } from '../product-motion';

const features = [
  {name:'Chốt cam kết', icon:FileText, title:'Cam kết mua bán', heading:'iPhone 15 Pro', rows:[['Dung lượng','256 GB'],['Pin tối thiểu','90%']]},
  {name:'Giữ tiền', icon:LockKeyhole, title:'Giữ hộ theo cam kết', heading:'Khoản giữ hộ', rows:[['Khi đặt tiền','Hai bên đã xác nhận'],['Khi thanh toán','Đủ điều kiện giải ngân']]},
  {name:'Kiểm hàng', icon:ScanLine, title:'Ví dụ đối chiếu ảnh', heading:'Kiểm tra pin', rows:[['Cam kết tối thiểu','90%'],['AI đọc từ ảnh','92%'],['Hệ thống đối chiếu','Đạt']]},
];
const steps = [
  {icon:MessageSquareText, title:'Lập cam kết', text:'AI trích giá, điều khoản và câu chat làm căn cứ.'},
  {icon:Handshake, title:'Hai bên đồng ý', text:'Ai sửa thỏa thuận thì bên kia phải đồng ý lại.'},
  {icon:LockKeyhole, title:'Đặt tiền giữ hộ', text:'Khoản thanh toán được giữ hộ theo cam kết hai bên đã chốt.'},
  {icon:ScanLine, title:'Nhận và kiểm hàng', text:'AI đọc ảnh. Hệ thống đối chiếu giá trị đọc được với cam kết.'},
  {icon:BadgeCheck, title:'Hoàn tất', text:'Đúng hàng thì tiền chuyển cho người bán. Không đúng thì tiền vẫn được giữ.'},
];
const questions = [
  ['Khi nào người bán nhận được tiền?', 'Khi việc kiểm hàng hoàn tất và các điều kiện thanh toán được đáp ứng, khoản giữ hộ được chuyển cho người bán.'],
  ['Nếu hàng khác với cam kết thì sao?', 'Người mua bấm "Báo hàng không đúng" ngay sau khi kiểm hàng. Khi hai bên đồng ý trả hàng, tiền vẫn được giữ trong quá trình gửi trả và đối chiếu.'],
  ['AI hỗ trợ phần nào?', 'AI trích điều kiện từ chat, đọc thông tin trên ảnh và tóm tắt tranh chấp. Việc đối chiếu bằng chứng và xử lý khoản giữ hộ tuân theo quy tắc của giao dịch.'],
];
export default function Landing() {
  const [feature,setFeature] = useState(0);
  const [composing, setComposing] = useState(false);
  const composer = useRef<HTMLElement>(null);
  const createButton = useRef<HTMLButtonElement>(null);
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
        <p>AI biến đoạn chat mua bán thành cam kết có căn cứ và cảnh báo rủi ro trước khi bạn đặt tiền. Hai bên cùng xác nhận rồi kiểm hàng theo cam kết.</p>
        <div className="dm-links"><button type="button" ref={createButton} className="dm-button dm-bright" aria-expanded={composing}
          aria-controls="bat-dau" onClick={()=>setComposing(!composing)}>{composing ? 'Thu gọn' : 'Tạo giao dịch'} <ArrowRight aria-hidden /></button>
          <a href="#quy-trinh">Cách hoạt động <ChevronDown size={16}/></a>
          <Link className="dm-hero-my-deals" href="/giao-dich">Mở giao dịch của tôi <ArrowUpRight size={16}/></Link></div>
        </div>
        <AiPreview />
      </div>
    </section>
    <section id="bat-dau" ref={composer} hidden={!composing} className="dm-composer" aria-labelledby="dm-composer-heading">
      <div className="dm-wrap dm-composer-inner">
        <div className="dm-composer-copy">
          <h2 id="dm-composer-heading">Lập cam kết <em>từ chat</em></h2>
          <p>Sao chép đoạn trao đổi có tên món hàng, giá chốt và những gì hai bên đã hẹn. {APP_NAME} che thông tin cá nhân trong chat trước khi gửi AI.</p>
          <button type="button" className="dm-close-composer" onClick={() => { setComposing(false); createButton.current?.focus(); }}>Đóng biểu mẫu</button>
        </div>
        {ready ? <HeroForm key={account?.id ?? 'guest'}/> : <p role="status">Đang mở biểu mẫu…</p>}
      </div>
    </section>
    <section id="quy-trinh" className="dm-wrap dm-method"><div data-appear><h2>Từ tin nhắn <br/>đến <em>nhận hàng.</em></h2><p>Ba việc cần biết trước khi xuống tiền.</p>
      <div className="dm-features" role="group" aria-label="Cách hoạt động">{features.map(({name,icon:Icon},i)=><button key={name} type="button" aria-pressed={feature===i} aria-controls="method-card" onClick={()=>setFeature(i)}><Icon/>{name}<ArrowRight/></button>)}</div></div>
      <div className="dm-photo" data-appear><img src="/images/dealmate-parcel.webp" alt="" width={1080} height={810} loading="lazy"/><div id="method-card" aria-live="polite"><div className="dm-ticket" key={feature}><small><active.icon size={16}/>{active.title}</small><strong>{active.heading}</strong><dl>{active.rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div></div></div>
    </section>

    <section className="dm-wrap dm-steps" aria-labelledby="dm-steps-title"><h2 id="dm-steps-title" data-appear>Một giao dịch diễn ra thế nào?</h2>
      <ol className="dm-steps-list">{steps.map(({icon:Icon,title,text},i)=><li key={title} data-appear style={{'--i':i} as React.CSSProperties}><i><Icon size={22}/></i><small>Bước {i+1}</small><strong>{title}</strong><p>{text}</p></li>)}</ol></section>

    <section className="dm-questions" id="hoi-dap"><div className="dm-wrap dm-two dm-faq"><h2 data-appear>Bạn muốn biết gì?</h2><div data-appear>{questions.map(([q,a])=><details key={q}><summary>{q}<ChevronDown size={18}/></summary><p>{a}</p></details>)}</div></div></section>
  </main></ProductMotion><ProductFooter/></div>;
}
