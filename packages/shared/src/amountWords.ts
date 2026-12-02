import { minorUnitsFor } from './money';

// An amount in words for {total_in_words} in Word templates (Word templates follow-up; Ben's queue, 2 Dec 2026). Egyptian invoices
// write the total in words as "فقط ... لا غير" ("only ... no more"). English: "One thousand two hundred thirty-four Egyptian pounds and
// fifty piastres only". The Arabic uses the plain form common on Egyptian invoices (no case endings, e.g. "جنيه مصري", "قرش"); the
// wording is a draft for Ben's Arabic review. A currency without names here is written with its code.

type Names = { en: [string, string, string, string]; ar: [string, string] };
/** Major unit (one, many) and minor unit (one, many) in English; major and minor unit in Arabic. */
const CURRENCY_NAMES: Record<string, Names> = {
  EGP: { en: ['Egyptian pound', 'Egyptian pounds', 'piastre', 'piastres'], ar: ['جنيه مصري', 'قرش'] },
  USD: { en: ['US dollar', 'US dollars', 'cent', 'cents'], ar: ['دولار أمريكي', 'سنت'] },
  EUR: { en: ['euro', 'euros', 'cent', 'cents'], ar: ['يورو', 'سنت'] },
  GBP: { en: ['pound sterling', 'pounds sterling', 'penny', 'pence'], ar: ['جنيه إسترليني', 'بنس'] },
  SAR: { en: ['Saudi riyal', 'Saudi riyals', 'halala', 'halalas'], ar: ['ريال سعودي', 'هللة'] },
  AED: { en: ['UAE dirham', 'UAE dirhams', 'fils', 'fils'], ar: ['درهم إماراتي', 'فلس'] },
  KWD: { en: ['Kuwaiti dinar', 'Kuwaiti dinars', 'fils', 'fils'], ar: ['دينار كويتي', 'فلس'] },
};

// ---------------------------------------------------------------- English

const EN_ONES = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const EN_SCALES = ['', 'thousand', 'million', 'billion', 'trillion'];

function enBelow1000(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const rest = r === 0 ? '' : r < 20 ? EN_ONES[r] : `${EN_TENS[Math.floor(r / 10)]}${r % 10 ? `-${EN_ONES[r % 10]}` : ''}`;
  return [h ? `${EN_ONES[h]} hundred` : '', rest].filter(Boolean).join(' ');
}

/** A whole number in English words: 1234 → "one thousand two hundred thirty-four". */
export function numberWordsEn(n: number): string {
  const v = Math.floor(Math.abs(n));
  if (v === 0) return EN_ONES[0] as string;
  const parts: string[] = [];
  let rest = v;
  for (let s = 0; rest > 0 && s < EN_SCALES.length; s++) {
    const g = rest % 1000;
    if (g) parts.unshift([enBelow1000(g), EN_SCALES[s]].filter(Boolean).join(' '));
    rest = Math.floor(rest / 1000);
  }
  return parts.join(' ');
}

// ---------------------------------------------------------------- Arabic

const AR_ONES = [
  'صفر',
  'واحد',
  'اثنان',
  'ثلاثة',
  'أربعة',
  'خمسة',
  'ستة',
  'سبعة',
  'ثمانية',
  'تسعة',
  'عشرة',
  'أحد عشر',
  'اثنا عشر',
  'ثلاثة عشر',
  'أربعة عشر',
  'خمسة عشر',
  'ستة عشر',
  'سبعة عشر',
  'ثمانية عشر',
  'تسعة عشر',
];
const AR_TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const AR_HUNDREDS = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
/** One, two, and three to ten of each scale; eleven and more use the first form ("أحد عشر ألف"). */
const AR_SCALES: [string, string, string][] = [
  ['', '', ''],
  ['ألف', 'ألفان', 'آلاف'],
  ['مليون', 'مليونان', 'ملايين'],
  ['مليار', 'ملياران', 'مليارات'],
  ['تريليون', 'تريليونان', 'تريليونات'],
];
const AND = ' و';

function arBelow1000(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const rest = r === 0 ? '' : r < 20 ? AR_ONES[r] : r % 10 ? `${AR_ONES[r % 10]}${AND}${AR_TENS[Math.floor(r / 10)]}` : AR_TENS[r / 10];
  return [h ? AR_HUNDREDS[h] : '', rest].filter(Boolean).join(AND);
}

/** A whole number in Arabic words: 1234 → "ألف ومائتان وأربعة وثلاثون". */
export function numberWordsAr(n: number): string {
  const v = Math.floor(Math.abs(n));
  if (v === 0) return AR_ONES[0] as string;
  const parts: string[] = [];
  let rest = v;
  for (let s = 0; rest > 0 && s < AR_SCALES.length; s++) {
    const g = rest % 1000;
    const [one, two, few] = AR_SCALES[s] as [string, string, string];
    if (g) {
      if (s === 0) parts.unshift(arBelow1000(g));
      else if (g === 1) parts.unshift(one);
      else if (g === 2) parts.unshift(two);
      else if (g <= 10) parts.unshift(`${arBelow1000(g)} ${few}`);
      else parts.unshift(`${arBelow1000(g)} ${one}`);
    }
    rest = Math.floor(rest / 1000);
  }
  return parts.join(AND);
}

// ---------------------------------------------------------------- an amount

/** An amount in minor units, in words, with the currency's names: "... only" in English, "فقط ... لا غير" in Arabic. */
export function amountInWords(minor: number, currency: string, language: 'ar' | 'en' | 'both'): string {
  const dp = minorUnitsFor(currency);
  const abs = Math.abs(Math.round(minor));
  const major = Math.floor(abs / 10 ** dp);
  const sub = abs % 10 ** dp;
  const names = CURRENCY_NAMES[currency.toUpperCase()];

  const en = () => {
    const unit = names ? (major === 1 ? names.en[0] : names.en[1]) : currency.toUpperCase();
    let s = `${numberWordsEn(major)} ${unit}`;
    if (sub) s += names ? ` and ${numberWordsEn(sub)} ${sub === 1 ? names.en[2] : names.en[3]}` : ` and ${sub}/${10 ** dp}`;
    return `${s.charAt(0).toUpperCase()}${s.slice(1)} only`;
  };
  const ar = () => {
    let s = `فقط ${numberWordsAr(major)} ${names ? names.ar[0] : currency.toUpperCase()}`;
    if (sub) s += names ? `${AND}${numberWordsAr(sub)} ${names.ar[1]}` : `${AND}${sub}/${10 ** dp}`;
    return `${s} لا غير`;
  };
  return language === 'ar' ? ar() : language === 'en' ? en() : `${ar()} / ${en()}`;
}
