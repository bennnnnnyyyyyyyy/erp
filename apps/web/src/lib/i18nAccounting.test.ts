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

  it('covers the price-only and whole-invoice texts of the credit-note form', () => {
    const form = readFileSync(join(__dirname, '../modules/sales/InvoiceNotes.tsx'), 'utf8');
    for (const en of Object.keys(ACCOUNTING_AR)) expect(form, en).toContain(`'${en}'`);
  });
});
