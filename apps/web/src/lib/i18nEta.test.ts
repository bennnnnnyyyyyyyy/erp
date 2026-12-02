import { describe, expect, it } from 'vitest';
import { ETA_AR } from './i18nEta';

// Same rules as i18nScreens.test.ts: placeholders must survive translation and every text must be Arabic.
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

describe('Tax Authority sending translations', () => {
  const entries = Object.entries(ETA_AR);

  it('keeps every placeholder', () => {
    for (const [en, ar] of entries) expect(placeholders(ar), en).toBe(placeholders(en));
  });

  it('is actually Arabic', () => {
    for (const [en, ar] of entries) expect(/[؀-ۿ]/.test(ar), en).toBe(true);
  });
});
