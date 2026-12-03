import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CASH_FLOW_AR } from './i18nCashFlow';

// Same rules as i18nAccounting.test.ts: placeholders survive, every text is Arabic, and every text is one the page uses.
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

describe('cash flow and changes in equity translations', () => {
  const entries = Object.entries(CASH_FLOW_AR);

  it('keeps every placeholder', () => {
    for (const [en, ar] of entries) expect(placeholders(ar), en).toBe(placeholders(en));
  });

  it('is actually Arabic', () => {
    for (const [en, ar] of entries) expect(/[؀-ۿ]/.test(ar), en).toBe(true);
  });

  it('holds only texts the page uses', () => {
    const page = readFileSync(join(__dirname, '../modules/accounting/CashFlowEquity.tsx'), 'utf8');
    for (const en of Object.keys(CASH_FLOW_AR)) expect(page.includes(`'${en}'`), en).toBe(true);
  });
});
