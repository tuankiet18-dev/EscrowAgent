'use client';
import { isFinal } from '../../lib/client/labels';
import { ArbiterCard, CarrierPanel, DiscountCard, DisputeCard, InspectCard, ResultCard, ReturnDeliveredCard, ReturningCard, ShipCard, WaitingCarrierCard } from './Steps45';
import { FundCard, TermsCard } from './Steps123';
import type { Ctx } from './useDeal';

export function Screen({ ctx, onNew }: { ctx: Ctx; onNew(): void }) {
  const { v, role } = ctx;
  if (role === 'carrier') return <CarrierPanel ctx={ctx} />;
  if (isFinal(v)) return <ResultCard ctx={ctx} onNew={onNew} />;
  switch (v.state) {
    case 'DRAFT': return <TermsCard ctx={ctx} />;
    case 'AWAITING_FUNDS': return <FundCard ctx={ctx} />;
    case 'LOCKED': return <ShipCard ctx={ctx} />;
    case 'SHIPPED': case 'IN_TRANSIT': return <WaitingCarrierCard ctx={ctx} />;
    case 'INSPECTION': return <InspectCard ctx={ctx} />;
    case 'DISPUTED': return <DisputeCard ctx={ctx} />;
    case 'DISCOUNT_OFFERED': return <DiscountCard ctx={ctx} />;
    case 'RETURNING': case 'RETURN_SHIPPED': case 'RETURN_IN_TRANSIT': return <ReturningCard ctx={ctx} />;
    case 'RETURN_DELIVERED': return <ReturnDeliveredCard ctx={ctx} />;
    case 'ARBITER': return <ArbiterCard ctx={ctx} />;
    default: return null;
  }
}
