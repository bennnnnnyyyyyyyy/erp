import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACCOUNTING_AR } from './i18nAccounting';

// Same rules as i18nEta.test.ts: placeholders survive, every text is Arabic, and every text the credit-note form adds is here.
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

describe('accounting suite translations', () => {
  const entries = Object.entries(ACCOUNTING_AR);

  it('keeps every placeholder', () => {
    for (const [en, ar] of entries) expect(placeholders(ar), en).toBe(placeholders(en));
  });

  it('is actually Arabic', () => {
    for (const [en, ar] of entries) expect(/[؀-ۿ]/.test(ar), en).toBe(true);
  });

  it('holds only texts the screens use (credit-note form, supplier bill form, withholding tax, Central Bank rates)', () => {
    const screens = [
      '../modules/sales/InvoiceNotes.tsx',
      '../modules/purchasing/SupplierInvoices.tsx',
      '../modules/finance/Wht.tsx',
      '../modules/purchasing/BillWht.tsx',
      '../modules/finance/Finance.tsx',
      '../modules/trade/common.tsx',
      '../modules/core/settings/CbeRates.tsx',
      '../modules/core/settings/IntegrationsSettings.tsx',
    ]
      .map((f) => readFileSync(join(__dirname, f), 'utf8'))
      .join(' ');
    for (const en of Object.keys(ACCOUNTING_AR)) expect(screens.includes(`'${en}'`) || screens.includes(`"${en}"`), en).toBe(true);
  });
});
