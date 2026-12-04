// Date presets for every period picker (Job 3, roadmap §3.1; erp-master's decisions, 1 Dec 2026). One list for the whole app, worked
// out in one place so every screen, the report builder and later the new UI give the same dates for "This month".
//
// - Dates are calendar days (YYYY-MM-DD) in the company's time zone; the caller passes "today" in that zone (lib/dates.ts todayIn).
// - "This week" starts on the company's week start (organizations.settings.week_start; default from the company's country, Egypt:
//   Saturday). Sunday, Monday and Saturday are allowed.
// - "This year", "Last year" and "This quarter" follow the company's fiscal year when accounting has one, else the calendar year.
// - The "this ..." periods run to today, so a report never shows days that have not happened. Screens that need the whole period
//   (closing a VAT month) ask for `whole`.

export const PERIOD_PRESETS = [
  'today',
  'this_week',
  'last_7',
  'this_month',
  'last_month',
  'last_30',
  'last_90',
  'last_180',
  'this_quarter',
  'last_12_months',
  'this_year',
  'last_year',
  'all',
] as const;
export type PeriodPreset = (typeof PERIOD_PRESETS)[number];

/** Shown first: the periods most people want (erp-master, 1 Dec 2026). */
export const COMMON_PERIOD_PRESETS: readonly PeriodPreset[] = [
  'today',
  'this_week',
  'this_month',
  'last_month',
  'last_30',
  'this_year',
  'all',
];
/** Under "More periods". */
export const MORE_PERIOD_PRESETS: readonly PeriodPreset[] = [
  'last_7',
  'last_90',
  'last_180',
  'this_quarter',
  'last_12_months',
  'last_year',
];

/** The English label of each preset; the Arabic is in the web app's dictionary. */
export const PERIOD_PRESET_LABELS: Record<PeriodPreset, string> = {
  today: 'Today',
  this_week: 'This week',
  last_7: 'Last 7 days',
  this_month: 'This month',
  last_month: 'Last month',
  last_30: 'Last 30 days',
  last_90: 'Last 90 days',
  last_180: 'Last 180 days',
  this_quarter: 'This quarter',
  last_12_months: 'Last 12 months',
  this_year: 'This year',
  last_year: 'Last year',
  all: 'All time',
};

export const isPeriodPreset = (v: unknown): v is PeriodPreset => typeof v === 'string' && (PERIOD_PRESETS as readonly string[]).includes(v);

/** 0 = Sunday, 1 = Monday, 6 = Saturday (the days JavaScript's getUTCDay gives). */
export type WeekStart = 0 | 1 | 6;
export const WEEK_STARTS: readonly WeekStart[] = [6, 0, 1];

// Countries whose week starts on Saturday or Sunday; everyone else starts on Monday (ISO 8601). Egypt first.
const SATURDAY_WEEK = ['EG', 'AF', 'DZ', 'IR', 'LY', 'SD', 'SY'];
const SUNDAY_WEEK = ['SA', 'KW', 'QA', 'BH', 'OM', 'JO', 'IQ', 'YE', 'IL', 'US', 'CA', 'MX', 'BR', 'JP', 'PH', 'IN'];

/** The week start for a country (the company's phone region): Egypt Saturday. */
export function defaultWeekStart(region: string | null | undefined): WeekStart {
  const r = (region ?? 'EG').toUpperCase();
  if (SATURDAY_WEEK.includes(r)) return 6;
  if (SUNDAY_WEEK.includes(r)) return 0;
  return 1;
}

/** The company's saved week start, or the country's default when unset or not one of the three allowed days. */
export function readWeekStart(raw: unknown, region: string | null | undefined): WeekStart {
  return raw === 0 || raw === 1 || raw === 6 ? raw : defaultWeekStart(region);
}

export type FiscalYearDates = { startsOn: string; endsOn: string };

export type PeriodContext = {
  /** Today in the company's time zone. */
  today: string;
  weekStart?: WeekStart;
  /** The company's fiscal years (accounting). Empty or absent: the calendar year. */
  fiscalYears?: readonly FiscalYearDates[];
};

export type DateRange = { from: string; to: string };

// ---------------------------------------------------------------- day arithmetic on YYYY-MM-DD, in UTC so no time zone moves a day

const DAY = 86_400_000;
const parse = (d: string) => Date.parse(`${d}T00:00:00Z`);
const ymd = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => ymd(parse(d) + n * DAY);
const parts = (d: string) => [Number(d.slice(0, 4)), Number(d.slice(5, 7)), Number(d.slice(8, 10))] as const;
/** The day `n` months after `d`, kept inside the month (31 Jan + 1 month = 28 or 29 Feb). */
export function addMonths(d: string, n: number): string {
  const [y, m, day] = parts(d);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return ymd(Date.UTC(y, m - 1 + n, Math.min(day, last)));
}
const monthStart = (d: string) => `${d.slice(0, 8)}01`;
const monthEnd = (d: string) => addDays(addMonths(monthStart(d), 1), -1);

/** The year the company counts in that contains `day`: its fiscal year when it has one, else the calendar year. */
export function yearAround(day: string, fiscalYears: readonly FiscalYearDates[] = []): DateRange & { fiscal: boolean } {
  const fy = fiscalYears.find((f) => f.startsOn <= day && day <= f.endsOn);
  if (fy) return { from: fy.startsOn, to: fy.endsOn, fiscal: true };
  // No fiscal year covers the day (a year not opened yet): repeat the pattern of the latest one, a year at a time.
  const latest = [...fiscalYears].sort((a, b) => (a.startsOn < b.startsOn ? 1 : -1))[0];
  if (latest) {
    let from = latest.startsOn;
    while (from > day) from = addMonths(from, -12);
    while (addMonths(from, 12) <= day) from = addMonths(from, 12);
    return { from, to: addDays(addMonths(from, 12), -1), fiscal: true };
  }
  const y = day.slice(0, 4);
  return { from: `${y}-01-01`, to: `${y}-12-31`, fiscal: false };
}

/** True when "This year" and "This quarter" follow a fiscal year (the picker says so in its hint). */
export const usesFiscalYear = (ctx: PeriodContext) => (ctx.fiscalYears ?? []).length > 0;

/**
 * The dates of a preset, or null for "All time". `whole`: the "this ..." periods run to their last day instead of today (a VAT month
 * is closed whole).
 */
export function periodRange(preset: PeriodPreset, ctx: PeriodContext, whole = false): DateRange | null {
  const t = ctx.today;
  const upTo = (end: string) => (whole ? end : t);
  switch (preset) {
    case 'all':
      return null;
    case 'today':
      return { from: t, to: t };
    case 'this_week': {
      const start = ctx.weekStart ?? 6;
      const back = (new Date(parse(t)).getUTCDay() - start + 7) % 7;
      const from = addDays(t, -back);
      return { from, to: upTo(addDays(from, 6)) };
    }
    case 'last_7':
      return { from: addDays(t, -6), to: t };
    case 'last_30':
      return { from: addDays(t, -29), to: t };
    case 'last_90':
      return { from: addDays(t, -89), to: t };
    case 'last_180':
      return { from: addDays(t, -179), to: t };
    case 'this_month':
      return { from: monthStart(t), to: upTo(monthEnd(t)) };
    case 'last_month': {
      const from = addMonths(monthStart(t), -1);
      return { from, to: monthEnd(from) };
    }
    // Twelve calendar months with this one, as the home card "Your main suppliers" counts them.
    case 'last_12_months':
      return { from: addMonths(monthStart(t), -11), to: t };
    case 'this_year': {
      const y = yearAround(t, ctx.fiscalYears);
      return { from: y.from, to: upTo(y.to) };
    }
    case 'last_year': {
      const y = yearAround(addDays(yearAround(t, ctx.fiscalYears).from, -1), ctx.fiscalYears);
      return { from: y.from, to: y.to };
    }
    case 'this_quarter': {
      const y = yearAround(t, ctx.fiscalYears);
      let from = y.from;
      while (addMonths(from, 3) <= t) from = addMonths(from, 3);
      const end = addDays(addMonths(from, 3), -1);
      return { from, to: upTo(end < y.to ? end : y.to) };
    }
  }
}

/** The preset among `presets` that gives exactly this range today, or null (dates picked by hand, or a period that has moved on). */
export function presetOfRange(
  range: DateRange | null,
  ctx: PeriodContext,
  presets: readonly PeriodPreset[] = PERIOD_PRESETS,
  whole = false,
): PeriodPreset | null {
  for (const p of presets) {
    const r = periodRange(p, ctx, whole);
    if (r === null ? range === null : range !== null && r.from === range.from && r.to === range.to) return p;
  }
  return null;
}

// ---------------------------------------------------------------- one date ("as at"): the balance sheet

/** The "as at" choices: the end of a period. */
export const AS_AT_PRESETS = ['today', 'last_month', 'last_quarter', 'last_year'] as const;
export type AsAtPreset = (typeof AS_AT_PRESETS)[number];
export const AS_AT_LABELS: Record<AsAtPreset, string> = {
  today: 'Today',
  last_month: 'End of last month',
  last_quarter: 'End of last quarter',
  last_year: 'End of last year',
};

export function asAtDate(preset: AsAtPreset, ctx: PeriodContext): string {
  if (preset === 'today') return ctx.today;
  if (preset === 'last_month') return addDays(monthStart(ctx.today), -1);
  if (preset === 'last_year') return addDays(yearAround(ctx.today, ctx.fiscalYears).from, -1);
  const q = periodRange('this_quarter', ctx) as DateRange;
  return addDays(q.from, -1);
}

/** "All time" as a real range, for reports that need a start date: from the company's first activity date (GET
 *  /v1/finance/first-date) to today. With no activity yet, today only. */
export function allTimeRange(firstDate: string | null | undefined, today: string): DateRange {
  return { from: firstDate && firstDate <= today ? firstDate : today, to: today };
}
