import { describe, expect, it } from 'vitest';
import { checkPhone, limitPhoneDigits, readPhoneRegion } from './phone';

const ok = (s: string, region?: string) => checkPhone(s, region).ok;

describe('phone numbers (Ben, 25 Nov 2026: 10-15 digits, with +, 00 or 0)', () => {
  it('refuses +20 with 11 digits (Ben’s live test)', () => {
    expect(ok('+2015556487744')).toBe(false);
  });

  it('accepts Egyptian mobiles in every usual form', () => {
    for (const s of ['01001234567', '+201001234567', '00201001234567', '+20 100 123 4567', '010-0123-4567', '٠١٠٠١٢٣٤٥٦٧'])
      expect(ok(s), s).toBe(true);
  });

  it('accepts Egyptian landlines, Alexandria (03 + 7 = 9 digits) as the one exception to the 10 minimum', () => {
    for (const s of ['0227912345', '+20 2 2791 2345', '034871234', '+20 3 487 1234', '0403123456', '+20 82 312 3456'])
      expect(ok(s), s).toBe(true);
  });

  it('refuses Egyptian numbers of the wrong shape', () => {
    for (const s of ['0131234567', '010012345', '+20100123456789', '0123', '0711234567', '+20 2 279']) expect(ok(s), s).toBe(false);
  });

  it('a phone starts with +, 00 or 0', () => {
    for (const s of ['1201234567', '1001234567', '971501234567']) expect(ok(s), s).toBe(false);
  });

  it('international: + or 00, 10 to 15 digits', () => {
    for (const s of ['+971 4 555 0102', '+44 20 7946 0958', '+1 (212) 555-0100', '00966501234567', '+123456789012345'])
      expect(ok(s), s).toBe(true);
    for (const s of ['call me', '+971 12', '+0123456789', '+1234567890123456', '+971 4 555 01', '12345']) expect(ok(s), s).toBe(false);
  });

  it('a local number is read with the company region', () => {
    // Another region: 0 and 9 to 15 digits in all (Ben, 30 Nov: 9-digit landlines when the company is there).
    expect(ok('050 123 4567', 'AE')).toBe(true);
    expect(ok('0501234567', 'SA')).toBe(true);
    expect(ok('04 555 0102', 'AE')).toBe(true);
    expect(ok('04 555 010', 'AE')).toBe(false);
    expect(ok('0123456789012345', 'AE')).toBe(false);
    // An Egyptian mobile shape is only Egyptian in Egypt.
    expect(ok('01001234567', 'SA')).toBe(true);
    expect(ok('034871234', 'SA')).toBe(true);
    expect(ok('03487123', 'SA')).toBe(false);
    // No region (several countries): + or 00 only.
    expect(ok('01001234567', 'none')).toBe(false);
    expect(ok('+20 100 123 4567', 'none')).toBe(true);
  });

  it('empty is no phone', () => {
    expect(checkPhone('  ')).toEqual({ ok: true, value: null });
    expect(checkPhone('٠١٠٠١٢٣٤٥٦٧')).toEqual({ ok: true, value: '01001234567' });
  });

  it('the box stops at 15 digits; spaces and dashes do not count', () => {
    expect(limitPhoneDigits('0155564874444444444444')).toBe('015556487444444');
    expect(limitPhoneDigits('+20 100 123 4567 89 1')).toBe('+20 100 123 4567 89 1');
    expect(limitPhoneDigits('+201001234567891234')).toBe('+201001234567891');
    expect(limitPhoneDigits('010 0123 4567')).toBe('010 0123 4567');
  });

  it('reads the stored setting', () => {
    expect(readPhoneRegion(undefined)).toBe('EG');
    expect(readPhoneRegion('AE')).toBe('AE');
    expect(readPhoneRegion('none')).toBe('none');
    expect(readPhoneRegion('egypt')).toBe('EG');
  });
});
