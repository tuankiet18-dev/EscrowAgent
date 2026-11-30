import { CONF_MIN } from '../config';
import { compareTerm, sameItem, tierOf } from '../domain/terms';
import type { ItemIds, ReadValue, Term, TermKey, Verdict } from '../domain/types';
import type { LockedPresetDeal, PresetAsset } from './contract';

export async function recordEvidence(deal: LockedPresetDeal, stage: PresetAsset['stage'], assets: readonly PresetAsset[]) {
  for (const { kind, imageSha256, cachedRead } of assets) {
    if (!/^[a-f0-9]{64}$/i.test(imageSha256)) throw new Error('Invalid preset image digest');
    // A retry of the same photographic evidence must not create a second item.
    const id = [deal.dealId, stage, kind, imageSha256].join(':');
    await deal.tx.query(
      `INSERT INTO evidence (id, deal_id, stage, kind, image_sha256, read_value, at)
       VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING`,
      [id, deal.dealId, stage, kind, imageSha256, JSON.stringify(cachedRead), deal.now]);
  }
}

interface Answer {
  key: TermKey;
  verdict: 'pass' | 'fail';
  source: 'code' | 'buyer' | 'buyer_after_unknown';
  note: string | null;
}

const fields = {
  model: 'model', dung_luong: 'dung_luong_gb', pin_toi_thieu_pct: 'pin_pct',
  imei_4_so_cuoi: 'imei_4_cuoi', serial_cuoi: 'serial_cuoi', chu_ky_sac_toi_da: 'chu_ky_sac',
} as const;

function valueFor(term: Term, reads: ReadValue[]): { verdict: Verdict; shown: string | null } {
  if (!Object.hasOwn(fields, term.key)) {
    return { verdict: 'unknown', shown: tierOf(term.key) === 2 ? reads.find(r => r.mo_ta)?.mo_ta ?? null : null };
  }
  const field = fields[term.key as keyof typeof fields];
  const best = reads.find(r => r[field] !== null && (field !== 'imei_4_cuoi' || r.imei_4_cuoi.length > 0));
  if (!best) return { verdict: 'unknown', shown: null };
  const observed = field === 'imei_4_cuoi'
    ? { ...best, imei_4_cuoi: [...new Set(reads.filter(r => r.do_tin_cay >= CONF_MIN).flatMap(r => r.imei_4_cuoi))] }
    : best;
  const value = observed[field];
  return { verdict: compareTerm(term, observed), shown: Array.isArray(value) ? value.join(', ') || null : String(value) };
}

function mismatch(shipped: ItemIds | null, reads: ReadValue[]): boolean {
  const confident = reads.filter(r => r.do_tin_cay >= CONF_MIN);
  if (!confident.length) return false;
  const combined = {
    ...confident[0],
    imei_4_cuoi: [...new Set(confident.flatMap(r => r.imei_4_cuoi))],
    serial_cuoi: confident.find(r => r.serial_cuoi)?.serial_cuoi ?? null,
  };
  return sameItem(shipped, combined) === 'mismatch';
}

export async function inspection(deal: Pick<LockedPresetDeal, 'tx' | 'dealId' | 'terms' | 'shippedIds'>) {
  const { rows } = await deal.tx.query<{ read_value: ReadValue }>(
    "SELECT read_value FROM evidence WHERE deal_id=$1 AND stage=2 AND kind='inspect' ORDER BY at, id", [deal.dealId]);
  const reads = rows.map(r => r.read_value).sort((a, b) => b.do_tin_cay - a.do_tin_cay);
  const answers = await deal.tx.query<Answer>('SELECT key, verdict, source, note FROM answers WHERE deal_id=$1', [deal.dealId]);
  const byKey = new Map(answers.rows.map(a => [a.key, a]));
  const results = deal.terms.map(term => {
    const observed = valueFor(term, reads);
    const stored = byKey.get(term.key);
    const answer = observed.verdict === 'unknown' && stored?.source !== 'code' ? stored : undefined;
    return {
      key: term.key, shown: observed.shown, verdict: answer?.verdict ?? observed.verdict,
      source: answer?.source ?? (observed.verdict !== 'unknown' ? 'code' as const : undefined),
      note: answer?.note ?? undefined,
    };
  });
  const flags = {
    hasOpenIssue: reads.length > 0 && results.some(r => r.verdict !== 'pass'),
    idMismatch: mismatch(deal.shippedIds, reads),
  };
  const gate = { delivered: true, noDispute: true, noOpenIssue: !flags.hasOpenIssue, noIdMismatch: !flags.idMismatch };
  return { results, flags, gate, needsBuyer: results.filter(r => r.verdict === 'unknown').map(r => r.key), hasReads: reads.length > 0 };
}

export async function saveCodeResults(deal: LockedPresetDeal, results: Awaited<ReturnType<typeof inspection>>['results']) {
  for (const result of results) {
    if (result.source === 'code') {
      await deal.tx.query(
        `INSERT INTO answers (deal_id,key,verdict,source,note) VALUES ($1,$2,$3,'code',NULL)
         ON CONFLICT (deal_id,key) DO UPDATE SET verdict=EXCLUDED.verdict, source='code', note=NULL`,
        [deal.dealId, result.key, result.verdict]);
    } else {
      await deal.tx.query("DELETE FROM answers WHERE deal_id=$1 AND key=$2 AND source='code'", [deal.dealId, result.key]);
    }
  }
}
