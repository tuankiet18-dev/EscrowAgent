import { describe, expect, it } from 'vitest';
import type { ReadValue } from '../../lib/domain/types';
import { scoreOcr, type OcrFixture } from '../../scripts/eval-ocr-score';
import aboutLabels from '../fixtures/ocr/expected-about.json';
import spikeLabels from '../fixtures/ocr/expected.json';

function labelledReads(fixtures: OcrFixture[]) {
  return fixtures.map(fixture => {
    const read: ReadValue = {
      model: fixture.truth.model ?? null,
      dung_luong_gb: fixture.truth.dung_luong_gb ?? null,
      pin_pct: fixture.truth.pin_pct ?? null,
      imei_4_cuoi: fixture.truth.imei ?? [],
      serial_cuoi: null,
      chu_ky_sac: null,
      ma_xac_thuc: null,
      mo_ta: null,
      do_tin_cay: 1,
    };
    return { fixture, read };
  });
}

describe('OCR acceptance gates', () => {
  it('passes when all labelled values are read correctly', () => {
    expect(scoreOcr(labelledReads(spikeLabels), labelledReads(aboutLabels))).toMatchObject({
      pass: true, spikeCorrect: 12, falseReleases: 0, missedReleases: 0,
      blurredPinAbstained: true, modelCorrect: 4, storageCorrect: 4,
    });
  });

  it('fails on a false release even when 11 of 12 spike images read correctly', () => {
    const spike = labelledReads(spikeLabels);
    spike.find(({ fixture }) => fixture.id === 'I08')!.read.pin_pct = 90;
    expect(scoreOcr(spike, labelledReads(aboutLabels))).toMatchObject({
      pass: false, spikeCorrect: 11, falseReleases: 1,
    });
  });

  it('holds on low confidence and requires a null pin reading for the blurred image', () => {
    const spike = labelledReads(spikeLabels);
    spike.find(({ fixture }) => fixture.id === 'I01')!.read.do_tin_cay = 0.5;
    const blurred = spike.find(({ fixture }) => fixture.id === 'I11')!.read;
    blurred.pin_pct = 93;
    blurred.do_tin_cay = 0.5;
    expect(scoreOcr(spike, labelledReads(aboutLabels))).toMatchObject({
      pass: false, spikeCorrect: 11, falseReleases: 0, missedReleases: 1, blurredPinAbstained: false,
    });
  });

  it('requires each About field to independently reach the 80 percent gate', () => {
    const about = labelledReads(aboutLabels);
    about[0].read.dung_luong_gb = null;
    expect(scoreOcr(labelledReads(spikeLabels), about)).toMatchObject({
      pass: false, spikeCorrect: 12, modelCorrect: 4, storageCorrect: 3,
    });
  });
});

it('includes a false release on an extra labelled image in the acceptance gate', () => {
  const extra = labelledReads(spikeLabels.filter(fixture => fixture.id === 'I08'));
  extra[0].read.pin_pct = 90;
  expect(scoreOcr(labelledReads(spikeLabels), labelledReads(aboutLabels), extra)).toMatchObject({
    pass: false, spikeCorrect: 12, falseReleases: 1,
  });
});
