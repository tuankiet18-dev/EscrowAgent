import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { readUpload } from '../../lib/preset-actions/multipart';

const png = readFileSync(new URL('../../lib/presets/images/battery.png', import.meta.url));
const png16 = readFileSync(new URL('../../lib/presets/images/device.png', import.meta.url));
const jpeg = readFileSync(new URL('../fixtures/ocr/images/I03.jpg', import.meta.url));
// A 3×3 grayscale progressive JPEG with multiple scans.
const progressive = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/wgALCAADAAMBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAB//aAAgBAQAAAAFp/8QAFhAAAwAAAAAAAAAAAAAAAAAAAAYW/9oACAEBAAEFAoBNP//EABgQAAIDAAAAAAAAAAAAAAAAAAABBDaR/9oACAEBAAY/Aq9Fxn//xAAWEAADAAAAAAAAAAAAAAAAAAAAwfD/2gAIAQEAAT8hhmf/2gAIAQEAAAAQ/wD/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/ECj/2Q==',
  'base64',
);

function read(bytes: Buffer, mime: string) {
  const form = new FormData();
  form.set('role', 'buyer');
  form.set('images', new Blob([new Uint8Array(bytes)], { type: mime }), 'photo');
  return readUpload(new Request('https://example.test/api', { method: 'POST', body: form }), 'evidence');
}

it.each([
  ['RGB PNG', png, 'image/png'],
  ['16-bit PNG', png16, 'image/png'],
  ['baseline JPEG', jpeg, 'image/jpeg'],
  ['progressive JPEG', progressive, 'image/jpeg'],
] as const)('accepts an intact %s', async (_name, bytes, mime) => {
  const { photos } = await read(bytes, mime);
  expect(photos).toHaveLength(1);
  expect(photos[0]).toMatchObject({ kind: 'inspect', mime });
  expect(photos[0].bytes.equals(bytes)).toBe(true);
});

const badPngLength = Buffer.from(png);
badPngLength.writeUInt32BE(0x7fffffff, 8);
const badPngChecksum = Buffer.from(png);
badPngChecksum[badPngChecksum.length - 1] ^= 1;
const badJpegLength = Buffer.from(progressive);
badJpegLength.writeUInt16BE(0xffff, 4);
const jpgEnd = Buffer.from([0xff, 0xd9]);
const scanMarker = progressive.indexOf(Buffer.from([0xff, 0xda]));
const scanStart = scanMarker + 2 + progressive.readUInt16BE(scanMarker + 2);

it.each([
  ['PNG signature only', png.subarray(0, 8), 'image/png'],
  ['truncated PNG', png.subarray(0, -1), 'image/png'],
  ['PNG missing image data', Buffer.concat([png.subarray(0, 33), png.subarray(-12)]), 'image/png'],
  ['PNG chunk past the file boundary', badPngLength, 'image/png'],
  ['PNG invalid checksum', badPngChecksum, 'image/png'],
  ['PNG bytes after IEND', Buffer.concat([png, Buffer.from([1])]), 'image/png'],
  ['JPEG signature only', jpeg.subarray(0, 3), 'image/jpeg'],
  ['JPEG missing frame and scans', Buffer.concat([jpeg.subarray(0, 2), jpgEnd]), 'image/jpeg'],
  ['JPEG empty scan', Buffer.concat([progressive.subarray(0, scanStart), jpgEnd]), 'image/jpeg'],
  ['JPEG segment past the file boundary', badJpegLength, 'image/jpeg'],
  ['truncated JPEG', jpeg.subarray(0, -1), 'image/jpeg'],
  ['JPEG bytes after EOI', Buffer.concat([jpeg, Buffer.from([1])]), 'image/jpeg'],
] as const)('rejects %s at multipart validation', async (_name, bytes, mime) => {
  const result = await read(bytes, mime).then(() => null, ({ status, code }) => ({ status, code }));
  expect(result).toEqual({ status: 415, code: 'UnsupportedMediaType' });
});
