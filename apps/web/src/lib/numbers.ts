// Reading numbers the way people type them (UX audit 9 Nov 2026): "1,500", "1500.75", Arabic digits "١٥٠٠" or "١٬٥٠٠٫٥".
// A browser number field empties itself on any of these, so amount fields are text fields read through here.

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN = '۰۱۲۳۴۵۶۷۸۹';

/** The typed text as a number, or NaN when it is not one. Blank is NaN too, so callers can tell "nothing typed" from zero. */
export function parseAmount(text: string): number {
  let s = '';
  for (const ch of text.trim()) {
    const a = ARABIC_INDIC.indexOf(ch);
    const p = PERSIAN.indexOf(ch);
    if (a >= 0) s += String(a);
    else if (p >= 0) s += String(p);
    else if (ch === '٫') s += '.';   // Arabic decimal separator
    else if (ch === ',' || ch === '٬' || ch === ' ' || ch === ' ') continue;   // thousands separators
    else s += ch;
  }
  if (!/^-?\d+(\.\d+)?$/.test(s) && !/^-?\.\d+$/.test(s)) return Number.NaN;
  return Number(s);
}

/** Money typed by a person, in minor units (18.50 -> 1850); 0 when blank or not a number. */
export const toMinor = (text: string) => {
  const n = parseAmount(text);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};

/**
 * A quantity as people read it: no trailing zeros ("1", not "1.000"; "2.5" stays "2.5"), thousands grouped. Quantities are stored with
 * three decimals so kilos and litres work, but a piece count must never show them. Accepts the text the database sends too ("1.000").
 */
export function formatQty(n: number | string | null | undefined): string {
  if (n === null || n === undefined || n === '') return '';
  const v = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(v)) return String(n);
  return v.toLocaleString('en-US', { maximumFractionDigits: 3 });
}

/** True when something was typed that is not a number, so the form can say so instead of silently disabling its button. */
export const isBadAmount = (text: string) => text.trim() !== '' && !Number.isFinite(parseAmount(text));

/**
 * The rule of one number box (components/Fields.tsx AmountField): `min` (default 0; `above` makes it "more than min"), `max`, and at
 * most `decimals` digits after the point (default 2 for money; 3 for quantities).
 */
export type AmountRule = { min?: number; above?: boolean; max?: number; decimals?: number };

/**
 * What is wrong with a typed number, or null when it is fine (blank is fine: "required" is the form's own check). Every money and
 * quantity box reads its text through `parseAmount`, so "10", "1,500", "1500.50" and Arabic digits mean the same in every form
 * (Ben's live test, 25 Nov 2026: one box took "1,500" and another refused "10").
 */
export function amountProblem(text: string, rule: AmountRule = {}): null | 'number' | 'min' | 'above' | 'max' | 'decimals' {
  if (text.trim() === '') return null;
  const n = parseAmount(text);
  if (!Number.isFinite(n)) return 'number';
  const min = rule.min ?? 0;
  if (rule.above ? n <= min : n < min) return rule.above ? 'above' : 'min';
  if (rule.max !== undefined && n > rule.max) return 'max';
  const decimals = rule.decimals ?? 2;
  const point = String(n).split('.')[1] ?? '';
  if (point.length > decimals && !String(n).includes('e')) return 'decimals';
  return null;
}

/** Only what a number can contain: digits (Western and Arabic), separators, a point, and a minus sign when the box allows below 0. */
export const amountCharsOnly = (s: string, negative = false): string => s.replace(negative ? /[^0-9٠-٩۰-۹.,٫٬\s-]/g : /[^0-9٠-٩۰-۹.,٫٬\s]/g, '');
