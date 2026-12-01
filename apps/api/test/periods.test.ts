import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import app from '../src/index';
import { todayInZone } from '../src/lib/periodContext';

// Job 3: date presets (sql/121, tested in sql/tests/118). These tests cover the API layer in front of it.

const env = { APP_ENV: 'test', ALLOWED_ORIGINS: 'http://localhost:5173' };
const org = readFileSync(join(__dirname, '../src/modules/core/org.ts'), 'utf8');
const core = readFileSync(join(__dirname, '../src/modules/core/routes.ts'), 'utf8');
const reports = readFileSync(join(__dirname, '../src/modules/reports/routes.ts'), 'utf8');
const between = (s: string, from: string, to: string) => s.slice(s.indexOf(from), s.indexOf(to, s.indexOf(from) + from.length));

describe('week start', () => {
  it('needs a signed-in user', async () => {
    const res = await app.request('/v1/core/org/week-start', { method: 'PUT' }, env);
    expect(res.status).toBe(401);
  });
  it('is owners and admins only, takes Saturday, Sunday or Monday, and saves through the audited database function', () => {
    const route = between(org, "orgRoutes.put('/week-start'", 'orgRoutes.');
    expect(route).toContain("requirePermission('core.org.manage')");
    expect(route).toContain('day !== 0 && day !== 1 && day !== 6');
    expect(route).toContain("'core_set_week_start'");
    expect(route).not.toMatch(/\.(insert|update|upsert|delete)\(/);
  });
  it('reaches the session with the fiscal years, which never break it', () => {
    expect(core).toContain('weekStart: tenant.weekStart');
    expect(core).toContain('fiscalYears,');
    const lib = readFileSync(join(__dirname, '../src/lib/periodContext.ts'), 'utf8');
    expect(lib).toContain("'core_fiscal_year_dates'");
    expect(lib.match(/catch/g)?.length).toBeGreaterThanOrEqual(2);
  });
  it('works out today in the company time zone', () => {
    // 22:30 UTC on 31 Dec is already 1 Jan in Cairo (UTC+2).
    const t = new Date('2026-12-31T22:30:00Z');
    expect(todayInZone('Africa/Cairo', t)).toBe('2027-01-01');
    expect(todayInZone('UTC', t)).toBe('2026-12-31');
    expect(todayInZone('Not/AZone', t)).toBe('2026-12-31');
  });
});

describe('a saved report keeps its period choice', () => {
  it('runs without the choice, and works out a saved choice for today', () => {
    expect(between(reports, "reportsRoutes.post('/run'", 'reportsRoutes.')).toContain('withoutPreset(definitionFrom(body.definition))');
    const saved = between(reports, "reportsRoutes.post('/saved/:id/run'", 'function saveArgs');
    expect(saved).toContain('withCurrentPeriod(definition, await periodContextOf(c))');
    expect(saved).toContain('p_definition: withoutPreset(definition)');
  });
  it('saves without the choice only when a database before sql/121 refuses it as not valid', () => {
    const fn = between(reports, 'async function saveReport', "reportsRoutes.post('/saved'");
    expect(fn).toContain("err.code !== 'invalid_input'");
    expect(fn).toContain('withoutPreset(args.p_definition)');
  });
});
