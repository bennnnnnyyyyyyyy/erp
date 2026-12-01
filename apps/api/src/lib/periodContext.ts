import type { Context } from 'hono';
import type { FiscalYearDates, PeriodContext } from '@erp/shared';
import type { AppEnv } from '../env';
import { userDb } from './db.user';
import { callRpc } from './rpc';

// What a period choice ("This month", "This year") needs to become dates on the server (Job 3): today in the company's time zone, the
// week start and the fiscal years. The same rules as every picker in the app (packages/shared/src/periods.ts).

/** The calendar day (YYYY-MM-DD) it is now in `zone`; UTC when the zone is unknown. */
export function todayInZone(zone: string, now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

// The company's fiscal years (dates only, newest first). Only with accounting on. core_fiscal_year_dates (sql/121) gives every member
// the dates (not who made them), so everyone in the company sees the same "This year"; before sql/121 the table is read with the
// person's own sign-in (accounting readers only). On any error the calendar year is used.
export async function fiscalYearDates(c: Context<AppEnv>): Promise<FiscalYearDates[]> {
  if (!c.var.tenant.modules.includes('accounting')) return [];
  try {
    const rows = await callRpc<{ startsOn: string; endsOn: string }[] | null>(userDb(c), 'core_fiscal_year_dates', {});
    return (rows ?? []).map((r) => ({ startsOn: r.startsOn, endsOn: r.endsOn }));
  } catch {
    // not set up yet (sql/121): read the table below
  }
  try {
    const { data, error } = await userDb(c)
      .from('acc_fiscal_years')
      .select('starts_on, ends_on')
      .eq('org_id', c.var.tenant.orgId)
      .order('starts_on', { ascending: false })
      .limit(20);
    if (error) return [];
    return (data ?? []).map((r) => ({ startsOn: r.starts_on as string, endsOn: r.ends_on as string }));
  } catch {
    return [];
  }
}

export async function periodContextOf(c: Context<AppEnv>): Promise<PeriodContext> {
  const { timezone, weekStart } = c.var.tenant;
  return { today: todayInZone(timezone), weekStart, fiscalYears: await fiscalYearDates(c) };
}
