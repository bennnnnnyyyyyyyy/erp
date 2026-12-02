// Barcode matching for scanning (fix 2 Dec 2026, Ben on live: "not working although the barcode matches"). A product number printed as
// a UPC-A or EAN barcode carries a check digit at the end, and some cameras read a 12-digit UPC-A as a 13-digit EAN with a leading 0.
// So an item saved as 12344455554 is read as 123444555544 (its check digit 4) or 0123444555544. These helpers list the forms one
// scanned code can stand for; the exact text always comes first, so an exact match wins.

const DIGITS = /^[0-9]+$/;

/** True when the last digit is the GS1 check digit of the others (EAN-8, UPC-A, EAN-13, GTIN-14). */
export function hasGtinCheckDigit(code: string): boolean {
  if (!DIGITS.test(code) || ![8, 12, 13, 14].includes(code.length)) return false;
  const body = code.slice(0, -1);
  let sum = 0;
  // weights 3, 1, 3, ... from the digit next to the check digit
  for (let i = 0; i < body.length; i++) sum += Number(body[body.length - 1 - i]) * (i % 2 === 0 ? 3 : 1);
  return (10 - (sum % 10)) % 10 === Number(code[code.length - 1]);
}

/** The forms a scanned code can stand for, the exact text first. Only digit codes get more than one form. */
export function barcodeForms(scanned: string): string[] {
  const code = scanned.trim();
  const forms = [code];
  if (!DIGITS.test(code)) return forms;
  const add = (f: string) => {
    if (f.length >= 6 && !forms.includes(f)) forms.push(f);
  };
  const stripped = code.replace(/^0+/, '');
  add(stripped);
  for (const f of [code, stripped]) {
    if (!hasGtinCheckDigit(f)) continue;
    // with leading zeros (UPC-A saved as EAN-13 or GTIN-14), and without the check digit (the product number as typed)
    for (const len of [12, 13, 14]) if (f.length < len) add(f.padStart(len, '0'));
    add(f.slice(0, -1));
  }
  return forms;
}

/** The best match for a scanned code: an exact match first, then the first other form that matches. */
export function matchBarcode<T>(scanned: string, items: readonly T[], barcodeOf: (item: T) => string | null | undefined): T | undefined {
  for (const form of barcodeForms(scanned)) {
    const hit = items.find((it) => barcodeOf(it) === form);
    if (hit) return hit;
  }
  return undefined;
}
