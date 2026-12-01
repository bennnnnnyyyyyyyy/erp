import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AS_AT_LABELS, PERIOD_PRESET_LABELS } from '@erp/shared';
import { describe, expect, it } from 'vitest';
import { PERIODS_AR } from './i18nPeriods';

// Job 3: every text of the period pickers and the week start has Arabic, and this table never changes another feature's Arabic.
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
const stringsIn = (file: string) =>
  [...readFileSync(join(__dirname, file), 'utf8').matchAll(/\btrf?\('((?:[^'\\]|\\.)*)'/g)].map((m) => (m[1] ?? '').replace(/\\'/g, "'"));

async function otherTables(): Promise<Record<string, string>[]> {
  const mods = await Promise.all([
    import('./i18nNav'), import('./i18nScreens'), import('./i18nAudit'), import('./i18nErrors'), import('./i18nUxAudit'),
    import('./i18nDecisions'), import('./i18nMasterData'), import('./i18nPeople'), import('./i18nPrinting'), import('./i18nScanning'),
    import('./i18nReports'),
  ]);
  return mods.flatMap((m) => Object.values(m).filter((t): t is Record<string, string> => !!t && typeof t === 'object'));
}

describe('period picker translations', () => {
  it('is Arabic and keeps every placeholder', () => {
    for (const [en, ar] of Object.entries(PERIODS_AR)) {
      expect(/[؀-ۿ]/.test(ar), en).toBe(true);
      expect(placeholders(ar), en).toBe(placeholders(en));
    }
  });

  it('does not redefine a text another table already translates', async () => {
    const others = await otherTables();
    for (const en of Object.keys(PERIODS_AR)) expect(others.some((t) => en in t), en).toBe(false);
  });

  it('covers every preset, the picker and the week start', async () => {
    const known = new Set([...Object.keys(PERIODS_AR), ...(await otherTables()).flatMap((t) => Object.keys(t))]);
    const texts = [
      ...Object.values(PERIOD_PRESET_LABELS),
      ...Object.values(AS_AT_LABELS),
      ...stringsIn('../components/PeriodPicker.tsx'),
      ...stringsIn('../modules/core/settings/WeekStartCard.tsx'),
      'Saturday', 'Sunday', 'Monday',
    ];
    for (const en of texts) expect(known.has(en), en).toBe(true);
  });
});
