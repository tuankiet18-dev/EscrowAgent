'use client';
import { HeroForm } from './HeroForm';
import { HeroStage } from './HeroStage';
import { Faq, Features, FinalCta, Footer, HeroText, Nav, Process } from './Sections';

/**
 * Trang chủ. Hero vừa khít một màn hình khi mở web: chữ và thanh tạo giao dịch ở trên, sân khấu ảnh chiếm phần còn lại,
 * hai bàn tay sát hai mép trang. Quy trình, tính năng, hỏi đáp nằm bên dưới.
 */
export default function Landing() {
  return (
    <div className="bg-cream-50">
      <Nav />
      <main>
        <section id="bat-dau-hero" className="relative flex min-h-[calc(100svh-6.6rem)] flex-col overflow-hidden pt-6 sm:pt-8">
          <div className="px-4">
            <div className="anim-rise"><HeroText /></div>
            <div className="anim-rise mt-4 sm:mt-5" style={{ animationDelay: '80ms' }}><HeroForm /></div>
          </div>
          <div className="anim-fade relative mt-1 min-h-[260px] flex-1"><HeroStage /></div>
        </section>
        <Process />
        <Features />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
