import { describe, expect, it } from 'vitest';
import { tidy } from './definition';

describe('tidy', () => {
  it('keeps a sort and a chart on shown columns', () => {
    const d = { source: 's', columns: ['item', 'qty'], sort: [{ column: 'qty', dir: 'desc' as const }], chart: { type: 'bar' as const, x: 'item', y: 'qty' } };
    expect(tidy(d)).toEqual(d);
  });

  it('drops a sort and a chart on columns no longer shown', () => {
    const d = { source: 's', columns: ['item'], sort: [{ column: 'qty', dir: 'desc' as const }], chart: { type: 'bar' as const, x: 'item', y: 'qty' } };
    expect(tidy(d)).toEqual({ source: 's', columns: ['item'], sort: [], chart: null });
  });

  it('a grouped report shows its groups and totals only', () => {
    const d = {
      source: 's',
      columns: ['item', 'qty'],
      groupBy: ['item'],
      totals: [{ column: 'qty', fn: 'sum' as const }],
      sort: [{ column: 'sum_qty', dir: 'desc' as const }, { column: 'qty', dir: 'asc' as const }],
    };
    const t = tidy(d);
    expect(t.columns).toEqual([]);
    expect(t.sort).toEqual([{ column: 'sum_qty', dir: 'desc' }]);
  });
});

describe('period choices', () => {
  it('turns a choice into dates', async () => {
    const { presetPeriod } = await import('./definition');
    // The choice is kept with the dates, so a saved report can work its dates out again later (Job 3).
    expect(presetPeriod('this_month', '2026-03-15')).toEqual({ from: '2026-03-01', to: '2026-03-15', preset: 'this_month' });
    expect(presetPeriod('last_month', '2026-03-15')).toEqual({ from: '2026-02-01', to: '2026-02-28', preset: 'last_month' });
    expect(presetPeriod('last_month', '2026-01-10')).toEqual({ from: '2025-12-01', to: '2025-12-31', preset: 'last_month' });
    expect(presetPeriod('last_30', '2026-03-15')).toEqual({ from: '2026-02-14', to: '2026-03-15', preset: 'last_30' });
    expect(presetPeriod('this_year', '2026-03-15')).toEqual({ from: '2026-01-01', to: '2026-03-15', preset: 'this_year' });
    expect(presetPeriod('last_90', '2026-03-15')).toEqual({ from: '2025-12-16', to: '2026-03-15', preset: 'last_90' });
    expect(presetPeriod('last_12_months', '2026-03-15')).toEqual({ from: '2025-04-01', to: '2026-03-15', preset: 'last_12_months' });
  });

  it('opens a saved "This month" on this month, and runs without the choice', async () => {
    const { withCurrentPeriod, withoutPreset } = await import('@erp/shared');
    const saved = { source: 'sales_lines', columns: ['customer'], period: { from: '2026-01-01', to: '2026-01-20', preset: 'this_month' as const } };
    const now = withCurrentPeriod(saved, { today: '2026-03-15' });
    expect(now.period).toEqual({ from: '2026-03-01', to: '2026-03-15', preset: 'this_month' });
    expect(withoutPreset(now).period).toEqual({ from: '2026-03-01', to: '2026-03-15' });
    // Dates picked by hand stay as they are.
    const fixed = { ...saved, period: { from: '2026-01-01', to: '2026-01-20' } };
    expect(withCurrentPeriod(fixed, { today: '2026-03-15' })).toBe(fixed);
  });

  it('reads the choice a report keeps, or matches older reports by their dates', async () => {
    const { periodChoice } = await import('./sentence');
    const base = { source: 'sales_lines', columns: ['customer'] };
    expect(periodChoice({ ...base, period: { from: '2026-03-09', to: '2026-03-15', preset: 'last_7' } }, '2026-03-15')).toBe('last_7');
    expect(periodChoice({ ...base, period: { from: '2025-09-17', to: '2026-03-15' } }, '2026-03-15')).toBe('last_180');
  });
});
