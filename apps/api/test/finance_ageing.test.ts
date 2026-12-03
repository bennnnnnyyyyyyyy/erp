import { describe, expect, it } from 'vitest';
import { ageBucket, ageingMatrix, daysOverdue, todayUtc } from '../src/modules/finance/ageing';

describe('ageing matrix (Grant report 4)', () => {
  const today = '2026-12-03';
  const rows = ageingMatrix(
    [
      { partyId: 's1', currency: 'EGP', leftMinor: 100, dueDate: '2026-12-10' }, // not due
      { partyId: 's1', currency: 'EGP', leftMinor: 50, dueDate: '2026-11-03' }, // 30 days
      { partyId: 's1', currency: 'EGP', leftMinor: 70, dueDate: '2026-08-01' }, // over 90
      { partyId: 's1', currency: 'USD', leftMinor: 5, dueDate: '2026-12-03' }, // due today: not due, own row
      { partyId: null, currency: 'EGP', leftMinor: 30, dueDate: '2026-10-01' }, // an expense with no supplier: 61-90
      { partyId: 's2', currency: 'EGP', leftMinor: 0, dueDate: '2026-01-01' }, // fully paid: left out
    ],
    today,
  );
  it('one row per party and currency, biggest first, paid items left out', () => {
    expect(rows.map((r) => [r.partyId, r.currency, r.totalMinor, r.items])).toEqual([
      ['s1', 'EGP', 220, 3],
      [null, 'EGP', 30, 1],
      ['s1', 'USD', 5, 1],
    ]);
  });
  it('puts each amount in its bucket', () => {
    expect(rows[0]?.buckets).toEqual({ not_due: 100, '1_30': 50, '31_60': 0, '61_90': 0, over_90: 70 });
    expect(rows[1]?.buckets['61_90']).toBe(30);
    expect(rows[2]?.buckets.not_due).toBe(5);
  });
});

describe('ageing (sql/041 due dates)', () => {
  it('counts whole days past the due date', () => {
    expect(daysOverdue('2026-11-01', '2026-11-03')).toBe(2);
    expect(daysOverdue('2026-11-03', '2026-11-03')).toBe(0);
    expect(daysOverdue('2026-11-10', '2026-11-03')).toBe(-7);
    expect(daysOverdue('2026-02-28', '2026-03-01')).toBe(1);
  });

  it('puts each day count in one bucket, edges included', () => {
    expect(ageBucket(-3)).toBe('not_due');
    expect(ageBucket(0)).toBe('not_due');
    expect(ageBucket(1)).toBe('1_30');
    expect(ageBucket(30)).toBe('1_30');
    expect(ageBucket(31)).toBe('31_60');
    expect(ageBucket(60)).toBe('31_60');
    expect(ageBucket(61)).toBe('61_90');
    expect(ageBucket(90)).toBe('61_90');
    expect(ageBucket(91)).toBe('over_90');
  });

  it('gives today as a UTC calendar date', () => {
    expect(todayUtc(new Date('2026-11-03T23:30:00Z'))).toBe('2026-11-03');
  });
});
