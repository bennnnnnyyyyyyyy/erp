import { describe, expect, it } from 'vitest';
import { barcodeForms, hasGtinCheckDigit, matchBarcode } from './barcodes';

describe('barcode matching', () => {
  it('knows a GS1 check digit', () => {
    expect(hasGtinCheckDigit('123444555544')).toBe(true); // UPC-A of 12344455554 (the live case, 2 Dec 2026)
    expect(hasGtinCheckDigit('0123444555544')).toBe(true); // the same as EAN-13
    expect(hasGtinCheckDigit('6221234567890')).toBe(false);
    expect(hasGtinCheckDigit('12344455554')).toBe(false); // 11 digits: no symbology
    expect(hasGtinCheckDigit('ABC')).toBe(false);
  });

  it('lists the exact text first', () => {
    expect(barcodeForms(' 123444555544 ')[0]).toBe('123444555544');
    expect(barcodeForms('ABC-123')).toEqual(['ABC-123']);
  });

  it('finds an item saved without its check digit or with other leading zeros', () => {
    const items = [
      { id: 'b500', barcode: '12344455554' },
      { id: 'ean', barcode: '0012345678905' },
      { id: 'none', barcode: null },
    ];
    const of = (i: (typeof items)[number]) => i.barcode;
    expect(matchBarcode('123444555544', items, of)?.id).toBe('b500');
    expect(matchBarcode('0123444555544', items, of)?.id).toBe('b500');
    expect(matchBarcode('012345678905', items, of)?.id).toBe('ean');
    expect(matchBarcode('12345678905', items, of)).toBeUndefined(); // no check digit: not a GTIN, no guess
    expect(matchBarcode('999', items, of)).toBeUndefined();
  });

  it('prefers an exact match over another form', () => {
    const items = [
      { id: 'short', barcode: '12344455554' },
      { id: 'exact', barcode: '123444555544' },
    ];
    expect(matchBarcode('123444555544', items, (i) => i.barcode)?.id).toBe('exact');
  });
});
