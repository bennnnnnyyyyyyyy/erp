import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LAB2_SCREENS, SINGLE, partLabel, screensFor } from './parts';
import { ONLY_D } from '../bx/picks';

// Design Lab 2: a comment is stored against a part's name, so the names in parts.ts and the names on the screens must match exactly.
// part('x') is a fixed name; part(`x.${...}`) is a family of names, listed as 'x.*'. A file that holds two Lab screens (the frame: menu
// and phone menu) names each part with its screen: fpart('phone', 'x').
const usedIn = (file: string, screen: string): string[] => {
  const src = readFileSync(join(__dirname, '..', file), 'utf8');
  const own = [...src.matchAll(/\bpart\(\s*(?:'([^']+)'|`([^`$]+)(\$\{)?[^`]*`)\s*\)/g)].map((m) => m[1] ?? `${m[2]}${m[3] ? '*' : ''}`);
  // part(cond ? 'a' : 'b'): both names count.
  const either = [...src.matchAll(/\bpart\([^()'`]*\?\s*'([^']+)'\s*:\s*'([^']+)'\s*\)/g)].flatMap((m) => [m[1] as string, m[2] as string]);
  const named = [...src.matchAll(/\bfpart\(\s*'([^']+)',\s*'([^']+)'\s*\)/g)].filter((m) => m[1] === screen).map((m) => m[2] as string);
  return [...own, ...either, ...named];
};

describe('Design Lab 2 parts', () => {
  for (const screen of LAB2_SCREENS) {
    const used = new Set(screen.files.flatMap((f) => usedIn(f, screen.key)));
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
    // Screens Ben kept to D alone (ONLY_D) have one version; every other screen has a choice.
    for (const s of LAB2_SCREENS) expect(s.versions.length).toBeGreaterThan(ONLY_D.has(s.key) || SINGLE.has(s.key) ? 0 : 1);
    // Kept to D (A-C nuked): D first, then only the new versions.
    for (const k of ONLY_D) { const v = LAB2_SCREENS.find((s) => s.key === k)?.versions.map((x) => x.value) ?? []; expect(v[0]).toBe('D'); expect(v.some((x) => ['A', 'B', 'C'].includes(x))).toBe(false); }
  });
  it('names a family member by its family', () => {
    const s = LAB2_SCREENS.find((x) => x.key === 'rbuild');
    expect(s && partLabel(s, 'rbuild.table.col.customer')).toBe('Table column: customer');
  });
  it('each page opens its own screen first, then the menus', () => {
    const at = (p: string, q = '') => screensFor(p, q).map((s) => s.key).join(' ');
    expect(at('/reports')).toBe('rlib frame phone');
    expect(at('/reports/new')).toBe('rbuild frame phone');
    expect(at('/reports/demo-report-r1')).toBe('rbuild frame phone');
    expect(at('/reports/forecast')).toBe('rfc frame phone');
    expect(at('/reports/schedules')).toBe('schedules frame phone'); // a page-kit screen since 1 Dec 2026
    expect(at('/')).toBe('home frame phone');
    expect(at('/sales/empty-preview')).toBe('empty frame phone');
    expect(at('/inventory/approvals')).toBe('approvals frame phone');
    expect(at('/sales/orders')).toBe('list frame phone');
    expect(at('/sales/orders/new')).toBe('form frame phone');
    expect(at('/sales/orders/o1')).toBe('doc confirm frame phone');
    expect(at('/', '?preview=sign-in')).toBe('signin');
    expect(at('/', '?preview=create-company&lab2frame=1')).toBe('createco');
  });
});
