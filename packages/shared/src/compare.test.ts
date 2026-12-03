import { describe, expect, it } from 'vitest';
import { changePercent, monthsOfYear, previousPeriod } from './accounting';

describe('previous period', () => {
  it('whole months give the months just before', () => {
    expect(previousPeriod('2027-03-01', '2027-03-31')).toEqual({ from: '2027-02-01', to: '2027-02-28' });
    expect(previousPeriod('2027-04-01', '2027-06-30')).toEqual({ from: '2027-01-01', to: '2027-03-31' });
    expect(previousPeriod('2027-01-01', '2027-12-31')).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    expect(previousPeriod('2028-03-01', '2028-03-31')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  });
  it('other periods give the same number of days just before', () => {
    expect(previousPeriod('2027-03-10', '2027-03-16')).toEqual({ from: '2027-03-03', to: '2027-03-09' });
    expect(previousPeriod('2027-03-01', '2027-03-15')).toEqual({ from: '2027-02-14', to: '2027-02-28' });
  });
});

describe('change percent', () => {
  it('as a share of the earlier amount, one decimal', () => {
    expect(changePercent(150, 100)).toBe(50);
    expect(changePercent(50, 100)).toBe(-50);
    expect(changePercent(-50, -100)).toBe(50); // a loss halved is an improvement
    expect(changePercent(1, 3)).toBe(-66.7);
    expect(changePercent(10, 0)).toBeNull();
  });
});

describe('months of a year', () => {
  it('twelve months with their last day', () => {
    const m = monthsOfYear(2028);
    expect(m).toHaveLength(12);
    expect(m[1]).toEqual({ month: '2028-02', from: '2028-02-01', to: '2028-02-29' });
    expect(m[11]?.to).toBe('2028-12-31');
  });
});
