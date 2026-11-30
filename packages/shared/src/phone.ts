// Phone numbers as people type them. One rule for the API, the screens and the sample build; the database repeats it (sql/117 and
// sql/118, core__phone_ok(text, text)).
// Ben, 30 Nov 2026: in a company of another country, a number starting with 0 may be 9 to 15 digits ("allow regionals").
// Ben, 25 Nov 2026: "10-15 with either + or 00 or 0 if the company set a region (if company is local only ask them in the intro as
// well)". So a phone is 10 to 15 digits and starts with:
// - + or 00: international, the country code and the number, 10 to 15 digits. An Egyptian one (+20) keeps the Egyptian rule below.
// - 0: a local number, read with the company's phone region (company setting, default Egypt). A company that works in several
//   countries has no region, and then a number must start with + or 00.
// Egypt: a mobile is 01 + (0, 1, 2 or 5) + 8 digits (010 1234 5678); a landline is Cairo or Giza 02 + 8 digits, another area code
// (0 + 2 digits) + 7 digits, or Alexandria 03 + 7 digits: 9 digits, the one exception to the 10-digit minimum (Ben's yes, 25 Nov).
// Spaces, dashes, dots, brackets and Arabic digits are fine and do not count.

const ARABIC_DIGITS = /[٠-٩۰-۹]/g;
const toWesternDigits = (s: string) => s.replace(ARABIC_DIGITS, (ch) => String((ch.charCodeAt(0) & 0xf) % 10));

/** The most digits a phone number has (E.164). The box stops there. */
export const PHONE_MAX_DIGITS = 15;
/** The fewest digits, with the leading 0 or the country code counted (Alexandria landlines, 9, are the one exception). */
export const PHONE_MIN_DIGITS = 10;

/** A company's phone region: an ISO country code ("EG"), or "none" for a company that works in several countries. */
export type PhoneRegion = string;
export const DEFAULT_PHONE_REGION: PhoneRegion = 'EG';
/** The regions offered in Settings and in the setup intro. Any ISO code works; these are the usual ones. "none" = several countries. */
export const PHONE_REGIONS = [
  'EG',
  'SA',
  'AE',
  'KW',
  'QA',
  'BH',
  'OM',
  'JO',
  'LB',
  'IQ',
  'LY',
  'SD',
  'MA',
  'TN',
  'DZ',
  'TR',
  'GB',
  'US',
] as const;

/** A stored setting as a region: a two-letter code, "none", or Egypt when it is missing or not understood. */
export function readPhoneRegion(v: unknown): PhoneRegion {
  if (v === 'none') return 'none';
  return typeof v === 'string' && /^[A-Z]{2}$/.test(v) ? v : DEFAULT_PHONE_REGION;
}

/** Egyptian area codes other than Cairo/Giza (2) and Alexandria (3), without the leading 0. */
const EG_AREAS = [
  '40',
  '45',
  '46',
  '47',
  '48',
  '50',
  '55',
  '57',
  '62',
  '64',
  '65',
  '66',
  '68',
  '69',
  '82',
  '84',
  '86',
  '88',
  '92',
  '93',
  '95',
  '96',
  '97',
];

/** Is this an Egyptian number written without the country code and without the leading 0? */
export function isEgyptianNational(n: string): boolean {
  if (/^1[0125]\d{8}$/.test(n)) return true; // mobile
  if (/^2\d{8}$/.test(n)) return true; // Cairo, Giza
  if (/^3\d{7}$/.test(n)) return true; // Alexandria
  return EG_AREAS.includes(n.slice(0, 2)) && /^\d{9}$/.test(n);
}

export const PHONE_RULE_MESSAGE =
  "a phone number is 10 to 15 digits and starts with + or 00 and the country code, or with 0 for a number in your company's country";

/** The digits of a typed number (Arabic digits as Western), without spaces, dashes, dots, brackets; a leading + is kept. */
export function compactPhone(input: string): string {
  return toWesternDigits(input)
    .trim()
    .replace(/[\s\-().]/g, '');
}

/**
 * Checks a typed phone number for a company's phone region (default Egypt). Returns `{ ok: true, value }` with the text as typed
 * (trimmed, Western digits), `{ ok: true, value: null }` when empty, or `{ ok: false }` when it is not a phone number by the rule above.
 */
export function checkPhone(input: unknown, region: PhoneRegion = DEFAULT_PHONE_REGION): { ok: true; value: string | null } | { ok: false } {
  const raw = typeof input === 'string' ? toWesternDigits(input).trim() : typeof input === 'number' ? String(input) : '';
  if (!raw) return { ok: true, value: null };
  const compact = compactPhone(raw);
  if (!/^(\+|00)?\d+$/.test(compact)) return { ok: false };
  let international: string | null = null;
  if (compact.startsWith('+')) international = compact.slice(1);
  else if (compact.startsWith('00')) international = compact.slice(2);
  if (international !== null) {
    if (international.startsWith('20')) return isEgyptianNational(international.slice(2)) ? { ok: true, value: raw } : { ok: false };
    return /^[1-9]\d{9,14}$/.test(international) ? { ok: true, value: raw } : { ok: false };
  }
  // A local number: it starts with 0 and is read with the company's region. Without a region it needs + or 00.
  if (!compact.startsWith('0') || region === 'none') return { ok: false };
  if (region === 'EG') return isEgyptianNational(compact.slice(1)) ? { ok: true, value: raw } : { ok: false };
  // Another country: 9 to 15 digits with the 0, so 9-digit landlines (for example the UAE's 04 555 0102) work when the company is
  // there (Ben, 30 Nov 2026: "This is an Egypt-first ERP but allow regionals"; sql/118).
  return /^0[1-9]\d{7,13}$/.test(compact) ? { ok: true, value: raw } : { ok: false };
}

/** Cuts a typed number after its 15th digit (the box stops there; spaces and dashes do not count). */
export function limitPhoneDigits(s: string, max = PHONE_MAX_DIGITS): string {
  let digits = 0;
  let out = '';
  for (const ch of s) {
    if (/[0-9٠-٩۰-۹]/.test(ch)) {
      if (digits === max) break;
      digits += 1;
    }
    out += ch;
  }
  return out;
}
