import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COMPARE_AR } from './i18nCompare';

// Same rules as i18nCashFlow.test.ts.
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

describe('comparison translations', () => {
  const entries = Object.entries(COMPARE_AR);

  it('keeps every placeholder', () => {
    for (const [en, ar] of entries) expect(placeholders(ar), en).toBe(placeholders(en));
  });

  it('is actually Arabic', () => {
    for (const [en, ar] of entries) expect(/[؀-ۿ]/.test(ar), en).toBe(true);
  });

  it('holds only texts the pages use', () => {
    const pages = ['../modules/accounting/IncomeByMonth.tsx', '../modules/accounting/Statements.tsx']
      .map((p) => readFileSync(join(__dirname, p), 'utf8'))
      .join('\n');
    for (const en of Object.keys(COMPARE_AR)) expect(pages.includes(`'${en}'`), en).toBe(true);
  });
});
