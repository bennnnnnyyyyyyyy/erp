import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LAB2_AR } from './l10n';
import { LAB2_SCREENS } from './parts';

// The Lab panel's words in Arabic (Ben, 1 Dec 2026): every L('…') text in the Lab files has its Arabic, and keeps its {places}.
const FILES = ['Lab2.tsx', 'Edit.tsx', 'Walk.tsx'];
const places = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

describe('Lab 2 panel in Arabic', () => {
  it('has Arabic for every panel text', () => {
    const missing: string[] = [];
    for (const f of FILES) {
      const src = readFileSync(join(__dirname, f), 'utf8');
      for (const m of src.matchAll(/\bL\('((?:[^'\\]|\\.)*)'/g)) if (!((m[1] as string) in LAB2_AR)) missing.push(`${f}: ${m[1]}`);
    }
    // The "can't mix" reasons come from parts.ts through L(screen.noMix).
    for (const s of LAB2_SCREENS) if (s.noMix && !(s.noMix in LAB2_AR)) missing.push(`parts.ts ${s.key}: ${s.noMix}`);
    expect(missing).toEqual([]);
  });
  it('is Arabic and keeps every place', () => {
    for (const [en, ar] of Object.entries(LAB2_AR)) {
      if (/^[\s\d()]+$|^Phone|^\(/.test(en)) continue;
      expect(/[؀-ۿ]/.test(ar), en).toBe(true);
      expect(places(ar), en).toBe(places(en));
    }
  });
});
