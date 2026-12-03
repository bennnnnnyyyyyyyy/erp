// Receivables and payables ageing (sql/041 due dates). Pure, so it is unit-tested without a database.
// Dates are business dates (YYYY-MM-DD) compared as UTC calendar days.

export type AgeBucket = 'not_due' | '1_30' | '31_60' | '61_90' | 'over_90';

const DAY = 86_400_000;

/** Whole days between due date and today; positive when overdue, 0 or less when not yet due. */
export function daysOverdue(dueDate: string, today: string): number {
  return Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${dueDate}T00:00:00Z`)) / DAY);
}

export function ageBucket(days: number): AgeBucket {
  if (days <= 0) return 'not_due';
  if (days <= 30) return '1_30';
  if (days <= 60) return '31_60';
  if (days <= 90) return '61_90';
  return 'over_90';
}

export const AGE_BUCKETS: readonly AgeBucket[] = ['not_due', '1_30', '31_60', '61_90', 'over_90'];

export type AgeingRow = { partyId: string | null; currency: string; buckets: Record<AgeBucket, number>; totalMinor: number; items: number };

/** The ageing matrix (Grant's report list, 3 Dec 2026): what is still owed, one row per party and currency, by days overdue. Items
 *  without a party (expenses with no supplier) share one row. Biggest total first. */
export function ageingMatrix(
  items: { partyId: string | null; currency: string; leftMinor: number; dueDate: string }[],
  today: string,
): AgeingRow[] {
  const rows = new Map<string, AgeingRow>();
  for (const i of items) {
    if (i.leftMinor <= 0) continue;
    const key = `${i.partyId ?? ''}|${i.currency}`;
    let r = rows.get(key);
    if (!r) {
      r = {
        partyId: i.partyId,
        currency: i.currency,
        buckets: { not_due: 0, '1_30': 0, '31_60': 0, '61_90': 0, over_90: 0 },
        totalMinor: 0,
        items: 0,
      };
      rows.set(key, r);
    }
    r.buckets[ageBucket(daysOverdue(i.dueDate, today))] += i.leftMinor;
    r.totalMinor += i.leftMinor;
    r.items += 1;
  }
  return [...rows.values()].sort((a, b) => b.totalMinor - a.totalMinor);
}

export function todayUtc(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}
