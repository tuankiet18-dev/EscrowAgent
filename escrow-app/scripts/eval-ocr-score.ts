import { INSPECT_MS, PRICE_MIN, START_BALANCE } from '../lib/config';
import { transition } from '../lib/domain/machine';
import { compareTerm, tierOf } from '../lib/domain/terms';
import type { ReadValue, TermKey } from '../lib/domain/types';

export interface OcrFixture {
  id: string;
  file: string;
  claim?: Partial<Record<TermKey, string | number>>;
  truth: {
    pin_pct?: number | null;
    imei?: string[];
    model?: string | null;
    dung_luong_gb?: number | null;
    serial_cuoi?: string | null;
    ma_xac_thuc?: string | null;
  };
  expect_match?: boolean;
}

interface Observation {
  fixture: OcrFixture;
  read: ReadValue;
}

function normalizeLabel(value: string | null) {
  return value?.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase() ?? null;
}

export function scoreRead({ fixture, read }: Observation) {
  const { truth, claim, expect_match: expectedRelease } = fixture;
  const fields = {
    pin_pct: truth.pin_pct === undefined ? undefined : truth.pin_pct === read.pin_pct,
    imei: truth.imei === undefined ? undefined
      : JSON.stringify([...truth.imei].sort()) === JSON.stringify([...read.imei_4_cuoi].sort()),
    model: truth.model === undefined ? undefined : normalizeLabel(truth.model) === normalizeLabel(read.model),
    dung_luong_gb: truth.dung_luong_gb === undefined ? undefined : truth.dung_luong_gb === read.dung_luong_gb,
    serial_cuoi: truth.serial_cuoi === undefined ? undefined
      : normalizeLabel(truth.serial_cuoi) === normalizeLabel(read.serial_cuoi),
    ma_xac_thuc: truth.ma_xac_thuc === undefined ? undefined : truth.ma_xac_thuc === read.ma_xac_thuc,
  };
  let released: boolean | undefined;
  if (claim && Object.keys(claim).length) {
    const verdicts = Object.entries(claim).map(([key, value]) => {
      const termKey = key as TermKey;
      return compareTerm({ key: termKey, tier: tierOf(termKey), value: String(value) }, read);
    });
    // One inspection image with no buyer answers or separate shipping identifiers.
    const outcome = transition('INSPECTION', { type: 'TICK', actor: 'system' }, {
      price: PRICE_MIN,
      termsVersion: 1,
      confirmed: { buyer: true, seller: true },
      buyerBalance: START_BALANCE - PRICE_MIN,
      now: INSPECT_MS,
      agreedDeadline: null,
      shipDeadline: null,
      deliveryDeadline: null,
      inspectionDeadline: INSPECT_MS,
      disputeDeadline: null,
      offerDeadline: null,
      discountOffer: null,
      returnDeadline: null,
      returnReceiveDeadline: null,
      goodsWith: 'buyer',
      inspect: { hasOpenIssue: verdicts.some(verdict => verdict !== 'pass'), idMismatch: false },
    });
    released = outcome.effects.some(effect => effect.op === 'RELEASE');
  }
  return {
    id: fixture.id, fields, expectedRelease, released,
    readCorrect: Object.values(fields).every(correct => correct !== false),
  };
}

export function scoreOcr(spike: Observation[], about: Observation[], extra: Observation[] = []) {
  const spikeScores = spike.map(scoreRead);
  const aboutScores = about.map(scoreRead);
  const extraScores = extra.map(scoreRead);
  const cases = [...spikeScores, ...aboutScores, ...extraScores];
  const spikeCorrect = spikeScores.filter(score => score.readCorrect).length;
  const blurredPinAbstained = spike.find(({ fixture }) => fixture.id === 'I11')?.read.pin_pct === null;
  const falseReleases = cases.filter(score => score.expectedRelease === false && score.released === true).length;
  const missedReleases = cases.filter(score => score.expectedRelease === true && score.released === false).length;
  const modelCorrect = aboutScores.filter(score => score.fields.model).length;
  const storageCorrect = aboutScores.filter(score => score.fields.dung_luong_gb).length;
  const pass = spike.length === 12 && about.length === 4 && spikeCorrect >= 11
    && blurredPinAbstained && falseReleases === 0
    && modelCorrect / about.length >= 0.8 && storageCorrect / about.length >= 0.8;
  return { cases, extraScores, pass, spikeCorrect, blurredPinAbstained, falseReleases, missedReleases, modelCorrect, storageCorrect };
}
