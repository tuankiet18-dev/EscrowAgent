import type { LedgerTransaction } from '../domain/ledger';
import type { DealCtx, DealEvent, DealState, ItemIds, ReadValue, Term } from '../domain/types';

export interface PresetAsset {
  stage: 1 | 2 | 3;
  kind: 'package' | 'id' | 'inspect' | 'unbox' | 'return';
  imageSha256: string;
  cachedRead: ReadValue;
}

// The session service resolves the deal's own preset and owns the row lock, expiry checks and commit.
export interface LockedPresetDeal {
  dealId: string;
  state: DealState;
  tx: LedgerTransaction;
  now: number;
  terms: Term[];
  shippedIds: ItemIds | null;
  secretCode: string;
  presetEvidence: readonly PresetAsset[] | null;
  act(event: DealEvent, patch?: { shippedIds: ItemIds | null }): Promise<void>;
  createShipment(leg: 'out' | 'return'): Promise<string>;
  saveInspection(flags: DealCtx['inspect']): Promise<void>;
  view(): Promise<{ warnings: string[] }>;
}
export type PresetRunner = (
  request: Request,
  dealId: string,
  work: (deal: LockedPresetDeal, role: 'buyer' | 'seller') => Promise<object>,
) => Promise<object | Response>;
