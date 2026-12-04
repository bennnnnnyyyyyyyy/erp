import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SALESPERSON_AR } from './i18nSalesperson';

// Same rules as i18nMargin.test.ts.
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

describe('salesperson translations', () => {
  const entries = Object.entries(SALESPERSON_AR);

  it('keeps every placeholder', () => {
    for (const [en, ar] of entries) expect(placeholders(ar), en).toBe(placeholders(en));
  });

  it('is actually Arabic', () => {
    for (const [en, ar] of entries) expect(/[؀-ۿ]/.test(ar), en).toBe(true);
  });

  it('holds only texts the pages use', () => {
    const pages = ['../modules/finance/SalesBySalesperson.tsx', '../modules/core/settings/UsersSettings.tsx', '../modules/sales/SalesDemo.tsx']
      .map((p) => readFileSync(join(__dirname, p), 'utf8'))
      .join('\n');
    for (const en of Object.keys(SALESPERSON_AR)) expect(pages.includes(`'${en}'`) || pages.includes(`"${en}"`) || pages.includes(en.replace(/'/g, "\\'")), en).toBe(true);
  });
});
