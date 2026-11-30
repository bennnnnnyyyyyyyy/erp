import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LAB2_SCREENS, partLabel } from './parts';

// Design Lab 2: a comment is stored against a part's name, so the names in parts.ts and the names on the screens must match exactly.
// part('x') is a fixed name; part(`x.${...}`) is a family of names, listed as 'x.*'.
const usedIn = (file: string): string[] =>
  [...readFileSync(join(__dirname, '..', file), 'utf8').matchAll(/\bpart\(\s*(?:'([^']+)'|`([^`$]+)(\$\{)?[^`]*`)\s*\)/g)].map((m) =>
    m[1] ?? `${m[2]}${m[3] ? '*' : ''}`,
  );

describe('Design Lab 2 parts', () => {
  for (const screen of LAB2_SCREENS) {
    const used = new Set(screen.files.flatMap(usedIn));
    const listed = screen.parts.map((p) => p.id);
    it(`${screen.key}: every listed part is on the screen`, () => {
      expect(listed.filter((id) => !used.has(id))).toEqual([]);
    });
    it(`${screen.key}: every part on the screen is listed`, () => {
      expect([...used].filter((id) => !listed.includes(id))).toEqual([]);
    });
    it(`${screen.key}: no name is listed twice`, () => {
      expect(new Set(listed).size).toBe(listed.length);
    });
  }
  it('screen keys are unique and every screen has versions', () => {
    expect(new Set(LAB2_SCREENS.map((s) => s.key)).size).toBe(LAB2_SCREENS.length);
    for (const s of LAB2_SCREENS) expect(s.versions.length).toBeGreaterThan(1);
  });
  it('names a family member by its family', () => {
    const s = LAB2_SCREENS.find((x) => x.key === 'rbuild');
    expect(s && partLabel(s, 'rbuild.table.col.customer')).toBe('Table column: customer');
  });
  it('the report screens open on their own page', () => {
    const at = (p: string) => LAB2_SCREENS.find((s) => s.match.test(p))?.key;
    expect([at('/reports'), at('/reports/new'), at('/reports/demo-report-r1'), at('/reports/forecast'), at('/reports/schedules')]).toEqual(['rlib', 'rbuild', 'rbuild', 'rfc', undefined]);
  });
});
