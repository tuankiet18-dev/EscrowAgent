'use client';
import { HeroForm } from './HeroForm';
import { PhoneChat } from './PhoneChat';
import { Faq, Features, FinalCta, Footer, HeroText, Nav, Process } from './Sections';

/** Trang chủ: bên trái tiêu đề và khung tạo giao dịch, bên phải một cuộc trò chuyện mẫu có DealMate làm chứng. */
export default function Landing() {
  return (
    <div className="bg-cream-50">
      <Nav />
      <main>
        <section id="bat-dau-hero" className="px-4 py-12 sm:py-16 lg:py-20">
          <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14">
            <div>
              <HeroText />
              <div className="mt-8 max-w-xl"><HeroForm /></div>
            </div>
            <PhoneChat />
          </div>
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
