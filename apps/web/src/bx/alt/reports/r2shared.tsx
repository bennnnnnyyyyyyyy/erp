import type { ReactNode } from 'react';
import { type Data, type Order, COST, ymd } from '../../data';
import { whole } from '../../Shell';
import { withVat } from '../../ui';
import { useW } from '../kit';
import { aged, balance, income, type RepId, share, stockValue, sum, vat } from './calc';
import { RW } from './wordsR2';
import './reports.css';
import './r2.css';

// Round R2 of the reports section (lists H, I, J and report pages H, I, J; track-c, 3 Dec 2026). The critique asked for fair
// compares only: a full month against a full month, 30 days against the 30 days before, or a period against the same period last
// year. Never a month so far against a full month. Everything here is worked out from the sample data already loaded.

export type RT = (k: keyof typeof RW, v?: Record<string, string | number>) => string;
const DAY = 86_400_000;

// ---------------------------------------------------------------------------------------------------------------------------------
// Last year: the sample company keeps no books for last year, so last year's figures are SAMPLE figures, made from this year's with a
// company-wide factor (last year about 12% smaller) with a small spread per line (plus or minus 3%), so the changes look like a real
// business and not like noise. Every page that shows them says so.
export function lastYear(key: string, v: number) {
  let h = 7;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return Math.round(v * (0.88 + ((h % 7) - 3) / 100));
}

/** Change in whole per cent, or null when there is nothing to compare with. */
export const pctOf = (now: number, before: number): number | null => (before ? Math.round(((now - before) / Math.abs(before)) * 100) : null);

// ---------------------------------------------------------------------------------------------------------------------------------
// Fair compares from real sample data.

/** Full months only (the last month in d.months is the month so far, so it is left out). Oldest first. */
export function fullMonths(d: Data) {
  return d.months.slice(0, -1).map((m) => ({ ...m, gp: m.sales - m.cogs }));
}
/** VAT months that have ended (this month is still open, so it is left out). Oldest first. */
export function endedVat(d: Data) {
  return vat(d).rows.filter((r) => r.ended);
}
/** VAT months that have ended and are not paid in full yet. */
export function vatToPay(d: Data) {
  return d.vatMonths
    .filter((v) => v.ended && (v.period ? v.period.leftMinor : v.ledgerDueMinor) > 0)
    .map((v) => ({ month: v.month, left: v.period ? v.period.leftMinor : v.ledgerDueMinor, dueOn: v.returnDueOn }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

const sold = (d: Data) => d.orders.filter((o) => o.status !== 'cancelled');
const at = (o: Order) => new Date(o.createdAt).getTime();
/** Sales in the last 30 days against the 30 days before: by customer (with VAT) and by item (gross profit, before VAT). */
export function last30(d: Data) {
  const now = Date.now();
  const inNow = (o: Order) => at(o) > now - 30 * DAY;
  const inBefore = (o: Order) => at(o) <= now - 30 * DAY && at(o) > now - 60 * DAY;
  const os = sold(d);
  const salesNow = sum(os.filter(inNow), withVat), salesBefore = sum(os.filter(inBefore), withVat);
  const gpOf = (xs: Order[]) => sum(xs, (o) => sum(o.lines, (l) => l.qty * (l.unitPriceMinor - (COST[l.itemId] ?? 0))));
  const custs = new Map<string, { id: string; now: number; before: number }>();
  for (const o of os) {
    if (!inNow(o) && !inBefore(o)) continue;
    const e = custs.get(o.customerId) ?? { id: o.customerId, now: 0, before: 0 };
    if (inNow(o)) e.now += withVat(o); else e.before += withVat(o);
    custs.set(o.customerId, e);
  }
  const items = new Map<string, { id: string; now: number; before: number }>();
  for (const o of os) {
    if (!inNow(o) && !inBefore(o)) continue;
    for (const l of o.lines) {
      const e = items.get(l.itemId) ?? { id: l.itemId, now: 0, before: 0 };
      const g = l.qty * (l.unitPriceMinor - (COST[l.itemId] ?? 0));
      if (inNow(o)) e.now += g; else e.before += g;
      items.set(l.itemId, e);
    }
  }
  return {
    salesNow, salesBefore, gpNow: gpOf(os.filter(inNow)), gpBefore: gpOf(os.filter(inBefore)),
    customers: [...custs.values()].sort((a, b) => b.now - a.now), items: [...items.values()].sort((a, b) => b.now - a.now),
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// One card per report: its main figure, a fair compare where the data has one, a small chart and its point in words.

export type Card = {
  id: RepId; value: number; what: string; words: string; tone: 'ok' | 'bad' | 'warn' | 'info';
  chart: { kind: 'spark'; values: number[] } | { kind: 'age'; parts: number[]; notDue: number; total: number } | { kind: 'split'; a: number; b: number } | { kind: 'none' };
  /** The same figure for the same period last year (sample) and the change; up is good unless it is a cost or money owed late. */
  ly: number; lyPct: number | null; upIsGood: boolean | null;
};

type TT = (k: 'kRevenue' | 'costOfGoods' | 'grossProfit' | 'netProfit') => string;

export function cards(d: Data, t: RT, tt: TT, f: { month: (ym: string) => string }, ar: boolean): Card[] {
  const inc = income(d), bal = balance(d), ag = aged(d), sv = stockValue(d);
  const fm = fullMonths(d), ev = endedVat(d), l30 = last30(d);
  const m1 = fm[fm.length - 1], m0 = fm[fm.length - 2];
  const v1 = ev[ev.length - 1], v0 = ev[ev.length - 2];
  const dir = (p: number | null) => (p === null ? '' : p === 0 ? t('same') : p > 0 ? t('upBy', { pct: p }) : t('downBy', { pct: Math.abs(p) }));
  const itemNm = (id: string) => { const i = d.items.find((x) => x.id === id); return i ? (ar ? i.nameAr : i.name) : id; };
  const top = l30.customers[0];
  // Last year's figure (sample) comes from the same statement the report page shows, so the list and the report agree. The VAT and
  // 30-day cards have their own period, so their sample figure is made the same way, for that period.
  const st = (id: RepId) => statement(id, d, 'year', t, tt, ar);
  const lyOf = (id: RepId, v: number) => {
    if (id === 'aged') return sum(st(id).lines.filter((l) => ['d1', 'd31', 'd61', 'd91'].includes(l.k)), (l) => l.ly);
    if (id === 'income' || id === 'balance' || id === 'stockvalue') return st(id).main?.ly ?? 0;
    return lastYear(`card-${id}`, v);
  };
  const mk = (c: Omit<Card, 'ly' | 'lyPct'>): Card => { const ly = lyOf(c.id, c.value); return { ...c, ly, lyPct: pctOf(c.value, ly) }; };
  const gpP = m1 && m0 ? pctOf(m1.gp, m0.gp) : null;
  const vP = v1 && v0 ? pctOf(v1.due, v0.due) : null;
  const sP = pctOf(l30.salesNow, l30.salesBefore);
  const iP = pctOf(l30.gpNow, l30.gpBefore);
  return [
    mk({ id: 'income', value: inc.net, what: t('netYearSoFar'), tone: inc.net < 0 ? 'bad' : 'ok', upIsGood: true,
      chart: { kind: 'spark', values: fm.map((m) => m.gp) },
      words: m1 && m0 && gpP !== null ? t('wIncome', { m1: f.month(m1.month), m0: f.month(m0.month), gp: whole(m1.gp), dir: dir(gpP) }) : t('wNoMonths') }),
    mk({ id: 'balance', value: bal.worth, what: t('netWorth'), tone: bal.worth < 0 ? 'bad' : 'ok', upIsGood: true,
      chart: { kind: 'split', a: bal.assetsT, b: bal.liabsT },
      words: t('wBalance', { own: whole(bal.assetsT), owe: whole(bal.liabsT), pct: share(bal.liabsT, bal.assetsT) }) }),
    mk({ id: 'aged', value: ag.overdue, what: t('lateNow'), tone: ag.overdue ? 'bad' : 'ok', upIsGood: false,
      chart: { kind: 'age', parts: ag.bands.slice(1), notDue: ag.bands[0] ?? 0, total: ag.total },
      words: ag.overdue ? t('wAged', { late: whole(ag.overdue), pct: share(ag.overdue, ag.total), n: ag.late.length }) : t('wAgedNone', { total: whole(ag.total) }) }),
    mk({ id: 'vat', value: v1?.due ?? 0, what: v1 ? t('vatFor', { m: f.month(v1.month) }) : t('vatNone'), tone: 'info', upIsGood: null,
      chart: { kind: 'spark', values: ev.map((r) => r.due) },
      words: v1 && v0 && vP !== null ? t('wVat', { m1: f.month(v1.month), m0: f.month(v0.month), dir: dir(vP) }) : t('vatNone') }),
    mk({ id: 'bycustomer', value: l30.salesNow, what: t('sales30'), tone: 'info', upIsGood: true,
      chart: { kind: 'spark', values: [l30.salesBefore, l30.salesNow] },
      words: top ? t('wCust', { dir: dir(sP), name: d.customers.find((c) => c.id === top.id)?.name ?? top.id, pct: share(top.now, l30.salesNow) }) : t('noSales') }),
    mk({ id: 'byitem', value: l30.gpNow, what: t('gp30'), tone: 'info', upIsGood: true,
      chart: { kind: 'spark', values: [l30.gpBefore, l30.gpNow] },
      words: l30.items[0] ? t('wItem', { dir: dir(iP), name: itemNm(l30.items[0].id), gp: whole(l30.items[0].now) }) : t('noSales') }),
    mk({ id: 'stockvalue', value: sv.value, what: t('stockAtCost'), tone: sv.low.length ? 'warn' : 'ok', upIsGood: null,
      chart: { kind: 'none' },
      words: sv.low.length ? t('wStockLow', { n: sv.low.length, names: sv.low.map((r) => (ar ? r.item.nameAr : r.item.name)).join(ar ? '، ' : ', ') }) : t('wStockOk', { atPrice: whole(sv.atPrice) }) }),
  ];
}

// ---------------------------------------------------------------------------------------------------------------------------------
// A statement: the lines of one report for one period, with the same period last year (sample) beside each line.

export type Period = 'month' | 'quarter' | 'year' | 'lastyear';
export const PERIODS: Period[] = ['month', 'quarter', 'year', 'lastyear'];
/** Reports that cover a period; the others show the position on one day (today). */
export const FLOW: RepId[] = ['income', 'vat', 'bycustomer', 'byitem'];

export type SLine = { k: string; order: number; label: string; code?: string; now: number; ly: number; kind: 'start' | 'step' | 'total'; upIsGood: boolean | null; to: string; est?: boolean };
export type Stmt = { lines: SLine[]; asAt: boolean; est: boolean; main: SLine | undefined };
type Raw = { k: string; label: string; code?: string; v: number; kind: 'start' | 'step' | 'total'; upIsGood: boolean | null; to: string; est?: boolean };

/** Keeps the n largest steps and puts the rest in one "others" step. */
function topN(xs: Raw[], n: number, others: Raw): Raw[] {
  const s = [...xs].sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  const rest = s.slice(n);
  return rest.length ? [...s.slice(0, n), { ...others, v: sum(rest, (r) => r.v), est: rest.some((r) => r.est) }] : s;
}

/** Start of this month, this quarter, this year; and the share of the year so far that the period holds (for estimates). */
function bounds(p: Period) {
  const n = new Date();
  const y0 = new Date(n.getFullYear(), 0, 1);
  const start = p === 'month' ? new Date(n.getFullYear(), n.getMonth(), 1) : p === 'quarter' ? new Date(n.getFullYear(), n.getMonth() - (n.getMonth() % 3), 1) : y0;
  const daysYear = Math.max(1, (n.getTime() - y0.getTime()) / DAY);
  const days = Math.max(1, (n.getTime() - start.getTime()) / DAY);
  return { start, startKey: ymd(start).slice(0, 7), frac: p === 'year' || p === 'lastyear' ? 1 : days / daysYear, toFullYear: 365 / daysYear };
}

export function statement(id: RepId, d: Data, p: Period, t: RT, tt: TT, ar: boolean): Stmt {
  const b = bounds(FLOW.includes(id) ? p : 'year');
  const nm = (a: { name: string; nameAr: string | null }) => (ar ? a.nameAr ?? a.name : a.name);
  let raw: Raw[] = [];
  switch (id) {
    case 'income': {
      const x = income(d);
      const ms = d.months.filter((m) => m.month >= b.startKey);
      const rev = p === 'year' || p === 'lastyear' ? x.rev : sum(ms, (m) => m.sales);
      const cogs = p === 'year' || p === 'lastyear' ? x.cogs : sum(ms, (m) => m.cogs);
      const est = b.frac < 1;
      const opex = x.opexAcc.filter((a) => a.closingMinor).map((a): Raw => ({ k: a.accountId, label: nm(a), code: a.code, v: -Math.round(a.closingMinor * b.frac), kind: 'step', upIsGood: false, to: `/bx/acc/accounts/${a.accountId}`, est }));
      raw = [
        { k: 'rev', label: tt('kRevenue'), v: rev, kind: 'start', upIsGood: true, to: x.revenue.length === 1 ? `/bx/acc/accounts/${x.revenue[0]!.accountId}` : '/bx/acc/accounts' },
        { k: 'cogs', label: tt('costOfGoods'), v: -cogs, kind: 'step', upIsGood: false, to: x.cogsAcc.length === 1 ? `/bx/acc/accounts/${x.cogsAcc[0]!.accountId}` : '/bx/acc/accounts' },
        { k: 'gp', label: tt('grossProfit'), v: 0, kind: 'total', upIsGood: true, to: '/bx/acc/accounts' },
        ...topN(opex, 4, { k: 'otherCosts', label: t('otherCosts'), v: 0, kind: 'step', upIsGood: false, to: '/bx/acc/accounts' }),
        { k: 'net', label: tt('netProfit'), v: 0, kind: 'total', upIsGood: true, to: '/bx/acc/entries' },
      ];
      break;
    }
    case 'balance': {
      const x = balance(d);
      const assets = x.assets.filter((a) => a.closingMinor).map((a): Raw => ({ k: a.accountId, label: nm(a), code: a.code, v: a.closingMinor, kind: 'step', upIsGood: true, to: `/bx/acc/accounts/${a.accountId}` }));
      const liabs = x.liabs.filter((a) => a.closingMinor).map((a): Raw => ({ k: a.accountId, label: nm(a), code: a.code, v: a.closingMinor, kind: 'step', upIsGood: false, to: `/bx/acc/accounts/${a.accountId}` }));
      raw = [
        ...topN(assets, 4, { k: 'otherAssets', label: t('otherAssets'), v: 0, kind: 'step', upIsGood: true, to: '/bx/acc/accounts' }),
        { k: 'own', label: t('whatYouOwn'), v: 0, kind: 'total', upIsGood: true, to: '/bx/acc/accounts' },
        ...topN(liabs, 3, { k: 'otherDebts', label: t('otherDebts'), v: 0, kind: 'step', upIsGood: false, to: '/bx/acc/accounts' }),
        { k: 'worth', label: t('netWorth'), v: 0, kind: 'total', upIsGood: true, to: '/bx/acc/accounts' },
      ];
      break;
    }
    case 'aged': {
      const x = aged(d);
      const keys = ['notDue', 'd1', 'd31', 'd61', 'd91'] as const;
      raw = [
        ...keys.map((k, i): Raw => ({ k, label: t(k), v: x.bands[i] ?? 0, kind: 'step', upIsGood: i === 0 ? null : false, to: '/bx/sales/customers' })).filter((r) => r.v),
        { k: 'tot', label: t('owedToYou'), v: 0, kind: 'total', upIsGood: null, to: '/bx/sales/customers' },
      ];
      break;
    }
    case 'vat': {
      const rows = vat(d).rows.filter((r) => r.month >= b.startKey);
      raw = [
        { k: 'out', label: t('vatOut'), v: sum(rows, (r) => r.out), kind: 'start', upIsGood: null, to: '/bx/acc/vat' },
        { k: 'in', label: t('vatIn'), v: -sum(rows, (r) => r.in), kind: 'step', upIsGood: null, to: '/bx/acc/vat' },
        { k: 'due', label: t('vatDue'), v: 0, kind: 'total', upIsGood: null, to: rows.length === 1 ? `/bx/acc/vat/${rows[0]!.month}` : '/bx/acc/vat' },
      ];
      break;
    }
    case 'bycustomer': {
      const from = b.start.getTime();
      const m = new Map<string, number>();
      for (const o of sold(d)) if (at(o) >= from) m.set(o.customerId, (m.get(o.customerId) ?? 0) + withVat(o));
      const cs = [...m.entries()].map(([cid, v]): Raw => ({ k: cid, label: d.customers.find((c) => c.id === cid)?.name ?? cid, v, kind: 'step', upIsGood: true, to: `/bx/sales/customers/${cid}` }));
      raw = [...topN(cs, 5, { k: 'others', label: t('otherCustomers'), v: 0, kind: 'step', upIsGood: true, to: '/bx/sales/customers' }), { k: 'tot', label: t('salesWithVat'), v: 0, kind: 'total', upIsGood: true, to: '/bx/sales/orders' }];
      break;
    }
    case 'byitem': {
      const from = b.start.getTime();
      const val = new Map<string, number>(), cost = new Map<string, number>();
      for (const o of sold(d)) if (at(o) >= from) for (const l of o.lines) {
        val.set(l.itemId, (val.get(l.itemId) ?? 0) + l.qty * l.unitPriceMinor);
        cost.set(l.itemId, (cost.get(l.itemId) ?? 0) + l.qty * (COST[l.itemId] ?? 0));
      }
      const itemNm = (iid: string) => { const i = d.items.find((x) => x.id === iid); return i ? (ar ? i.nameAr : i.name) : iid; };
      const cs = [...cost.entries()].filter(([, v]) => v).map(([iid, v]): Raw => ({ k: iid, label: t('costOf', { name: itemNm(iid) }), v: -v, kind: 'step', upIsGood: false, to: `/bx/stock/items/${iid}` }));
      raw = [
        { k: 'sales', label: t('salesBeforeVat'), v: sum([...val.values()], (v) => v), kind: 'start', upIsGood: true, to: '/bx/sales/orders' },
        ...topN(cs, 4, { k: 'others', label: t('otherItemCosts'), v: 0, kind: 'step', upIsGood: false, to: '/bx/stock/items' }),
        { k: 'gp', label: tt('grossProfit'), v: 0, kind: 'total', upIsGood: true, to: '/bx/stock/items' },
      ];
      break;
    }
    default: {
      const x = stockValue(d);
      const its = x.items.filter((r) => r.value).map((r): Raw => ({ k: r.id, label: ar ? r.item.nameAr : r.item.name, code: r.item.sku, v: r.value, kind: 'step', upIsGood: null, to: `/bx/stock/items/${r.id}` }));
      raw = [...topN(its, 5, { k: 'others', label: t('otherItems'), v: 0, kind: 'step', upIsGood: null, to: '/bx/stock/items' }), { k: 'tot', label: t('stockAtCost'), v: 0, kind: 'total', upIsGood: null, to: '/bx/stock/onhand' }];
    }
  }
  // "Last year" as the period: the whole of last year (sample), against the year before it (sample).
  const isLY = p === 'lastyear' && FLOW.includes(id);
  let run = 0, runLy = 0;
  const lines = raw.map((r, order): SLine => {
    const base = isLY && r.kind !== 'total' ? lastYear(r.k, Math.round(r.v * b.toFullYear)) : r.v;
    if (r.kind === 'total') return { ...r, order, now: run, ly: runLy };
    const ly = lastYear(`${r.k}-ly`, base);
    if (r.kind === 'start') { run = base; runLy = ly; } else { run += base; runLy += ly; }
    return { ...r, order, now: base, ly };
  });
  return { lines, asAt: !FLOW.includes(id), est: lines.some((l) => l.est), main: [...lines].reverse().find((l) => l.kind === 'total') };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Small parts.

/** A change in per cent with an arrow and a word. Green only when good, berry only when bad, grey when neither or the same. */
export function Chg({ pct, upIsGood }: { pct: number | null; upIsGood: boolean | null }) {
  const { t } = useW(RW);
  if (pct === null) return <span className="xr2-chg xr2-flat">— <span className="bx-sr">{t('noCompare')}</span></span>;
  if (pct === 0) return <span className="xr2-chg xr2-flat">= {t('same')}</span>;
  const tone = upIsGood === null ? 'flat' : pct > 0 === upIsGood ? 'good' : 'bad';
  return (
    <span className={`xr2-chg xr2-${tone}`}>
      <span aria-hidden="true">{pct > 0 ? '▲' : '▼'}</span> {Math.abs(pct)}% <span className="xr2-chg-w">{pct > 0 ? t('up') : t('down')}{tone === 'bad' ? ` (${t('badWord')})` : ''}</span>
    </span>
  );
}

/** "Sample" tag, for figures the sample company does not keep (last year). */
export const SampleTag = () => {
  const { t } = useW(RW);
  return <span className="xr2-sample" title={t('lySampleWhy')}>{t('sampleTag')}</span>;
};

/** A waterfall drawn in SVG: each step starts where the one before ended; totals stand on zero. The key lists only the kinds the
 *  chart really shows (the critique: "adds" was in the key but never used). Right to left in Arabic. */
export function Waterfall2({ lines, ar, label }: { lines: SLine[]; ar: boolean; label: string }) {
  const { t } = useW(RW);
  const W = 84, H = 220, top = 22, bottom = 40;
  let run = 0;
  const bars = lines.map((s) => {
    const from = s.kind === 'step' ? run : 0;
    const to = s.kind === 'step' ? run + s.now : s.now;
    run = to;
    return { ...s, from, to };
  });
  const lo = Math.min(0, ...bars.map((x) => Math.min(x.from, x.to)));
  const hi = Math.max(1, ...bars.map((x) => Math.max(x.from, x.to)));
  const y = (v: number) => top + ((hi - v) / (hi - lo || 1)) * (H - top - bottom);
  const n = bars.length;
  const x = (i: number) => (ar ? n - 1 - i : i) * W;
  const split = (s: string): string[] => {
    if (s.length <= 12 || !s.includes(' ')) return [s];
    const mid = s.length / 2;
    let best = -1;
    for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    return [s.slice(0, best), s.slice(best + 1)];
  };
  const amt = (v: number) => (Math.round(v / 100) || 0).toLocaleString('en-US');
  const kindOf = (s: (typeof bars)[number]) => (s.kind !== 'step' ? 'total' : s.now >= 0 ? 'rise' : 'fall');
  const used = new Set(bars.map(kindOf));
  return (
    <div className="xr2-wf-wrap">
      <svg className="xr2-wf" viewBox={`0 0 ${n * W} ${H}`} style={{ minInlineSize: `${n * 64}px`, maxInlineSize: `${n * 110}px` }} role="img" aria-label={label}>
        <line x1={0} x2={n * W} y1={y(0)} y2={y(0)} className="xr2-wf-zero" />
        {bars.map((s, i) => {
          const y1 = y(Math.max(s.from, s.to)), h = Math.max(1, Math.abs(y(s.from) - y(s.to)));
          const kind = kindOf(s);
          const sign = kind === 'total' ? '' : s.now >= 0 ? '+' : '−';
          return (
            <g key={s.k}>
              <title>{`${s.label}: ${sign}${whole(Math.abs(s.now))}`}</title>
              <rect x={x(i) + 12} y={y1} width={W - 24} height={h} className={`xr2-wf-${kind}`} rx={2} />
              {i < n - 1 ? <line className="xr2-wf-link" x1={ar ? x(i) + 12 : x(i) + W - 12} x2={ar ? x(i) - 12 : x(i) + W + 12} y1={y(s.to)} y2={y(s.to)} /> : null}
              <text x={x(i) + W / 2} y={y1 - 6} textAnchor="middle" className="xr2-wf-val">{sign}{amt(Math.abs(s.now))}</text>
              <text x={x(i) + W / 2} y={H - 24} textAnchor="middle" className={`xr2-wf-lab${kind === 'total' ? ' xr2-wf-lab-t' : ''}`}>{split(s.label).map((l, j) => <tspan key={l} x={x(i) + W / 2} dy={j ? 13 : 0}>{l}</tspan>)}</text>
            </g>
          );
        })}
      </svg>
      <p className="xr2-wf-key">
        {used.has('rise') ? <span><i className="xr2-k-rise" />+ {t('wfRise')}</span> : null}
        {used.has('fall') ? <span><i className="xr2-k-fall" />− {t('wfFall')}</span> : null}
        {used.has('total') ? <span><i className="xr2-k-total" />{t('wfTotal')}</span> : null}
      </p>
    </div>
  );
}

/** A small chart for a card, always with its point in words beside it (the words are the chart's text for screen readers). */
export function MiniChart({ c }: { c: Card }) {
  const ch = c.chart;
  if (ch.kind === 'spark' && ch.values.length > 1) {
    const max = Math.max(...ch.values), min = Math.min(...ch.values, 0);
    const pts = ch.values.map((v, i) => `${(i / (ch.values.length - 1)) * 100},${30 - ((v - min) / (max - min || 1)) * 28}`).join(' ');
    return <svg className="xr2-spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><polyline points={pts} /></svg>;
  }
  if (ch.kind === 'age') {
    const all = ch.total || 1;
    return (
      <span className="xr2-age" aria-hidden="true">
        <span className="xr2-age-nd" style={{ inlineSize: `${(ch.notDue / all) * 100}%` }} />
        {ch.parts.map((p, i) => <span key={['a', 'b', 'c', 'd'][i]} className={`xr2-age-${i}`} style={{ inlineSize: `${(p / all) * 100}%` }} />)}
      </span>
    );
  }
  if (ch.kind === 'split') {
    const all = ch.a + ch.b || 1;
    return <span className="xr2-split" aria-hidden="true"><span className="xr2-split-a" style={{ inlineSize: `${(ch.a / all) * 100}%` }} /><span className="xr2-split-b" style={{ inlineSize: `${(ch.b / all) * 100}%` }} /></span>;
  }
  return null;
}

// Pins (list J) and "last opened": kept in this browser only. A sample: the real list keeps them per person.
const PIN_KEY = 'bx-xr2-pins';
export function readPins(): RepId[] | null {
  try { const v = localStorage.getItem(PIN_KEY); return v ? (JSON.parse(v) as RepId[]) : null; } catch { return null; }
}
export function writePins(ids: RepId[]) {
  try { localStorage.setItem(PIN_KEY, JSON.stringify(ids)); } catch { /* storage off: nothing kept */ }
}

/** A row's "go there" button with the chevron that points the reading way. */
export const ChevEnd = ({ ar }: { ar: boolean }): ReactNode => <span aria-hidden="true" className="xr2-chev">{ar ? '‹' : '›'}</span>;
