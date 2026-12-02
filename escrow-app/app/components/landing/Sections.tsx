import { TEXT } from '../../../lib/client/labels';

export function Mark({ className = '' }: { className?: string }) {
  return <img src="/images/dealmate-mark.webp" width={38} height={28} alt="" className={className}/>;
}

export function DemoStrip() {
  return <div className="bg-amber-100 px-4 py-1.5 text-center text-xs font-semibold text-amber-950">{TEXT.demoBanner}</div>;
}
