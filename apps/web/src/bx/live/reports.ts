import { getOnce } from './cache';
import { useEffect, useState } from 'react';
import {
  type BalanceSheet,
  type CashFlow,
  type EquityChanges,
  type IncomeStatement,
  type StatementRow,
  buildBalanceSheet,
  buildCashFlow,
  buildEquityChanges,
  buildIncomeStatement,
  sameDateLastYear,
} from '@erp/shared';
import { api } from '../../lib/api';
import { SAMPLE, ymd } from '../data';

// The reports on real data (bellvox-app, BX_LIVE=1): the financial statements, the ageing of what customers owe and what you owe,
// gross margin by month, sales by item and by customer, and stock value. The same endpoints the old screens read (accounting/Statements.tsx, finance/Ageing.tsx,
// finance/ProfitOverview.tsx). Fetched once per page load and shared by every report page; reload() fetches again. Each call that
// fails gives null, so its report shows a plain "could not load" and never a sample figure. Not used in the sample build.

export type AgeBucket = 'not_due' | '1_30' | '31_60' | '61_90' | 'over_90';
export const AGE_BUCKETS: readonly AgeBucket[] = ['not_due', '1_30', '31_60', '61_90', 'over_90'];
export type AgeingRow = { partyId: string | null; partyName: string | null; currency: string; buckets: Record<AgeBucket, number>; totalMinor: number; items: number };
export type MarginMonth = { month: string; sales: number; cogs: number; expenses: number; net: number };
/** One item's or customer's gross margin this year (finance/gross-margin, sql/133), in the company's currency, cost known. */
export type MarginRow = { id: string; name: string; sku: string; qty: number; revenueMinor: number; costMinor: number; marginMinor: number };
/** One item's or customer's sales this year, before VAT, in the company's currency (cost known or not). name '' = not given by the
 *  API (product-sales gives ids only; the page names the item from the items it has). marginMinor null = cost not known. */
export type SalesRow = { id: string; name: string; sku: string; qty: number; revenueMinor: number; marginMinor: number | null };
/** One item's stock value (accounting/stock-value, sql/055): on hand, average cost, value in the books, and quantity x average cost. */
export type StockRow = { itemId: string; sku: string; name: string; onHand: number; avgCostMinor: number | null; bookMinor: number; targetMinor: number };

export type LiveReports = {
  /** The period of the income statement, cash flow and changes in equity: 1 January to today. */
  from: string; to: string; currency: string;
  income: { now: IncomeStatement; prior: IncomeStatement | null } | null;
  balance: BalanceSheet | null;
  cashFlow: CashFlow | null;
  equity: EquityChanges | null;
  /** What customers owe (in) and what you owe (out), in the company's currency only. */
  ageIn: AgeingRow[] | null; ageOut: AgeingRow[] | null;
  /** Rows of the ageing in other currencies, left out of the totals. */
  otherCurrencyRows: number;
  /** By month, oldest first: this year's income statement month by month (statements/income-months); if that fails, the last 12
   *  months of the home insights. */
  months: MarginMonth[] | null;
  /** Gross margin this year by item and by customer (finance/gross-margin); null when the call failed or sql/133 is not applied. */
  margin: { items: MarginRow[]; customers: MarginRow[]; otherRows: number } | null;
  /** Sales this year by item and by customer, before VAT (finance/gross-margin, every row in the company's currency; if that fails,
   *  finance/product-sales for the items only, customers then null). null when no call answered. */
  sales: { items: SalesRow[]; customers: SalesRow[] | null; otherRows: number } | null;
  /** Stock value by item (accounting/stock-value); null when the call failed (needs the books on and the right to read them). */
  stock: StockRow[] | null;
};

type StmtAnswer = { currency?: string; current?: StatementRow[]; compare?: StatementRow[] | null };
type TwoSheets = { currency?: string; opening?: StatementRow[]; closing?: StatementRow[] };
type AgeAnswer = { rows?: unknown[] };
type InsightsAnswer = { currency?: string; months?: unknown[] };
type MonthsAnswer = { months?: { month?: string; from?: string; rows?: unknown }[] };
type MarginAnswer = { currency?: string; items?: unknown[]; customers?: unknown[] };
type ProductSalesAnswer = { rows?: unknown[] };

const n = (v: unknown) => (typeof v === 'number' ? v : Number(v)) || 0;
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const rows = (v: unknown): StatementRow[] =>
  arr<Partial<StatementRow>>(v).filter((r) => r && typeof r.line === 'string').map((r) => ({
    line: r.line!, accountId: r.accountId ?? null, code: r.code ?? null, name: String(r.name ?? ''), nameAr: r.nameAr ?? null, amountMinor: n(r.amountMinor),
  }));
const ageRows = (v: unknown): AgeingRow[] =>
  arr<Partial<AgeingRow>>(v).filter((r) => r && typeof r === 'object').map((r) => {
    const b = (r.buckets ?? {}) as Partial<Record<AgeBucket, unknown>>;
    return {
      partyId: r.partyId ?? null, partyName: r.partyName ?? null, currency: String(r.currency ?? '').trim(),
      buckets: { not_due: n(b.not_due), '1_30': n(b['1_30']), '31_60': n(b['31_60']), '61_90': n(b['61_90']), over_90: n(b.over_90) },
      totalMinor: n(r.totalMinor), items: n(r.items),
    };
  });
const ok = <T,>(p: Promise<T>): Promise<T | null> => p.catch(() => null);

async function fetchLive(): Promise<LiveReports> {
  const today = new Date();
  const to = ymd(today);
  const from = `${today.getFullYear()}-01-01`;
  const [inc, bal, cf, eq, ain, aout, ins, im, gm, sv] = await Promise.all([
    ok(getOnce<StmtAnswer>(`/v1/accounting/statements/income?from=${from}&to=${to}&compareFrom=${sameDateLastYear(from)}&compareTo=${sameDateLastYear(to)}`)),
    ok(getOnce<StmtAnswer>(`/v1/accounting/statements/balance?at=${to}`)),
    ok(getOnce<TwoSheets>(`/v1/accounting/statements/cash-flow?from=${from}&to=${to}`)),
    ok(getOnce<TwoSheets>(`/v1/accounting/statements/equity?from=${from}&to=${to}`)),
    ok(getOnce<AgeAnswer>('/v1/finance/ageing?direction=in')),
    ok(getOnce<AgeAnswer>('/v1/finance/ageing?direction=out')),
    ok(getOnce<InsightsAnswer>('/v1/finance/insights')),
    ok(getOnce<MonthsAnswer>(`/v1/accounting/statements/income-months?year=${today.getFullYear()}`)),
    ok(getOnce<MarginAnswer>(`/v1/finance/gross-margin?from=${from}&to=${to}`)),
    ok(getOnce<unknown>('/v1/accounting/stock-value')),
  ]);
  // Sales by item without gross margin (sql/133 not applied, or the call failed): the days of this year so far, as the old screen asks.
  const yearDays = Math.floor((Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.UTC(today.getFullYear(), 0, 1)) / 86_400_000) + 1;
  const ps = gm ? null : await ok(getOnce<ProductSalesAnswer>(`/v1/finance/product-sales?days=${yearDays}`));
  const currency = (inc?.currency ?? bal?.currency ?? cf?.currency ?? ins?.currency ?? 'EGP').toUpperCase();
  let other = 0;
  const mine = (a: AgeAnswer | null) => {
    if (!a) return null;
    const all = ageRows(a.rows);
    const kept = all.filter((r) => !r.currency || r.currency.toUpperCase() === currency);
    other += all.length - kept.length;
    return kept.sort((p, q) => q.totalMinor - q.buckets.not_due - (p.totalMinor - p.buckets.not_due) || q.totalMinor - p.totalMinor);
  };
  const thisMonth = to.slice(0, 7);
  const byMonth = im && Array.isArray(im.months)
    ? im.months.filter((m) => m && typeof (m.month ?? m.from) === 'string').map((m) => {
        const s = buildIncomeStatement(rows(m.rows));
        const t = (l: string) => s.sections.find((x) => x.line === l)?.totalMinor ?? 0;
        return { month: String(m.month ?? m.from).slice(0, 7), sales: t('revenue'), cogs: t('cost_of_sales'), expenses: s.grossProfitMinor - s.netProfitMinor, net: s.netProfitMinor };
      }).filter((m) => m.month <= thisMonth).sort((a, b) => a.month.localeCompare(b.month))
    : null;
  const mRow = (key: 'itemId' | 'customerId') => (v: unknown): MarginRow | null => {
    const x = (v ?? {}) as Record<string, unknown>;
    if (x.costMinor === null || x.costMinor === undefined || String(x.currency ?? '').toUpperCase() !== currency) return null;
    return { id: String(x[key] ?? ''), name: String(x.name ?? ''), sku: String(x.sku ?? ''), qty: n(x.qty), revenueMinor: n(x.revenueMinor), costMinor: n(x.costMinor), marginMinor: n(x.marginMinor) };
  };
  const margin = gm
    ? (() => {
        const it = arr<unknown>(gm.items), cu = arr<unknown>(gm.customers);
        const items = it.map(mRow('itemId')).filter((x): x is MarginRow => !!x).sort((a, b) => b.revenueMinor - a.revenueMinor);
        const customers = cu.map(mRow('customerId')).filter((x): x is MarginRow => !!x).sort((a, b) => b.revenueMinor - a.revenueMinor);
        return { items, customers, otherRows: it.length - items.length };
      })()
    : null;
  const sRow = (key: 'itemId' | 'customerId') => (v: unknown): SalesRow | null => {
    const x = (v ?? {}) as Record<string, unknown>;
    if (String(x.currency ?? '').toUpperCase() !== currency) return null;
    const m = x.marginMinor === null || x.marginMinor === undefined ? null : n(x.marginMinor);
    return { id: String(x[key] ?? ''), name: String(x.name ?? ''), sku: String(x.sku ?? ''), qty: n(x.qty), revenueMinor: n(x.revenueMinor), marginMinor: m };
  };
  const sales = gm
    ? (() => {
        const it = arr<unknown>(gm.items), cu = arr<unknown>(gm.customers);
        const items = it.map(sRow('itemId')).filter((x): x is SalesRow => !!x).sort((a, b) => b.revenueMinor - a.revenueMinor);
        const customers = cu.map(sRow('customerId')).filter((x): x is SalesRow => !!x).sort((a, b) => b.revenueMinor - a.revenueMinor);
        return { items, customers, otherRows: it.length - items.length + cu.length - customers.length };
      })()
    : ps
      ? {
          items: arr<Record<string, unknown>>(ps.rows).filter((x) => x && typeof x === 'object')
            .map((x) => ({ id: String(x.itemId ?? ''), name: '', sku: '', qty: n(x.qty), revenueMinor: n(x.revenueMinor), marginMinor: null }))
            .sort((a, b) => b.revenueMinor - a.revenueMinor),
          customers: null, otherRows: 0,
        }
      : null;
  const stock = sv === null ? null : arr<Record<string, unknown>>(sv).filter((x) => x && typeof x === 'object').map((x) => ({
    itemId: String(x.itemId ?? ''), sku: String(x.sku ?? ''), name: String(x.name ?? ''), onHand: n(x.onHand),
    avgCostMinor: x.avgCostMinor === null || x.avgCostMinor === undefined ? null : n(x.avgCostMinor), bookMinor: n(x.bookMinor), targetMinor: n(x.targetMinor),
  })).filter((x) => x.onHand || x.bookMinor).sort((a, b) => b.bookMinor - a.bookMinor);
  const months = byMonth?.length ? byMonth : ins
    ? arr<Partial<{ month: string; revenue: unknown; cogs: unknown; expenses: unknown; net: unknown }>>(ins.months)
        .filter((m) => m && typeof m.month === 'string')
        .map((m) => ({ month: m.month!.slice(0, 7), sales: n(m.revenue), cogs: n(m.cogs), expenses: n(m.expenses), net: n(m.net) }))
        .sort((a, b) => a.month.localeCompare(b.month))
    : null;
  return {
    from, to, currency,
    income: inc ? { now: buildIncomeStatement(rows(inc.current)), prior: inc.compare ? buildIncomeStatement(rows(inc.compare)) : null } : null,
    balance: bal ? buildBalanceSheet(rows(bal.current)) : null,
    cashFlow: cf ? buildCashFlow(rows(cf.opening), rows(cf.closing)) : null,
    equity: eq ? buildEquityChanges(rows(eq.opening), rows(eq.closing)) : null,
    ageIn: mine(ain), ageOut: mine(aout), otherCurrencyRows: other, months, margin, sales, stock,
  };
}

// One shared copy per page load.
let pending: Promise<LiveReports> | null = null;
let value: LiveReports | null = null;
let failed: string | null = null;
const subs = new Set<() => void>();
const tell = () => { for (const f of subs) f(); };
function load() {
  if (pending) return;
  pending = fetchLive().then(
    (v) => { value = v; failed = null; tell(); return v; },
    (e: unknown) => { failed = e instanceof Error ? e.message : String(e); tell(); throw e; },
  );
  pending.catch(() => undefined);
}
/** Fetch the reports again (after a change elsewhere). */
export function reloadLiveReports() { pending = null; load(); }

/** The real reports: null while loading (or in the sample build, which never loads them). */
export function useLiveReports(): { r: LiveReports | null; err: string | null } {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (SAMPLE) return;
    const f = () => setTick((t) => t + 1);
    subs.add(f);
    load();
    return () => { subs.delete(f); };
  }, []);
  return { r: SAMPLE ? null : value, err: SAMPLE ? null : failed };
}

/** Totals of an ageing: by band, all of it, and what is late. */
export function ageTotals(xs: AgeingRow[]) {
  const bands = AGE_BUCKETS.map((b) => xs.reduce((s, r) => s + r.buckets[b], 0));
  const total = xs.reduce((s, r) => s + r.totalMinor, 0);
  return { bands, total, late: total - bands[0]!, lateRows: xs.filter((r) => r.totalMinor - r.buckets.not_due > 0) };
}
/** The oldest band a row has money in: 0 = not due yet ... 4 = over 90 days. */
export const oldestBand = (r: AgeingRow) => { for (let i = AGE_BUCKETS.length - 1; i >= 0; i--) if (r.buckets[AGE_BUCKETS[i]!] > 0) return i; return 0; };
