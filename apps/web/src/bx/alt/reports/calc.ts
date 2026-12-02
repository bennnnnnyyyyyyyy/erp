import type { TrialBalanceRow } from '@erp/shared';
import { COST, CUSTOMER_FACTS, type Data, type Order, PRICE, onHand, ymd } from '../../data';
import { withVat } from '../../ui';
import type { Key } from '../../words';

// The reports section (bx/alt/reports): every figure the new report pages show, computed from the sample data already loaded
// (trial balance, months, VAT months, orders, stock). Nothing is typed in. Shared by versions E, F and G of both screens.

export type RepId = 'income' | 'balance' | 'aged' | 'vat' | 'bycustomer' | 'byitem' | 'stockvalue';
export type Group = 'money' | 'sales' | 'stock';
export type Rep = { id: RepId; title: Key; about: Key; group: Group };
export const REPORTS: Rep[] = [
  { id: 'income', title: 'rIncome', about: 'rIncomeAbout', group: 'money' },
  { id: 'balance', title: 'rBalance', about: 'rBalanceAbout', group: 'money' },
  { id: 'aged', title: 'rAged', about: 'rAgedAbout', group: 'money' },
  { id: 'vat', title: 'rVat', about: 'rVatAbout', group: 'money' },
  { id: 'bycustomer', title: 'rByCustomer', about: 'rByCustomerAbout', group: 'sales' },
  { id: 'byitem', title: 'rByItem', about: 'rByItemAbout', group: 'sales' },
  { id: 'stockvalue', title: 'rStockValue', about: 'rStockValueAbout', group: 'stock' },
];
export const GROUPS: Group[] = ['money', 'sales', 'stock'];
export const repOf = (id?: string) => REPORTS.find((r) => r.id === id);

export const sum = <T>(xs: T[], f: (x: T) => number) => xs.reduce((s, x) => s + f(x), 0);
/** Change in per cent, or null when there is nothing to compare with. */
export const change = (now: number, before: number): number | null => (before ? Math.round(((now - before) / Math.abs(before)) * 100) : null);
export const share = (part: number, of: number) => (of ? Math.round((part / of) * 100) : 0);
const leafs = (d: Data, f: (r: TrialBalanceRow) => boolean) => d.tbAll.filter((r) => r.isLeaf && f(r));

/** Months as YYYY-MM: this month, last month, and the last n months (oldest first). */
export function monthKeys(n = 3) {
  const now = new Date();
  const k = (back: number) => ymd(new Date(now.getFullYear(), now.getMonth() - back, 1)).slice(0, 7);
  return { now: k(0), last: k(1), lastN: Array.from({ length: n }, (_, i) => k(n - 1 - i)) };
}

export function income(d: Data) {
  const revenue = leafs(d, (r) => r.kind === 'revenue');
  const expense = leafs(d, (r) => r.kind === 'expense');
  const cogsAcc = expense.filter((a) => a.code.startsWith('51'));
  const opexAcc = expense.filter((a) => !a.code.startsWith('51'));
  const rev = sum(revenue, (r) => -r.closingMinor);
  const cogs = sum(cogsAcc, (r) => r.closingMinor);
  const opex = sum(opexAcc, (r) => r.closingMinor);
  const months = d.months.map((m) => ({ ...m, gp: m.sales - m.cogs }));
  const blank = { month: '', sales: 0, cogs: 0, gp: 0 };
  const now = months[months.length - 1] ?? blank;
  const prev = months[months.length - 2] ?? blank;
  return { revenue, cogsAcc, opexAcc, rev, cogs, opex, gross: rev - cogs, net: rev - cogs - opex, months, now, prev };
}

export function balance(d: Data) {
  const assets = leafs(d, (r) => r.kind === 'asset');
  const liabs = leafs(d, (r) => r.kind === 'liability');
  const eq = leafs(d, (r) => r.kind === 'equity');
  const assetsT = sum(assets, (r) => r.closingMinor);
  const liabsT = -sum(liabs, (r) => r.closingMinor);
  const eqT = -sum(eq, (r) => r.closingMinor);
  const profit = income(d).net;
  const right = liabsT + eqT + profit;
  const cash = sum(assets.filter((a) => a.code.startsWith('11')), (r) => r.closingMinor);
  return { assets, liabs, eq, assetsT, liabsT, eqT, profit, right, diff: assetsT - right, cash, worth: assetsT - liabsT };
}

/** Who owes you, by age: not due yet, then 1-30, 31-60, 61-90 and over 90 days late. */
export const AGE_BANDS = ['notDue', 'd1', 'd31', 'd61', 'd91'] as const;
export function aged(d: Data) {
  const rows = Object.entries(CUSTOMER_FACTS).map(([id, c]) => {
    const b = [c.balanceMinor - c.overdueMinor, 0, 0, 0, 0];
    if (c.overdueMinor) b[c.daysLate > 90 ? 4 : c.daysLate > 60 ? 3 : c.daysLate > 30 ? 2 : 1]! += c.overdueMinor;
    return { id, name: d.customers.find((k) => k.id === id)?.name ?? id, ...c, bands: b };
  }).sort((p, q) => q.overdueMinor - p.overdueMinor || q.balanceMinor - p.balanceMinor);
  const bands = AGE_BANDS.map((_, i) => sum(rows, (r) => r.bands[i]!));
  const total = sum(rows, (r) => r.balanceMinor);
  const overdue = sum(rows, (r) => r.overdueMinor);
  return { rows, bands, total, overdue, late: rows.filter((r) => r.overdueMinor > 0) };
}

export function vat(d: Data) {
  const rows = [...d.vatMonths].reverse().map((v) => ({ month: v.month, out: v.ledgerOutputMinor, in: v.ledgerInputMinor, due: v.ledgerDueMinor, returnDueOn: v.returnDueOn, ended: v.ended }));
  const last = rows[rows.length - 1];
  const prev = rows[rows.length - 2];
  return { rows, out: sum(rows, (r) => r.out), in: sum(rows, (r) => r.in), due: sum(rows, (r) => r.due), last, prev };
}

const sold = (d: Data) => d.orders.filter((o) => o.status !== 'cancelled');
const mOf = (o: Order) => o.createdAt.slice(0, 7);

export function byCustomer(d: Data) {
  const k = monthKeys(3);
  const map = new Map<string, { id: string; name: string; total: number; n: number; now: number; last: number; months: number[]; orders: Order[] }>();
  for (const o of sold(d)) {
    const e = map.get(o.customerId) ?? { id: o.customerId, name: d.customers.find((c) => c.id === o.customerId)?.name ?? o.customerId, total: 0, n: 0, now: 0, last: 0, months: k.lastN.map(() => 0), orders: [] };
    const v = withVat(o);
    e.total += v; e.n += 1; e.orders.push(o);
    if (mOf(o) === k.now) e.now += v;
    if (mOf(o) === k.last) e.last += v;
    const i = k.lastN.indexOf(mOf(o)); if (i >= 0) e.months[i]! += v;
    map.set(o.customerId, e);
  }
  const rows = [...map.values()].sort((a, b) => b.total - a.total);
  return { rows, total: sum(rows, (r) => r.total), now: sum(rows, (r) => r.now), last: sum(rows, (r) => r.last), months: k.lastN.map((_, i) => sum(rows, (r) => r.months[i]!)), keys: k.lastN };
}

export function byItem(d: Data) {
  const k = monthKeys(3);
  const map = new Map<string, { id: string; value: number; qty: number; cost: number; now: number; last: number; months: number[] }>();
  for (const o of sold(d)) for (const l of o.lines) {
    const e = map.get(l.itemId) ?? { id: l.itemId, value: 0, qty: 0, cost: 0, now: 0, last: 0, months: k.lastN.map(() => 0) };
    const v = l.qty * l.unitPriceMinor;
    e.value += v; e.qty += l.qty; e.cost += l.qty * (COST[l.itemId] ?? 0);
    if (mOf(o) === k.now) e.now += v;
    if (mOf(o) === k.last) e.last += v;
    const i = k.lastN.indexOf(mOf(o)); if (i >= 0) e.months[i]! += v;
    map.set(l.itemId, e);
  }
  const rows = [...map.values()].map((r) => ({ ...r, gp: r.value - r.cost, item: d.items.find((i) => i.id === r.id) })).sort((a, b) => b.value - a.value);
  const value = sum(rows, (r) => r.value);
  const gp = sum(rows, (r) => r.gp);
  return { rows, value, gp, cost: value - gp, now: sum(rows, (r) => r.now), last: sum(rows, (r) => r.last), months: k.lastN.map((_, i) => sum(rows, (r) => r.months[i]!)), keys: k.lastN };
}

export function stockValue(d: Data) {
  const items = d.items.map((i) => {
    const qty = onHand(d, i.id);
    return { id: i.id, item: i, qty, unit: COST[i.id] ?? 0, value: qty * (COST[i.id] ?? 0), atPrice: qty * (PRICE[i.id] ?? 0), low: i.reorderLevel !== null && qty <= (i.reorderLevel ?? 0) };
  }).sort((a, b) => b.value - a.value);
  const houses = d.warehouses.map((w) => {
    const rows = d.stock.filter((s) => s.warehouseId === w.id && s.onHand).map((s) => ({ id: s.itemId, item: d.items.find((i) => i.id === s.itemId), qty: s.onHand, unit: COST[s.itemId] ?? 0, value: s.onHand * (COST[s.itemId] ?? 0) })).sort((a, b) => b.value - a.value);
    return { id: w.id, name: w.name, rows, value: sum(rows, (r) => r.value) };
  }).sort((a, b) => b.value - a.value);
  const value = sum(items, (r) => r.value);
  const atPrice = sum(items, (r) => r.atPrice);
  return { items, houses, value, atPrice, low: items.filter((r) => r.low) };
}

/** One headline figure per report, with its trend (oldest first) and its change from last month, where the data keeps one. */
export function headline(id: RepId, d: Data): { value: number; trend: number[] | null; change: number | null; label: string } {
  switch (id) {
    case 'income': { const x = income(d); return { value: x.net, trend: x.months.map((m) => m.gp), change: change(x.now.gp, x.prev.gp), label: 'netProfitYear' }; }
    case 'balance': { const x = balance(d); return { value: x.worth, trend: null, change: null, label: 'netWorth' }; }
    case 'aged': { const x = aged(d); return { value: x.overdue, trend: null, change: null, label: 'lateNow' }; }
    case 'vat': { const x = vat(d); return { value: x.last?.due ?? 0, trend: x.rows.map((r) => r.due), change: x.last && x.prev ? change(x.last.due, x.prev.due) : null, label: 'vatLastMonth' }; }
    case 'bycustomer': { const x = byCustomer(d); return { value: x.total, trend: x.months, change: change(x.now, x.last), label: 'salesWithVatAll' }; }
    case 'byitem': { const x = byItem(d); return { value: x.gp, trend: x.months, change: change(x.now, x.last), label: 'grossProfitItems' }; }
    default: { const x = stockValue(d); return { value: x.value, trend: null, change: null, label: 'stockAtCost' }; }
  }
}

// Favourites and "last run" are kept in this browser only (a sample page; the real library keeps them per person).
const read = (k: string): Record<string, string> => { try { return JSON.parse(localStorage.getItem(k) ?? '{}') as Record<string, string>; } catch { return {}; } };
const write = (k: string, v: Record<string, string>) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage off: nothing kept */ } };
export const runs = () => read('bx-xr-runs');
export const markRun = (id: string) => write('bx-xr-runs', { ...runs(), [id]: new Date().toISOString() });
export const favs = () => read('bx-xr-favs');
export const setFav = (id: string, on: boolean) => { const f = favs(); if (on) f[id] = '1'; else delete f[id]; write('bx-xr-favs', f); };
