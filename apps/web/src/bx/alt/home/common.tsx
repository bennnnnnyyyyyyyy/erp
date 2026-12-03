import { useState } from 'react';
import { useLiveMoney } from '../../live/money';
import { allCustFacts, billsDue, useLiveSales } from '../../live/sales';
import { act, COST, customerOf, type Data, errText, type Item, itemOf, onHand, PEOPLE, poTotal, stockVerdict, SUPPLIER_FACTS, warehouseName } from '../../data';
import { Bars, ShareBars } from '../../kit/viz';
import { type Go, useFmt, whole } from '../../Shell';
import { type Key, useT } from '../../words';
import { useW } from '../kit';
import { HW } from './words';

// Shared parts of the home section's new versions (F, G, H): what needs the owner, the counts, the charts the owner can choose, and a
// small store for each page's own layout (localStorage, keys start with bx.alt.home.).

/** Real data: draws a home page again when the sales money (bx/live/sales.ts) and the money owed (bx/live/money.ts) arrive. Does
 *  nothing in the sample build. */
export function useLiveHome() {
  useLiveSales();
  useLiveMoney();
}

/** The signed-in person in the sample company (the owner). */
export const ME = 'u1';

/** A page's own layout, kept in this browser: read once, saved on every change. */
export function useStored<T extends object>(key: string, start: T): [T, (v: T) => void, () => void] {
  const full = `bx.alt.home.${key}`;
  const [v, setV] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(full);
      return raw ? { ...start, ...(JSON.parse(raw) as Partial<T>) } : start;
    } catch {
      return start;
    }
  });
  const save = (n: T) => {
    setV(n);
    try { localStorage.setItem(full, JSON.stringify(n)); } catch { /* storage is off: the change still shows until the page closes */ }
  };
  const reset = () => {
    setV(start);
    try { localStorage.removeItem(full); } catch { /* storage is off */ }
  };
  return [v, save, reset];
}

/** Moves one entry of a list up or down (for arranging cards). */
export function move<T>(list: T[], x: T, by: -1 | 1): T[] {
  const i = list.indexOf(x);
  const j = i + by;
  if (i < 0 || j < 0 || j >= list.length) return list;
  const out = [...list];
  out[i] = list[j]!;
  out[j] = x;
  return out;
}

/** Approve or reject a stock request (the real call), with a message after. */
export function useDecide(reload: () => void) {
  const { t } = useT();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const decide = async (id: string, n: string, a: 'approve' | 'reject') => {
    try {
      await act.decide(id, a);
      setMsg({ ok: true, text: t(a === 'approve' ? 'approvedMsg' : 'rejectedMsg', { n }) });
    } catch (e) {
      setMsg({ ok: false, text: t('failed', { why: errText(e) }) });
    }
    reload();
  };
  return { msg, setMsg, decide };
}

/** Items with a stock problem by the one verdict (stockVerdict in data.ts): out of stock, at or below the reorder level, or lasting
 *  less than the supplier's lead time. Home's "low stock" list and count use it. */
export const stockProblems = (d: Data) => d.items.filter((i) => onHand(d, i.id) <= 0 || stockVerdict(d, i.id).v === 'problem');
/** The line for one problem item: "is low" when out or at the reorder level, "runs out soon" when only the days are short. */
export function problemTitle(t: ReturnType<typeof useT>['t'], d: Data, i: Item, ar: boolean) {
  const left = onHand(d, i.id), { days, lead } = stockVerdict(d, i.id), item = ar ? i.nameAr : i.name;
  return left > 0 && !(i.reorderLevel !== null && left <= i.reorderLevel) && days !== null
    ? t('soonStock', { item, left, days, lead }) : t('lowStock', { item, left, level: i.reorderLevel ?? 0 });
}

export type NeedKind = 'request' | 'late' | 'bill' | 'low' | 'vat';
/** One thing that needs the owner. `days`: below 0 is late by that many days, 0 is today, above 0 is due in that many days. */
export type Need = { key: string; kind: NeedKind; title: string; meta: string; to: string; days: number; amount?: number; /** The customer or supplier a late payment or a bill is about (versions I-K show it without repeating the days). */ who?: string; reqId?: string; reqNo?: string; mine?: boolean };

export function useNeeds(d: Data): Need[] {
  const { t, ar } = useT();
  const f = useFmt();
  const out: Need[] = [];
  for (const r of d.reqs.filter((x) => x.status === 'submitted')) {
    const p = PEOPLE[r.requesterId];
    out.push({
      key: r.id, kind: 'request', days: 0, reqId: r.id, reqNo: r.number, mine: r.requesterId === ME, to: `/bx/stock/requests/${r.id}`,
      title: `${t('stockReq', { n: r.number })} · ${r.lines.map((l) => `${l.qty} × ${ar ? itemOf(d, l.itemId)?.nameAr : itemOf(d, l.itemId)?.name}`).join(ar ? '، ' : ', ')}`,
      meta: t('byWho', { who: p ? (ar ? p.nameAr : p.name) : r.requesterName, where: warehouseName(d, r.warehouseId) }),
    });
  }
  for (const [id, c] of allCustFacts().filter(([, c]) => c.overdueMinor > 0).sort((a, b) => b[1].daysLate - a[1].daysLate)) {
    out.push({ key: `late-${id}`, kind: 'late', who: customerOf(d, id)?.name ?? id, days: -c.daysLate, amount: c.overdueMinor, to: `/bx/sales/customers/${id}`, title: t('lateCustomer', { name: customerOf(d, id)?.name ?? id, days: c.daysLate }), meta: whole(c.overdueMinor) });
  }
  for (const b of billsDue(d)) out.push({ key: `bill-${b.id}`, kind: 'bill', who: b.name, days: b.inDays, amount: b.amountMinor, to: `/bx/buy/suppliers/${b.id}`, title: t('billDue', { name: b.name, days: b.inDays }), meta: whole(b.amountMinor) });
  for (const i of stockProblems(d)) out.push({ key: `low-${i.id}`, kind: 'low', days: 0, to: `/bx/stock/items/${i.id}`, title: problemTitle(t, d, i, ar), meta: i.sku });
  if (d.vatDueMinor > 0) {
    const m = d.months[d.months.length - 2]?.month ?? '';
    out.push({ key: 'vat', kind: 'vat', days: 3, amount: d.vatDueMinor, to: m ? `/bx/acc/vat/${m}` : '/bx/acc/vat', title: t('vatDue', { month: m ? f.month(m) : '' }), meta: whole(d.vatDueMinor) });
  }
  return out;
}

/** The counts of work in progress, by group, each opening the filtered list behind it. `bad`: a count above 0 is a problem. */
export type Cue = { k: Key; n: number; to: string; watch?: boolean; bad?: boolean };
export function cuesOf(d: Data): { h: Key; items: Cue[] }[] {
  const count = (s: string) => d.orders.filter((o) => o.status === s).length;
  const recentDelivered = d.orders.filter((o) => o.status === 'delivered' && Date.now() - new Date(o.createdAt).getTime() < 14 * 86_400_000).length;
  return [
    { h: 'ongoingSales', items: [{ k: 'cueOpen', n: count('open'), to: '/bx/sales/orders?view=open' }, { k: 'cueWaiting', n: count('stock_requested'), to: '/bx/sales/orders?view=waiting', watch: true }, { k: 'cueToShip', n: count('approved'), to: '/bx/sales/orders?view=ready', watch: true }, { k: 'cueToInvoice', n: recentDelivered, to: '/bx/sales/orders?view=delivered' }] },
    { h: 'ongoingPurchases', items: [{ k: 'cueToReceive', n: d.pos.filter((p) => p.status === 'ordered').length, to: '/bx/buy/orders?view=ordered' }, { k: 'cueBills', n: billsDue(d).length, to: '/bx/buy/bills', watch: true }] },
    { h: 'stockWork', items: [{ k: 'cueRequests', n: d.reqs.filter((r) => r.status === 'submitted').length, watch: true, to: '/bx/stock/requests?view=submitted' }, { k: 'cueReady', n: d.reqs.filter((r) => r.status === 'approved').length, to: '/bx/stock/requests?view=approved' }, { k: 'cueLow', n: stockProblems(d).length, bad: true, to: '/bx/stock/items?view=low' }] },
  ];
}

/** The reports a home page links to (the report pages are built). */
export const REPORT_LINKS: { id: string; title: Key; about: Key }[] = [
  { id: 'income', title: 'rIncome', about: 'rIncomeAbout' }, { id: 'balance', title: 'rBalance', about: 'rBalanceAbout' },
  { id: 'aged', title: 'rAged', about: 'rAgedAbout' }, { id: 'vat', title: 'rVat', about: 'rVatAbout' },
  { id: 'bycustomer', title: 'rByCustomer', about: 'rByCustomerAbout' }, { id: 'byitem', title: 'rByItem', about: 'rByItemAbout' },
  { id: 'stockvalue', title: 'rStockValue', about: 'rStockValueAbout' },
];

/** Things the owner can start from Home; a page lets the owner pick which ones show. */
export type StartKey = 'newSale' | 'newPurchase' | 'receive' | 'askStock' | 'payment' | 'newCustomer' | 'newItem' | 'transfer' | 'count' | 'vat';
export const STARTS: { k: StartKey; to: string }[] = [
  { k: 'newSale', to: '/bx/sales/orders/new' }, { k: 'newPurchase', to: '/bx/soon/newPurchaseOrder' }, { k: 'receive', to: '/bx/buy/orders?view=ordered' },
  { k: 'askStock', to: '/bx/stock/requests' }, { k: 'payment', to: '/bx/soon/recordPayment' }, { k: 'newCustomer', to: '/bx/sales/customers' },
  { k: 'newItem', to: '/bx/stock/items' }, { k: 'transfer', to: '/bx/stock/transfers' }, { k: 'count', to: '/bx/stock/counts' }, { k: 'vat', to: '/bx/acc/vat' },
];

/** Month key (YYYY-MM) of a date. */
const ym = (iso: string) => iso.slice(0, 7);
/** Purchases booked per month (purchase orders not cancelled), for the months on the chart. */
export const purchasesByMonth = (d: Data) => d.months.map((m) => d.pos.filter((p) => p.status !== 'cancelled' && ym(p.createdAt) === m.month).reduce((s, p) => s + poTotal(p), 0));
/** Orders and their value per month (orders not cancelled). */
export const ordersByMonth = (d: Data) => d.months.map((m) => { const os = d.orders.filter((o) => o.status !== 'cancelled' && ym(o.createdAt) === m.month); return { n: os.length, v: os.reduce((s, o) => s + o.totalMinor, 0) }; });

/** Sales per customer and per item over the last 92 days. */
export function topOf(d: Data) {
  const q = Date.now() - 92 * 86_400_000;
  const byCust = new Map<string, number>();
  const byItem = new Map<string, number>();
  for (const o of d.orders) {
    if (o.status === 'cancelled' || new Date(o.createdAt).getTime() < q) continue;
    byCust.set(o.customerId, (byCust.get(o.customerId) ?? 0) + o.totalMinor);
    for (const l of o.lines) byItem.set(l.itemId, (byItem.get(l.itemId) ?? 0) + l.qty * l.unitPriceMinor);
  }
  const sort = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]);
  return { customers: sort(byCust), items: sort(byItem) };
}
export const stockValueOf = (d: Data) => d.items.map((i) => [i.id, onHand(d, i.id) * (COST[i.id] ?? 0)] as [string, number]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);

/** Money owed by age: current, then 1-15, 16-30, 31-45 and over 45 days late (after Zoho Books' receivables panel). */
export function agesIn() {
  const b = [0, 0, 0, 0, 0];
  const add = (i: number, v: number) => { b[i] = (b[i] ?? 0) + v; };
  for (const [, c] of allCustFacts()) {
    add(0, Math.max(0, c.balanceMinor - c.overdueMinor));
    if (c.overdueMinor > 0) add(c.daysLate <= 15 ? 1 : c.daysLate <= 30 ? 2 : c.daysLate <= 45 ? 3 : 4, c.overdueMinor);
  }
  return b;
}
/** What we owe by age: the sample bills are all due soon (none late). */
export function agesOut() {
  const total = Object.values(SUPPLIER_FACTS).reduce((s, x) => s + x.owedMinor, 0);
  return [total, 0, 0, 0, 0];
}

export type ChartKey = 'salesCost' | 'profit' | 'inOut' | 'topCustomers' | 'topItems' | 'stockValue';
export const CHARTS: ChartKey[] = ['salesCost', 'profit', 'inOut', 'topCustomers', 'topItems', 'stockValue'];

/** One chart the owner picks: by month (bars) or a top list (share bars). Each opens the list or report behind it. */
export function HomeChart({ d, which, go, height = 160 }: { d: Data; which: ChartKey; go: Go; height?: number }) {
  const { t } = useW(HW);
  const { ar } = useT();
  const f = useFmt();
  const labels = d.months.map((m) => f.month(m.month));
  if (which === 'salesCost') return <Bars labels={labels} height={height} series={[{ name: t('sales'), values: d.months.map((m) => m.sales), tone: 'a' }, { name: t('costOfGoods'), values: d.months.map((m) => m.cogs), tone: 'b' }]} />;
  if (which === 'profit') return <Bars labels={labels} height={height} series={[{ name: t('grossProfit'), values: d.months.map((m) => m.sales - m.cogs), tone: 'c' }]} />;
  if (which === 'inOut') return <Bars labels={labels} height={height} series={[{ name: t('sales'), values: d.months.map((m) => m.sales), tone: 'a' }, { name: t('purchases'), values: purchasesByMonth(d), tone: 'b' }]} />;
  const top = topOf(d);
  const rows =
    which === 'topCustomers' ? top.customers.slice(0, 6).map(([id, v]) => ({ k: id, label: customerOf(d, id)?.name ?? id, value: v, onClick: () => go(`/bx/sales/customers/${id}`) }))
    : which === 'topItems' ? top.items.slice(0, 6).map(([id, v]) => ({ k: id, label: (ar ? itemOf(d, id)?.nameAr : itemOf(d, id)?.name) ?? id, value: v, onClick: () => go(`/bx/stock/items/${id}`) }))
    : stockValueOf(d).slice(0, 6).map(([id, v]) => ({ k: id, label: (ar ? itemOf(d, id)?.nameAr : itemOf(d, id)?.name) ?? id, value: v, onClick: () => go(`/bx/stock/items/${id}`) }));
  return rows.length ? <ShareBars rows={rows} fmt={whole} /> : <p className="bx-muted">{t('noData')}</p>;
}
/** The report behind each chart (its "see more"). */
export const CHART_REPORT: Record<ChartKey, string> = { salesCost: '/bx/reports/income', profit: '/bx/reports/income', inOut: '/bx/reports/income', topCustomers: '/bx/reports/bycustomer', topItems: '/bx/reports/byitem', stockValue: '/bx/reports/stockvalue' };
export const CHART_NAME: Record<ChartKey, keyof typeof HW> = { salesCost: 'chSalesCost', profit: 'chProfit', inOut: 'chInOut', topCustomers: 'chTopCustomers', topItems: 'chTopItems', stockValue: 'chStockValue' };

/** A short money figure for tight places (EGP 1.2m, EGP 640k). */
export function shortMoney(minor: number) {
  const v = Math.round(minor / 100);
  const a = Math.abs(v);
  if (a >= 1_000_000) return `EGP ${(v / 1_000_000).toFixed(1)}m`;
  if (a >= 10_000) return `EGP ${Math.round(v / 1000)}k`;
  return `EGP ${v.toLocaleString('en-US')}`;
}

