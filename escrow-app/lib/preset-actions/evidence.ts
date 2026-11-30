import { CONF_MIN } from '../config';
import { compareTerm, sameItem, tierOf } from '../domain/terms';
import type { LedgerTransaction } from '../domain/ledger';
import type { ItemIds, ReadValue, Term, TermKey, Verdict } from '../domain/types';
import type { LockedPresetDeal, PresetAsset } from './contract';

type RetakeKind = `retake:${TermKey}`;
export type EvidenceKind = PresetAsset['kind'] | RetakeKind;
export type EvidencePhoto = Pick<PresetAsset, 'imageSha256' | 'cachedRead'> & { kind: EvidenceKind };
export const retakeKind = (key: TermKey): RetakeKind => `retake:${key}`;

type PhotoIdentity = Pick<EvidencePhoto, 'kind' | 'imageSha256'>;
const identity = (photo: PhotoIdentity) => photo.kind + ':' + photo.imageSha256;

export function sameEvidenceBatch(requested: readonly PhotoIdentity[], saved: readonly EvidencePhoto[]) {
  const hashes = new Set(requested.map(identity));
  return hashes.size === saved.length && saved.every(photo => hashes.has(identity(photo)));
}

export async function savedEvidence(deal: LockedPresetDeal, stage: PresetAsset['stage'], kind?: EvidenceKind) {
  const { rows } = await deal.tx.query<EvidencePhoto>(
    `SELECT kind, image_sha256 AS "imageSha256", read_value AS "cachedRead"
     FROM evidence WHERE deal_id=$1 AND stage=$2 AND
     (kind=$3 OR ($3::text IS NULL AND kind NOT LIKE 'retake:%')) ORDER BY at, id`,
    [deal.dealId, stage, kind ?? null]);
  return rows;
}

export async function recordEvidence(deal: LockedPresetDeal, stage: PresetAsset['stage'],
    assets: readonly EvidencePhoto[], attempt?: number) {
  for (const { kind, imageSha256, cachedRead } of assets) {
    if (!/^[a-f0-9]{64}$/i.test(imageSha256)) throw new Error('Invalid image digest');
    const id = [deal.dealId, stage, kind, attempt ?? imageSha256].join(':');
    await deal.tx.query(
      `INSERT INTO evidence (id, deal_id, stage, kind, image_sha256, read_value, at)
       VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING`,
      [id, deal.dealId, stage, kind, imageSha256, JSON.stringify(cachedRead), deal.now]);
  }
}

export function hasCode(read: ReadValue, secretCode: string) {
  return read.do_tin_cay >= CONF_MIN && read.ma_xac_thuc === secretCode;
}

export async function photoWarnings(tx: LedgerTransaction, dealId: string, secretCode: string,
    shippedIds: ItemIds | null, inspected: boolean) {
  const { rows } = await tx.query<{kind: string; read_value: ReadValue}>(
    `SELECT kind,read_value FROM evidence WHERE deal_id=$1 AND
     ((stage=1 AND kind='package') OR (stage=2 AND kind='unbox'))`, [dealId]);
  const warnings: string[] = [];
  const label = rows.find(row => row.kind === 'package');
  if (label && !hasCode(label.read_value, secretCode)) {
    warnings.push('Chưa thấy mã xác thực trong ảnh. Hãy đặt mã cạnh sản phẩm và chụp lại.');
  }
  if (label && !shippedIds) {
    warnings.push('Chưa ghi nhận mã nhận diện sản phẩm (IMEI hoặc serial nếu có). Hãy bổ sung để đối chiếu khi giao và trả hàng.');
  }
  if (inspected && !rows.some(row => row.kind === 'unbox' && hasCode(row.read_value, secretCode))) {
    warnings.push('Chưa thấy mã xác thực trong ảnh mở hộp.');
  }
  return warnings;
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

function mismatch(shipped: ItemIds | null, reads: ReadValue[], retakes: Map<string, ReadValue>): boolean {
  const confident = reads.filter(r => r.do_tin_cay >= CONF_MIN);
  const imei = retakes.get(retakeKind('imei_4_so_cuoi'));
  const serial = retakes.get(retakeKind('serial_cuoi'));
  const imeiRead = imei && imei.do_tin_cay >= CONF_MIN && imei.imei_4_cuoi.length ? imei : undefined;
  const serialRead = serial && serial.do_tin_cay >= CONF_MIN && serial.serial_cuoi ? serial : undefined;
  const mostConfident = imeiRead ?? serialRead ?? confident[0];
  if (!mostConfident) return false;
  const combined = {
    ...mostConfident,
    imei_4_cuoi: imeiRead?.imei_4_cuoi ?? [...new Set(confident.flatMap(r => r.imei_4_cuoi))],
    serial_cuoi: serialRead?.serial_cuoi ?? confident.find(r => r.serial_cuoi)?.serial_cuoi ?? null,
  };
  return sameItem(shipped, combined) === 'mismatch';
}

export async function inspection(deal: Pick<LockedPresetDeal, 'tx' | 'dealId' | 'terms' | 'shippedIds'>) {
  const { rows } = await deal.tx.query<{ kind: string; read_value: ReadValue }>(
    "SELECT kind, read_value FROM evidence WHERE deal_id=$1 AND stage=2 AND (kind='inspect' OR kind LIKE 'retake:%') ORDER BY at, id",
    [deal.dealId]);
  const reads: ReadValue[] = [];
  const retakes = new Map<string, ReadValue>();
  for (const { kind, read_value } of rows) {
    if (kind === 'inspect') reads.push(read_value);
    else retakes.set(kind, read_value);
  }
  reads.sort((a, b) => b.do_tin_cay - a.do_tin_cay);
  const answers = await deal.tx.query<Answer>('SELECT key, verdict, source, note FROM answers WHERE deal_id=$1', [deal.dealId]);
  const byKey = new Map(answers.rows.map(a => [a.key, a]));
  const results = deal.terms.map(term => {
    const retake = retakes.get(retakeKind(term.key));
    const observed = valueFor(term, retake ? [retake] : reads);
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
    idMismatch: mismatch(deal.shippedIds, reads, retakes),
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
