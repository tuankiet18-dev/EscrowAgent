'use client';
import { HeroForm } from './HeroForm';
import { HeroStage } from './HeroStage';
import { Faq, Features, FinalCta, Footer, HeroText, Nav, Process } from './Sections';

/** Trang chủ cho người dùng: hero có thanh tạo giao dịch và sân khấu 2.5D, quy trình, tính năng, hỏi đáp. */
export default function Landing() {
  return (
    <div className="bg-ink-950">
      <Nav />
      <main>
        <section id="bat-dau-hero" className="relative overflow-hidden bg-ink-950 px-4 pb-16 pt-12 sm:pt-16 lg:pb-24">
          <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
            <div className="anim-rise">
              <HeroText />
              <div className="mt-7 max-w-xl"><HeroForm /></div>
            </div>
            <div className="anim-fade"><HeroStage /></div>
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
