import { describe, expect, it } from 'vitest';
import { niceTicks, shortDates, shortNumber } from './ReportChart';

// Ben, 30 Nov 2026: the chart's numbers and labels must be short and readable.
describe('report chart helpers', () => {
  it('writes short numbers', () => {
    expect(shortNumber(950)).toBe('950');
    expect(shortNumber(2585.52)).toBe('2.6K');
    expect(shortNumber(15800.4)).toBe('15.8K');
    expect(shortNumber(253069.4)).toBe('253K');
    expect(shortNumber(1_250_000)).toBe('1M');
    expect(shortNumber(12.345)).toBe('12.35');
    expect(shortNumber(-4200)).toBe('-4.2K');
  });
  it('makes about four round gridlines that cover the values', () => {
    expect(niceTicks(0, 3830)).toEqual([0, 1000, 2000, 3000, 4000]);
    expect(niceTicks(-500, 1200)).toEqual([-500, 0, 500, 1000, 1500]);
    expect(niceTicks(0, 0)).toEqual([0]);
  });
  it('drops a year that every date shares', () => {
    expect(shortDates(['03/11/2026', '30/11/2026'])).toEqual(['03/11', '30/11']);
    expect(shortDates(['2026-11-03', '2026-11-30'])).toEqual(['11-03', '11-30']);
    expect(shortDates(['30/12/2025', '02/01/2026'])).toEqual(['30/12/2025', '02/01/2026']);
    expect(shortDates(['Rice', 'Tea'])).toEqual(['Rice', 'Tea']);
  });
});
