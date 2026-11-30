const EMAIL = /[\p{L}\p{N}.!#$%&'*+\/=?^_\x60{|}~-]+@(?:[\p{L}\p{N}-]+\.)+[\p{L}]{2,}/gu;
const HORIZONTAL_SPACE = String.raw`\p{Zs}\t`;
const NUMBER_PUNCTUATION = String.raw`.()\p{Pd}`;
const VND = String.raw`(?:[đ₫]|vn[đd]|đồng)(?!\p{L})`;
const QUANTITY = String.raw`\d+(?:[.,]\d{3})*[${HORIZONTAL_SPACE}]*(?:gb\b|tb\b|%|${VND})`;
// Consume one separator at a time, stopping before known quantities and unbroken identifiers.
const NUMBER_PART = String.raw`(?:[\d${NUMBER_PUNCTUATION}]|[${HORIZONTAL_SPACE}](?!\d{9}|${QUANTITY}))`;
const NUMBER = new RegExp(String.raw`(?<!\d)(?:\+[${HORIZONTAL_SPACE}]*)?(?:\(\d{1,4}\)[.\p{Pd}${HORIZONTAL_SPACE}]*)?\d(?:${NUMBER_PART}*\d)?`, 'giu');
const PHONE_GAP = String.raw`[${NUMBER_PUNCTUATION}${HORIZONTAL_SPACE}]*`;
const PHONE_PREFIX = String.raw`(?:\(?0${PHONE_GAP}|(?:\+[${HORIZONTAL_SPACE}]*)?(?:0084|84)${PHONE_GAP}(?:0${PHONE_GAP})?)`;
const PHONE_SUBSCRIBER = String.raw`(?:[35789](?:${PHONE_GAP}\d){8}|2(?:${PHONE_GAP}\d){9})`;
const PHONE = new RegExp(String.raw`(?<![\d+])${PHONE_PREFIX}${PHONE_SUBSCRIBER}(?!\d)`, 'gu');
const ACCOUNT_LABEL = /\b(?:stk|(?:so )?tai khoan(?: ngan hang)?)\s*(?:la\s*)?[:=#\p{Pd}]?\s*$/u;
const ID_LABEL = /\b(?:cccd|can cuoc(?: cong dan)?)\s*(?:la\s*)?[:=#\p{Pd}]?\s*$/u;
const PRICE_LABEL = /\b(?:gia(?: ban| chot)?|chot(?: con)?|coc|tong tien|so tien|tra)\s*(?:la\s*)?[:=\p{Pd}]?\s*$/u;
const PRICE_SUFFIX = new RegExp(String.raw`^[${HORIZONTAL_SPACE}]*${VND}`, 'iu');

// Match Vietnamese labels in chat with and without diacritics.
export function foldVietnamese(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
}

function maskNumericValue(number: string, prefix: string, suffix: string): string {
  const length = number.replace(/\D/g, '').length;
  if (length < 9) return number;
  // A long run can contain multiple accounts with no reliable boundary between them.
  if (length > 16) return '[STK]';
  if (PRICE_LABEL.test(prefix) || PRICE_SUFFIX.test(suffix)) return number;
  return length === 12 ? '[CCCD]' : '[STK]';
}

export function maskPii(text: string): string {
  return text.replace(EMAIL, '[EMAIL]').replace(NUMBER, (number, offset: number, source: string) => {
    const prefix = foldVietnamese(source.slice(Math.max(0, offset - 48), offset));
    const suffix = source.slice(offset + number.length);
    const length = number.replace(/\D/g, '').length;
    if (length < 9) return number;
    if (ACCOUNT_LABEL.test(prefix)) return '[STK]';
    if (length === 12 && ID_LABEL.test(prefix)) return '[CCCD]';

    const withoutPhones = number.replace(PHONE, '[SĐT]');
    if (withoutPhones === number) return maskNumericValue(number, prefix, suffix);
    return withoutPhones.replace(NUMBER, (remaining, start: number) =>
      maskNumericValue(remaining, start === 0 ? prefix : '',
        start + remaining.length === withoutPhones.length ? suffix : ''));
  });
}
