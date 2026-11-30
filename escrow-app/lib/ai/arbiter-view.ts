import { randomUUID } from 'node:crypto';
import type { Db } from '../db';
import type { ReadValue } from '../domain/types';
import { HttpError } from '../http';
import { presets } from '../presets';
import { withDeal, type DealTransaction } from '../service';
import { reserveAiCalls } from './quota';
import { summarizeDispute } from './summary';

interface SummaryCache {
  revision: string;
  token: string;
  retryAt: number;
  text?: string;
}

async function arbiterSnapshot(deal: DealTransaction) {
  const view = await deal.view();
  if (view.state !== 'ARBITER') return { view };
  const { rows: [record] } = await deal.tx.query<{ revision: string; cache: SummaryCache | null; chat: string | null }>(
    `SELECT (SELECT max(id)::text FROM events WHERE deal_id=$1) AS revision,
     extract->'arbiterSummary' AS cache, extract->>'chat' AS chat FROM deals WHERE id=$1`, [deal.dealId]);
  const { rows } = await deal.tx.query<{ stage: number; kind: string; at: number | string; read: ReadValue }>(
    'SELECT stage,kind,at,read_value AS read FROM evidence WHERE deal_id=$1 AND stage IN (1,2,3) ORDER BY at,id', [deal.dealId]);
  const arbiterDossier = {
    maskedChat: record.chat ?? (view.preset ? presets[view.preset].chat : null),
    evidence: rows.map(row => ({ ...row, at: Number(row.at) })),
  };
  const cache = record.cache?.revision === record.revision ? record.cache : null;
  return {
    view: { ...view, arbiterDossier, ...(cache?.text && { disputeSummary: cache.text }) },
    revision: record.revision, cache, arbiterDossier,
  };
}

// Only an explicit arbiter read requests a summary. A claim avoids billing on concurrent reloads.
export async function arbiterView(db: Db, request: Request, sid: string, id: string) {
  const token = randomUUID();
  const snapshot = await withDeal(db, sid, id, async deal => {
    const { view, revision, cache, arbiterDossier } = await arbiterSnapshot(deal);
    if (!arbiterDossier || view.preset || cache?.text || (cache && cache.retryAt > Date.now())) return { view };
    const claim: SummaryCache = { revision, token, retryAt: Date.now() + 90_000 };
    await deal.tx.query("UPDATE deals SET extract=jsonb_set(extract,'{arbiterSummary}',$2::jsonb) WHERE id=$1",
      [id, JSON.stringify(claim)]);
    const input = {
      terms: view.terms,
      failedKeys: view.results?.filter(result => result.verdict === 'fail').map(result => result.key),
      shippedIds: view.shippedIds, evidence: arbiterDossier.evidence, warnings: view.warnings,
      events: view.events, shipments: view.shipments,
    };
    return { view, input, claim };
  });
  if (!snapshot.claim) return snapshot.view;
  const { claim } = snapshot;
  let text: string | undefined;
  try {
    const reserve = () => reserveAiCalls(db, request, sid, 1);
    await reserve();
    text = (await summarizeDispute(snapshot.input, reserve)).tom_tat;
  } catch (error) {
    if (!(error instanceof HttpError) || ![429, 503].includes(error.status)) throw error;
  }
  return withDeal(db, sid, id, async deal => {
    if (text && deal.state === 'ARBITER') {
      await deal.tx.query(`UPDATE deals SET extract=jsonb_set(extract,'{arbiterSummary}',$2::jsonb)
        WHERE id=$1 AND extract->'arbiterSummary'->>'token'=$3
        AND (SELECT max(id)::text FROM events WHERE deal_id=$1)=$4`,
        [id, JSON.stringify({ ...claim, text }), token, claim.revision]);
    }
    return (await arbiterSnapshot(deal)).view;
  });
}
