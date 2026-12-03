'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ArrowRight, BadgeCheck, ChevronDown, FileText, Handshake, LockKeyhole, MessageSquareText, ScanLine } from 'lucide-react';
import { APP_NAME, APP_TAGLINE } from '../../../lib/config';
import { useAccount } from '../../../lib/client/useAccount';
import { AiPreview } from './AiPreview';
import { HeroForm } from './HeroForm';
import { HeroJourney } from './HeroJourney';
import { ProductFooter, ProductNav } from '../product-nav';
import { ProductMotion } from '../product-motion';
import '../../styles/landing.css';

const features = [
  {name:'Chốt cam kết', icon:FileText},
  {name:'Giữ tiền', icon:LockKeyhole, title:'Khoản giữ hộ', heading:'Tiền đi đâu?', rows:[['Khi đặt tiền','Hai bên đã xác nhận'],['Khi hàng đang giao','Tiền vẫn được giữ hộ'],['Khi chuyển tiền','Giao dịch đủ điều kiện']]},
  {name:'Kiểm hàng', icon:ScanLine, title:'Ví dụ đối chiếu', heading:'Khi món hàng khác cam kết', rows:[['Điều đã chốt','Gửi đủ phụ kiện'],['Người mua kiểm hàng','Thiếu một phụ kiện'],['Khi báo hàng không đúng','Tiền vẫn được giữ hộ']]},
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
  const focusComposer = useCallback(() => {
    composer.current?.querySelector<HTMLElement>('textarea, [data-draft-heading]')?.focus();
  }, []);
  useEffect(() => {
    const openFromLink = () => {
      if (window.location.hash === '#bat-dau') setComposing(true);
    };
    openFromLink();
    window.addEventListener('hashchange', openFromLink);
    return () => window.removeEventListener('hashchange', openFromLink);
  }, []);
  useEffect(() => {
    if (composing) focusComposer();
  }, [composing, ready, focusComposer]);
  const active = features[feature];
  const [first, second] = APP_TAGLINE.split(', ');
  return <div className="dm-product dm-landing"><ProductNav current="/"/><ProductMotion><main id="product-content" tabIndex={-1}>
    <section className="dm-hero">
      <div className="dm-wrap dm-hero-inner"><div className="dm-copy"><h1>{first}, <em>{second}</em></h1>
        <p>Từ lời hẹn trong đoạn chat đến món hàng trên tay. Chốt cam kết, giữ tiền và kiểm hàng cùng {APP_NAME}.</p>
        <div className="dm-links"><button type="button" ref={createButton} className="dm-button dm-bright" aria-expanded={composing}
          aria-controls="bat-dau" onClick={() => {
            if (composing) focusComposer();
            else setComposing(true);
          }}>Tạo giao dịch <ArrowRight aria-hidden /></button>
          <a href="#quy-trinh">Cách hoạt động <ChevronDown size={16}/></a></div>
        </div>
        <div className="dm-hero-artwork">
          <Image src="/images/dealmate-connected-trade.png" width={1536} height={1024}
            sizes="(max-width: 760px) 100vw, 58vw" preload
            alt="Máy ảnh, máy tính và các thiết bị cùng minh họa chat, cam kết và giao nhận." />
        </div>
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
    <HeroJourney />
    <section id="quy-trinh" className="dm-wrap dm-method" aria-labelledby="dm-method-heading">
      <div className="dm-method-head" data-appear>
        <h2 id="dm-method-heading">Từ tin nhắn đến <em>nhận hàng.</em></h2>
        <div className="dm-features" role="group" aria-label="Cách hoạt động">{features.map(({name,icon:Icon},i)=><button key={name} type="button" aria-pressed={feature===i} aria-controls="method-card" onClick={()=>setFeature(i)}><Icon aria-hidden />{name}</button>)}</div>
      </div>
      <div className="dm-method-example" data-appear id="method-card">
        {active.rows ? <div className="dm-ticket" key={feature} aria-live="polite">
          <small><active.icon size={16} aria-hidden />{active.title}</small>
          <strong>{active.heading}</strong>
          <dl>{active.rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </div> : <AiPreview />}
      </div>
    </section>

    <section className="dm-steps" aria-labelledby="dm-steps-title"><div className="dm-wrap dm-steps-layout">
      <div className="dm-steps-visual" data-appear>
        <h2 id="dm-steps-title">Một giao dịch diễn ra thế nào?</h2>
        <Image src="/images/dealmate-giao-nhan.webp" width={1840} height={782}
          sizes="(max-width: 760px) 100vw, 43vw" alt="Hai người trao tay một kiện hàng đã niêm phong." />
      </div>
      <ol className="dm-steps-list">{steps.map(({icon:Icon,title,text},i)=><li key={title} data-appear style={{'--i':i} as React.CSSProperties}>
        <i><Icon size={22} aria-hidden /></i><div><strong>{title}</strong><p>{text}</p></div>
      </li>)}</ol>
    </div></section>

    <section className="dm-questions" id="hoi-dap"><div className="dm-wrap dm-two dm-faq"><h2 data-appear>Bạn muốn biết gì?</h2><div data-appear>{questions.map(([q,a])=><details key={q}><summary>{q}<ChevronDown size={18}/></summary><p>{a}</p></details>)}</div></div></section>
  </main></ProductMotion><ProductFooter/></div>;
}
