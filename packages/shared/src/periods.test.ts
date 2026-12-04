import { describe, expect, it } from 'vitest';
import {
  COMMON_PERIOD_PRESETS,
  allTimeRange,
  MORE_PERIOD_PRESETS,
  PERIOD_PRESETS,
  addMonths,
  asAtDate,
  defaultWeekStart,
  periodRange,
  presetOfRange,
  readWeekStart,
  yearAround,
} from './periods';

const ctx = { today: '2026-03-15', weekStart: 6 as const }; // a Sunday

describe('period presets', () => {
  it('splits every preset into common or more, once', () => {
    const all = [...COMMON_PERIOD_PRESETS, ...MORE_PERIOD_PRESETS];
    expect(new Set(all).size).toBe(all.length);
    expect([...all].sort()).toEqual([...PERIOD_PRESETS].sort());
  });

  it('gives the same dates as the old report builder for its six presets', () => {
    expect(periodRange('this_month', ctx)).toEqual({ from: '2026-03-01', to: '2026-03-15' });
    expect(periodRange('last_month', ctx)).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(periodRange('last_month', { today: '2026-01-10' })).toEqual({ from: '2025-12-01', to: '2025-12-31' });
    expect(periodRange('last_30', ctx)).toEqual({ from: '2026-02-14', to: '2026-03-15' });
    expect(periodRange('last_90', ctx)).toEqual({ from: '2025-12-16', to: '2026-03-15' });
    expect(periodRange('last_12_months', ctx)).toEqual({ from: '2025-04-01', to: '2026-03-15' });
    expect(periodRange('this_year', ctx)).toEqual({ from: '2026-01-01', to: '2026-03-15' });
  });

  it('counts the short periods', () => {
    expect(periodRange('today', ctx)).toEqual({ from: '2026-03-15', to: '2026-03-15' });
    expect(periodRange('last_7', ctx)).toEqual({ from: '2026-03-09', to: '2026-03-15' });
    expect(periodRange('last_180', ctx)).toEqual({ from: '2025-09-17', to: '2026-03-15' });
    expect(periodRange('all', ctx)).toBeNull();
  });

  it('starts the week on the company day', () => {
    // 15 Mar 2026 is a Sunday.
    expect(periodRange('this_week', ctx)).toEqual({ from: '2026-03-14', to: '2026-03-15' }); // Saturday
    expect(periodRange('this_week', { ...ctx, weekStart: 0 })).toEqual({ from: '2026-03-15', to: '2026-03-15' });
    expect(periodRange('this_week', { ...ctx, weekStart: 1 })).toEqual({ from: '2026-03-09', to: '2026-03-15' });
    expect(periodRange('this_week', { ...ctx, weekStart: 1 }, true)).toEqual({ from: '2026-03-09', to: '2026-03-15' });
    expect(periodRange('this_week', ctx, true)).toEqual({ from: '2026-03-14', to: '2026-03-20' });
  });

  it('gives whole periods when asked (a VAT month)', () => {
    expect(periodRange('this_month', ctx, true)).toEqual({ from: '2026-03-01', to: '2026-03-31' });
    expect(periodRange('this_quarter', ctx, true)).toEqual({ from: '2026-01-01', to: '2026-03-31' });
    expect(periodRange('this_year', ctx, true)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });

  it('uses the calendar year without a fiscal year', () => {
    expect(periodRange('last_year', ctx)).toEqual({ from: '2025-01-01', to: '2025-12-31' });
    expect(periodRange('this_quarter', ctx)).toEqual({ from: '2026-01-01', to: '2026-03-15' });
    expect(periodRange('this_quarter', { today: '2026-11-02' })).toEqual({ from: '2026-10-01', to: '2026-11-02' });
  });

  it('follows the fiscal year when accounting has one', () => {
    const fiscalYears = [
      { startsOn: '2025-07-01', endsOn: '2026-06-30' },
      { startsOn: '2024-07-01', endsOn: '2025-06-30' },
    ];
    const f = { ...ctx, fiscalYears };
    expect(periodRange('this_year', f)).toEqual({ from: '2025-07-01', to: '2026-03-15' });
    expect(periodRange('last_year', f)).toEqual({ from: '2024-07-01', to: '2025-06-30' });
    expect(periodRange('this_quarter', f)).toEqual({ from: '2026-01-01', to: '2026-03-15' });
    expect(periodRange('this_quarter', { ...f, today: '2025-08-20' })).toEqual({ from: '2025-07-01', to: '2025-08-20' });
    // A year not opened yet repeats the latest one's pattern.
    expect(yearAround('2026-09-01', fiscalYears)).toEqual({ from: '2026-07-01', to: '2027-06-30', fiscal: true });
    expect(yearAround('2023-09-01', fiscalYears)).toEqual({ from: '2023-07-01', to: '2024-06-30', fiscal: true });
    expect(yearAround('2026-09-01')).toEqual({ from: '2026-01-01', to: '2026-12-31', fiscal: false });
  });

  it('finds the preset of a range, or none', () => {
    expect(presetOfRange({ from: '2026-03-01', to: '2026-03-15' }, ctx)).toBe('this_month');
    expect(presetOfRange(null, ctx)).toBe('all');
    expect(presetOfRange({ from: '2026-01-05', to: '2026-02-01' }, ctx)).toBeNull();
    expect(presetOfRange({ from: '2026-03-01', to: '2026-03-31' }, ctx, ['this_month'], true)).toBe('this_month');
  });

  it('gives "as at" dates', () => {
    expect(asAtDate('today', ctx)).toBe('2026-03-15');
    expect(asAtDate('last_month', ctx)).toBe('2026-02-28');
    expect(asAtDate('last_quarter', ctx)).toBe('2025-12-31');
    expect(asAtDate('last_year', ctx)).toBe('2025-12-31');
    expect(asAtDate('last_quarter', { today: '2026-05-02' })).toBe('2026-03-31');
  });

  it('keeps month ends inside the month', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-03-31', -1)).toBe('2024-02-29');
  });

  it('takes the week start from the country unless the company chose one', () => {
    expect(defaultWeekStart('EG')).toBe(6);
    expect(defaultWeekStart(undefined)).toBe(6);
    expect(defaultWeekStart('SA')).toBe(0);
    expect(defaultWeekStart('DE')).toBe(1);
    expect(readWeekStart(1, 'EG')).toBe(1);
    expect(readWeekStart(3, 'EG')).toBe(6);
    expect(readWeekStart(null, 'none')).toBe(1);
  });
});

describe('allTimeRange', () => {
  it('runs from the first activity date to today', () => {
    expect(allTimeRange('2025-03-04', '2026-12-04')).toEqual({ from: '2025-03-04', to: '2026-12-04' });
    expect(allTimeRange(null, '2026-12-04')).toEqual({ from: '2026-12-04', to: '2026-12-04' });
  });
});
