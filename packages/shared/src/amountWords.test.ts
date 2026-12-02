import { describe, expect, it } from 'vitest';
import { amountInWords, numberWordsAr, numberWordsEn } from './amountWords';

describe('numbers in words', () => {
  it('writes English', () => {
    expect(numberWordsEn(0)).toBe('zero');
    expect(numberWordsEn(15)).toBe('fifteen');
    expect(numberWordsEn(40)).toBe('forty');
    expect(numberWordsEn(1234)).toBe('one thousand two hundred thirty-four');
    expect(numberWordsEn(2_000_005)).toBe('two million five');
    expect(numberWordsEn(100_000)).toBe('one hundred thousand');
  });

  it('writes Arabic', () => {
    expect(numberWordsAr(0)).toBe('صفر');
    expect(numberWordsAr(21)).toBe('واحد وعشرون');
    expect(numberWordsAr(50)).toBe('خمسون');
    expect(numberWordsAr(1234)).toBe('ألف ومائتان وأربعة وثلاثون');
    expect(numberWordsAr(2000)).toBe('ألفان');
    expect(numberWordsAr(3000)).toBe('ثلاثة آلاف');
    expect(numberWordsAr(11_000)).toBe('أحد عشر ألف');
    expect(numberWordsAr(1_000_001)).toBe('مليون وواحد');
    expect(numberWordsAr(305)).toBe('ثلاثمائة وخمسة');
  });
});

describe('amounts in words', () => {
  it('writes EGP in both languages', () => {
    expect(amountInWords(123450, 'EGP', 'en')).toBe('One thousand two hundred thirty-four Egyptian pounds and fifty piastres only');
    expect(amountInWords(123450, 'EGP', 'ar')).toBe('فقط ألف ومائتان وأربعة وثلاثون جنيه مصري وخمسون قرش لا غير');
    expect(amountInWords(100, 'EGP', 'en')).toBe('One Egyptian pound only');
    expect(amountInWords(75, 'EGP', 'en')).toBe('Zero Egyptian pounds and seventy-five piastres only');
    expect(amountInWords(100, 'EGP', 'both')).toBe('فقط واحد جنيه مصري لا غير / One Egyptian pound only');
  });

  it('uses the currency code when it has no names, and its own number of decimals', () => {
    expect(amountInWords(1250, 'XYZ', 'en')).toBe('Twelve XYZ and 50/100 only');
    expect(amountInWords(1500, 'KWD', 'en')).toBe('Fifteen Kuwaiti dinars only'); // the app's decimals for the currency (money.ts)
  });
});
