import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AGEING_AR } from './i18nAgeing';

// Same rules as i18nCashFlow.test.ts.
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

describe('ageing translations', () => {
  const entries = Object.entries(AGEING_AR);

  it('keeps every placeholder', () => {
    for (const [en, ar] of entries) expect(placeholders(ar), en).toBe(placeholders(en));
  });

  it('is actually Arabic', () => {
    for (const [en, ar] of entries) expect(/[؀-ۿ]/.test(ar), en).toBe(true);
  });

  it('holds only texts the page uses', () => {
    const page = readFileSync(join(__dirname, '../modules/finance/Ageing.tsx'), 'utf8');
    for (const en of Object.keys(AGEING_AR)) expect(page.includes(`'${en}'`), en).toBe(true);
  });
});
