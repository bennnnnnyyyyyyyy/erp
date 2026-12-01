import { periodRange, reportOutputKeys, type DateRange, type PeriodContext, type ReportDefinition, type ReportPeriodPreset, type ReportTemplate } from '@erp/shared';
import { todayIn } from '../../lib/dates';

/**
 * The dates of a period choice, with the choice itself kept (a saved report keeps "This month" and gets this month's dates each time it
 * is opened; Job 3). `ctx`: the company's today, week start and fiscal years (components/PeriodPicker usePeriodContext), or just a day
 * (tests).
 */
export function presetPeriod(kind: ReportPeriodPreset, ctx: PeriodContext | string = todayIn()): DateRange & { preset: ReportPeriodPreset } {
  const c = typeof ctx === 'string' ? { today: ctx } : ctx;
  return { ...(periodRange(kind, c) as DateRange), preset: kind };
}

/** A ready-made report as a definition to run: its period choice turned into dates. */
export function templateDefinition(t: ReportTemplate, ctx: PeriodContext | string = todayIn()): ReportDefinition {
  return { ...t.definition, period: t.period ? presetPeriod(t.period, ctx) : null };
}

/**
 * Drops the choices that point at columns no longer shown (after a change of columns, grouping or totals): the sort, the chart, and the
 * plain columns of a grouped report (a grouped report shows its group-by columns and totals only).
 */
export function tidy(def: ReportDefinition): ReportDefinition {
  const grouped = (def.groupBy ?? []).length > 0;
  const shaped = { ...def, columns: grouped ? [] : def.columns };
  const keys = reportOutputKeys(shaped);
  const sort = (def.sort ?? []).filter((s) => keys.includes(s.column));
  const chart = def.chart && keys.includes(def.chart.x) && keys.includes(def.chart.y) ? def.chart : null;
  return { ...shaped, sort, chart };
}
