import { createHash } from 'node:crypto';
import { TermKeySchema } from '../api-types';
import { CHAT_IMAGES_MAX, IMAGE_MAX_BYTES, INSPECT_IMAGES_MAX, REQUEST_MAX_BYTES } from '../config';
import { HttpError, invalid } from '../http';
import type { TermKey } from '../domain/types';
import { retakeKind, type EvidenceKind } from './evidence';

export type UploadAction = 'ship' | 'evidence' | 'retake' | 'return';
type ImageMime = 'image/png' | 'image/jpeg';
export interface UploadedPhoto {
  kind: EvidenceKind;
  imageSha256: string;
  bytes: Buffer;
  mime: ImageMime;
}

const fields = {
  ship: [['image', 'package', 1, 1], ['idImage', 'id', 0, 1]],
  evidence: [['images', 'inspect', 1, INSPECT_IMAGES_MAX], ['unboxImage', 'unbox', 0, 1]],
  retake: [['image', null, 1, 1]],
  return: [['image', 'return', 1, 1]],
} as const;

const imageMessage = 'Ảnh phải là PNG hoặc JPEG, tối đa 3 MB.';
const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const pngDepths: Record<number, number[]> = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
const pngCrcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) {
    value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  }
  return value;
});

function pngCrcMatches(bytes: Buffer, start: number, checksum: number) {
  let crc = 0xffffffff;
  for (let offset = start; offset < checksum; offset++) {
    crc = (crc >>> 8) ^ pngCrcTable[(crc ^ bytes[offset]) & 0xff];
  }
  return bytes.readUInt32BE(checksum) === ((crc ^ 0xffffffff) >>> 0);
}

function validPng(bytes: Buffer) {
  if (!bytes.subarray(0, pngSignature.length).equals(pngSignature)) return false;
  let color = 0;
  let depth = 0;
  let palette = false;
  let dataBytes = 0;
  let dataStarted = false;
  let dataEnded = false;
  for (let offset = pngSignature.length; offset + 12 <= bytes.length;) {
    const size = bytes.readUInt32BE(offset);
    const payload = offset + 8;
    const checksum = payload + size;
    const next = checksum + 4;
    if (next > bytes.length || !pngCrcMatches(bytes, offset + 4, checksum)) return false;
    const type = bytes.toString('latin1', offset + 4, payload);
    if (offset === pngSignature.length) {
      if (type !== 'IHDR' || size !== 13) return false;
      const width = bytes.readUInt32BE(payload);
      const height = bytes.readUInt32BE(payload + 4);
      depth = bytes[payload + 8];
      color = bytes[payload + 9];
      if (!width || width > 0x7fffffff || !height || height > 0x7fffffff || !pngDepths[color]?.includes(depth) ||
          bytes[payload + 10] !== 0 || bytes[payload + 11] !== 0 || bytes[payload + 12] > 1) return false;
    } else if (type === 'IEND') {
      return size === 0 && dataBytes >= 6 && next === bytes.length;
    } else if (type === 'PLTE') {
      const maxColors = color === 3 ? 2 ** depth : 256;
      if (palette || dataStarted || color === 0 || color === 4 || !size || size % 3 || size > maxColors * 3) return false;
      palette = true;
    } else if (type === 'IDAT') {
      if (dataEnded || (color === 3 && !palette)) return false;
      dataStarted = true;
      dataBytes += size;
    } else {
      // A PNG reader cannot interpret an unknown critical chunk.
      if (!/^[a-z][A-Za-z][A-Z][A-Za-z]$/.test(type)) return false;
      dataEnded = dataStarted;
    }
    offset = next;
  }
  return false;
}

function validJpeg(bytes: Buffer) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return false;
  let frameComponents = 0;
  let pendingHeight = false;
  let completedScan = false;
  let scanHasData: boolean | null = null;
  for (let offset = 2; offset < bytes.length;) {
    if (scanHasData !== null) {
      const start = bytes.indexOf(0xff, offset);
      if (start === -1) return false;
      scanHasData ||= start > offset;
      offset = start;
    } else if (bytes[offset] !== 0xff) return false;
    do { offset++; } while (bytes[offset] === 0xff);
    const marker = bytes[offset++];
    if (marker === 0x01) continue; // TEM has no payload.
    if (scanHasData !== null) {
      // An escaped 0xff and a restart marker can occur within the entropy-coded scan.
      if (marker === 0x00) { scanHasData = true; continue; }
      if (marker >= 0xd0 && marker <= 0xd7) continue;
      if (!scanHasData) return false;
      completedScan = true;
      scanHasData = null;
    }
    if (marker === 0xd9) return completedScan && !pendingHeight && offset === bytes.length;
    if (!(marker >= 0xc0) || (marker >= 0xd0 && marker <= 0xd8) || offset + 2 > bytes.length) return false;
    const size = bytes.readUInt16BE(offset);
    if (size < 2 || offset + size > bytes.length) return false;
    if (marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      if (size < 11 || (frameComponents && !completedScan)) return false;
      frameComponents = bytes[offset + 7];
      if (!frameComponents || size !== 8 + 3 * frameComponents || !bytes.readUInt16BE(offset + 5)) return false;
      pendingHeight = bytes.readUInt16BE(offset + 3) === 0;
      completedScan = false;
    } else if (marker === 0xda) {
      const components = bytes[offset + 2];
      if (!components || components > frameComponents || size !== 6 + 2 * components) return false;
      scanHasData = false;
    } else if (marker === 0xdc) {
      if (size !== 4 || !bytes.readUInt16BE(offset + 2)) return false;
      pendingHeight = false;
    }
    offset += size;
  }
  return false;
}

export function mediaType(request: Request) {
  return request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
}

async function boundedFormData(request: Request) {
  const tooLarge = () => new HttpError(413, 'PayloadTooLarge', 'Tổng dung lượng yêu cầu tối đa 4 MB.');
  if (Number(request.headers.get('content-length')) > REQUEST_MAX_BYTES) throw tooLarge();
  const reader = request.body?.getReader();
  if (!reader) throw invalid();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const item = await reader.read().catch(() => { throw invalid(); });
      if (item.done) break;
      size += item.value.byteLength;
      if (size > REQUEST_MAX_BYTES) {
        void reader.cancel().catch(() => undefined);
        throw tooLarge();
      }
      chunks.push(item.value);
    }
  } finally {
    reader.releaseLock();
  }
  const response = new Response(Buffer.concat(chunks, size), { headers: { 'content-type': request.headers.get('content-type')! } });
  return response.formData().catch(() => { throw invalid(); });
}

function readText(form: FormData, field: string) {
  const values = form.getAll(field);
  if (values.length !== 1 || typeof values[0] !== 'string') throw invalid();
  return values[0];
}

async function readImage(kind: EvidenceKind, file: FormDataEntryValue): Promise<UploadedPhoto> {
  if (typeof file === 'string') throw invalid();
  if (file.size > IMAGE_MAX_BYTES) throw new HttpError(413, 'PayloadTooLarge', imageMessage);
  const mime = file.type;
  if (mime !== 'image/png' && mime !== 'image/jpeg') throw new HttpError(415, 'UnsupportedMediaType', imageMessage);
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!(mime === 'image/png' ? validPng(bytes) : validJpeg(bytes))) {
    throw new HttpError(415, 'UnsupportedMediaType', imageMessage);
  }
  return { kind, imageSha256: createHash('sha256').update(bytes).digest('hex'), bytes, mime };
}

export async function readUpload(request: Request, action: UploadAction) {
  const form = await boundedFormData(request);
  const allowed = new Set<string>(['role', ...fields[action].map(([name]) => name)]);
  if (action === 'retake') allowed.add('key');
  for (const name of form.keys()) {
    if (!allowed.has(name)) throw invalid();
  }
  let key: TermKey | undefined;
  if (action === 'retake') {
    const parsed = TermKeySchema.safeParse(readText(form, 'key'));
    if (!parsed.success) throw invalid();
    key = parsed.data;
  }
  const photos: UploadedPhoto[] = [];
  for (const [name, kind, min, max] of fields[action]) {
    const files = form.getAll(name);
    if (files.length < min || files.length > max) throw invalid();
    const target = key ? retakeKind(key) : kind;
    if (target === null) throw invalid();
    for (const file of files) photos.push(await readImage(target, file));
  }
  return { key, photos };
}

/** Một đến CHAT_IMAGES_MAX ảnh chụp đoạn chat (trường `image`, theo thứ tự), kiểm như ảnh bằng chứng nhưng không gắn với giao dịch nào. */
export async function readChatImageUpload(request: Request): Promise<{ bytes: Buffer; mime: ImageMime }[]> {
  if (mediaType(request) !== 'multipart/form-data') throw invalid();
  const form = await boundedFormData(request);
  for (const name of form.keys()) if (name !== 'image') throw invalid();
  const files = form.getAll('image');
  if (files.length < 1 || files.length > CHAT_IMAGES_MAX) throw invalid();
  const shots: { bytes: Buffer; mime: ImageMime }[] = [];
  for (const file of files) { const { bytes, mime } = await readImage('inspect', file); shots.push({ bytes, mime }); }
  return shots;
}
