import { randomUUID } from 'node:crypto';
import type { Db } from '../db';
import type { ReadValue } from '../domain/types';
import { HttpError } from '../http';
import { withDeal } from '../service';
import { reserveAiCalls } from './quota';
import { summarizeDispute } from './summary';

interface SummaryCache {
  revision: string;
  token: string;
  retryAt: number;
  text?: string;
}

// Only an explicit arbiter read requests a summary. A claim avoids billing on concurrent reloads.
export async function arbiterView(db: Db, request: Request, sid: string, id: string) {
  const token = randomUUID();
  const snapshot = await withDeal(db, sid, id, async deal => {
    const view = await deal.view();
    if (view.state !== 'ARBITER' || view.preset) return { view };
    const { rows: [record] } = await deal.tx.query<{ revision: string; cache: SummaryCache | null }>(
      `SELECT (SELECT max(id)::text FROM events WHERE deal_id=$1) AS revision,
       extract->'arbiterSummary' AS cache FROM deals WHERE id=$1`, [id]);
    if (record.cache?.revision === record.revision) {
      if (record.cache.text) return { view: { ...view, disputeSummary: record.cache.text } };
      if (record.cache.retryAt > Date.now()) return { view };
    }
    const cache: SummaryCache = { revision: record.revision, token, retryAt: Date.now() + 90_000 };
    await deal.tx.query("UPDATE deals SET extract=jsonb_set(extract,'{arbiterSummary}',$2::jsonb) WHERE id=$1",
      [id, JSON.stringify(cache)]);
    const { rows: evidence } = await deal.tx.query<{ stage: number; kind: string; read_value: ReadValue }>(
      'SELECT stage,kind,read_value FROM evidence WHERE deal_id=$1 AND stage IN (1,2,3) ORDER BY at,id', [id]);
    const dossier = {
      terms: view.terms,
      failedKeys: view.results?.filter(result => result.verdict === 'fail').map(result => result.key),
      shippedIds: view.shippedIds, evidence, warnings: view.warnings, events: view.events, shipments: view.shipments,
    };
    return { view, dossier, cache };
  });
  if (!snapshot.dossier) return snapshot.view;
  let text: string;
  try {
    const reserve = () => reserveAiCalls(db, request, sid, 1);
    await reserve();
    text = (await summarizeDispute(snapshot.dossier, reserve)).tom_tat;
  } catch (error) {
    if (!(error instanceof HttpError) || ![429, 503].includes(error.status)) throw error;
    return withDeal(db, sid, id, deal => deal.view());
  }
  return withDeal(db, sid, id, async deal => {
    const view = await deal.view();
    if (view.state !== 'ARBITER') return view;
    const saved = await deal.tx.query(`UPDATE deals SET extract=jsonb_set(extract,'{arbiterSummary}',$2::jsonb)
      WHERE id=$1 AND extract->'arbiterSummary'->>'token'=$3
      AND (SELECT max(id)::text FROM events WHERE deal_id=$1)=$4 RETURNING id`,
      [id, JSON.stringify({ ...snapshot.cache, text }), token, snapshot.cache.revision]);
    return saved.rows.length ? { ...view, disputeSummary: text } : view;
  });
}
