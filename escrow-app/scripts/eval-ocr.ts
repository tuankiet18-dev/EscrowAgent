import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { IMAGE_MAX_BYTES } from '../lib/config';
import type { ReadValue } from '../lib/domain/types';
import { scoreOcr, scoreRead, type OcrFixture } from './eval-ocr-score';

const fixtures = fileURLToPath(new URL('../tests/fixtures/ocr/', import.meta.url));
const digits = z.string().regex(/^\d{4}$/);
const claimValue = z.union([z.string().trim().min(1), z.number().int()]).optional();
const fixtureSchema = z.strictObject({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  file: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]*\.(?:png|jpe?g)$/i),
  truth: z.strictObject({
    pin_pct: z.number().int().min(0).max(100).nullable().optional(),
    imei: z.array(digits).optional(),
    model: z.string().nullable().optional(),
    dung_luong_gb: z.number().int().positive().nullable().optional(),
    serial_cuoi: z.string().nullable().optional(),
    ma_xac_thuc: digits.nullable().optional(),
  }).refine(truth => Object.keys(truth).length > 0),
  claim: z.strictObject({
    pin_toi_thieu_pct: claimValue,
    imei_4_so_cuoi: claimValue,
    model: claimValue,
    dung_luong: claimValue,
    serial_cuoi: claimValue,
  }).optional(),
  expect_match: z.boolean().optional(),
}).refine(fixture => fixture.expect_match === undefined || Object.keys(fixture.claim ?? {}).length > 0);

type ImageCase = { fixture: OcrFixture; image: Buffer; mime: 'image/png' | 'image/jpeg' };

async function loadImages(dir: string, manifest: string, count?: number) {
  const source = JSON.parse(await readFile(resolve(dir, manifest), 'utf8'));
  const group = (count === undefined ? z.array(fixtureSchema).min(1) : z.array(fixtureSchema).length(count)).parse(source);
  if (new Set(group.map(fixture => fixture.id)).size !== group.length) throw new Error();
  return Promise.all(group.map(async (fixture): Promise<ImageCase> => {
    const image = await readFile(resolve(dir, 'images', fixture.file));
    if (image.length === 0 || image.length > IMAGE_MAX_BYTES) throw new Error();
    const mime = fixture.file.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
    return { fixture, image, mime };
  }));
}

function printCase(result: ReturnType<typeof scoreRead>) {
  const errors = Object.entries(result.fields).filter(([, correct]) => correct === false).map(([field]) => field);
  const reading = errors.length ? 'sai ' + errors.join(', ') : 'đọc đúng';
  const release = result.released === undefined ? ''
    : (result.released ? ' · nhả khi hết hạn' : ' · giữ khi hết hạn')
      + (result.expectedRelease !== undefined && result.released !== result.expectedRelease ? ' (lệch đáp án)' : '');
  console.log(result.id + ' · ' + reading + release);
}

let failure = 'Không đọc được tham số. Dùng --help để xem cách chạy.';

async function main() {
  const { values } = parseArgs({ options: { help: { type: 'boolean' }, 'extra-dir': { type: 'string' } } });
  if (values.help) {
    console.log('npx --no-install tsx scripts/eval-ocr.ts [--extra-dir THƯ_MỤC]');
    console.log('Cần OPENAI_API_KEY. Bộ ảnh tùy chọn có expected.json và thư mục images/, ví dụ ảnh tem serial hoặc mã viết tay.');
    return;
  }
  if (!process.env.OPENAI_API_KEY?.trim() || process.env.LLM_DISABLED === '1') {
    failure = 'Cần OPENAI_API_KEY và bật AI để chạy đánh giá đọc ảnh thật.';
    throw new Error();
  }

  failure = 'Bộ ảnh đánh giá hoặc nhãn không hợp lệ.';
  const spike = await loadImages(fixtures, 'expected.json', 12);
  const about = await loadImages(fixtures, 'expected-about.json', 4);
  const extra = values['extra-dir'] ? await loadImages(values['extra-dir'], 'expected.json') : [];

  failure = 'Không tải được bộ đọc ảnh của ứng dụng.';
  const { readEvidence } = await import('../lib/ai/read-evidence');
  async function readGroup(group: ImageCase[]) {
    const observations: Array<{ fixture: OcrFixture; read: ReadValue }> = [];
    for (const { fixture, image, mime } of group) {
      failure = 'AI không đọc được ảnh thử ' + fixture.id + '.';
      observations.push({ fixture, read: await readEvidence(image, mime) });
      console.log(fixture.id + ' · đã gọi bộ đọc ảnh');
    }
    return observations;
  }

  const report = scoreOcr(await readGroup(spike), await readGroup(about), await readGroup(extra));
  console.log('== KẾT QUẢ ĐỌC ẢNH MÔ PHỎNG ==');
  for (const result of report.cases) printCase(result);
  console.log('Đọc đúng bộ gốc', report.spikeCorrect + '/' + spike.length, '(cần ≥ 11/12)');
  console.log('Nhả nhầm khi hết hạn', report.falseReleases, '(cần 0)');
  console.log('Bỏ lỡ nhả khi hết hạn', report.missedReleases);
  console.log('Ảnh mờ I11 trả pin rỗng', report.blurredPinAbstained ? 'ĐẠT' : 'TRƯỢT');
  console.log('Tên máy', report.modelCorrect + '/' + about.length, '(cần ≥ 80%)');
  console.log('Dung lượng', report.storageCorrect + '/' + about.length, '(cần ≥ 80%)');
  console.log('Cổng đọc ảnh', report.pass ? 'ĐẠT' : 'TRƯỢT');

  if (extra.length) {
    console.log('Đọc đúng ảnh bổ sung', report.extraScores.filter(score => score.readCorrect).length + '/' + extra.length);
  }
  if (!report.pass) process.exitCode = 1;
}

main().catch(() => {
  console.error(failure);
  process.exitCode = 1;
});
