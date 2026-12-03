import { getOnce } from './cache';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { api } from '../../lib/api';
import { PAGE } from './paging';
import { BILLS_DUE, CUSTOMER_FACTS, type Data, SAMPLE } from '../data';

// Sales money on real data (bellvox-app, BX_LIVE=1): customer invoices, what is still owed on them (open items, in) and what the
// company owes (open items, out), and the customer payments (for "paid on"). The same endpoints the old screens read
// (sales/CustomerInvoices.tsx, finance/Finance.tsx, finance/Ageing.tsx). Fetched once per page load and shared by every page; reload
// fetches again. Each call that fails gives null, so its figures are hidden or show a plain empty state, never a sample figure. The
// sample build never loads them: every accessor here gives the sample facts there (CUSTOMER_FACTS, BILLS_DUE), unchanged.

export type LiveInvoiceLine = { id?: string; orderLineId?: string | null; qty: number; unitPriceMinor: number; taxRate?: number; netMinor?: number; taxMinor?: number; grossMinor?: number };
export type LiveInvoice = {
  id: string; number: string; orderId: string | null; customerId: string; invoiceDate: string; dueDate: string | null; currency: string; status: string;
  lines: LiveInvoiceLine[]; netMinor: number; taxMinor: number; grossMinor: number; createdAt: string;
};
export type OpenItem = {
  kind: 'customer_invoice' | 'supplier_invoice' | 'expense'; id: string; number: string; partyId: string | null; currency: string;
  totalMinor: number; paidMinor: number; leftMinor: number; dueDate: string; daysOverdue: number;
};
export type LivePayment = { id: string; direction: 'in' | 'out'; amountMinor: number; paidOn: string; customerInvoiceId: string | null; status: string };

export type LiveSales = {
  status: 'idle' | 'loading' | 'ready';
  /** null: the call failed (or has not answered yet). */
  invoices: LiveInvoice[] | null; openIn: OpenItem[] | null; openOut: OpenItem[] | null; payments: LivePayment[] | null;
  /** Invoices read one by one (older than the newest 200 the list holds); null = not found. */
  one: Record<string, LiveInvoice | null>;
  /** The company's money currency here: the one most rows use (totals never add two currencies). */
  currency: string;
  /** Goes up on every answer, so pages know to draw again. */
  version: number;
};

const n = (v: unknown) => (typeof v === 'number' ? v : Number(v)) || 0;
const s = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const arr = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object') : []);

function toInvoice(r: Record<string, unknown>): LiveInvoice {
  const lines = arr(r.lines).map((l): LiveInvoiceLine => ({
    id: s(l.id) || undefined, orderLineId: s(l.orderLineId) || null, qty: n(l.qty), unitPriceMinor: n(l.unitPriceMinor),
    taxRate: l.taxRate == null ? undefined : n(l.taxRate), netMinor: l.netMinor == null ? undefined : n(l.netMinor),
    taxMinor: l.taxMinor == null ? undefined : n(l.taxMinor), grossMinor: l.grossMinor == null ? undefined : n(l.grossMinor),
  }));
  const gross = r.grossMinor != null ? n(r.grossMinor) : n(r.totalMinor);
  const tax = r.taxMinor != null ? n(r.taxMinor) : lines.reduce((x, l) => x + (l.taxMinor ?? 0), 0);
  return {
    id: s(r.id), number: s(r.number), orderId: s(r.orderId) || null, customerId: s(r.customerId), invoiceDate: s(r.invoiceDate).slice(0, 10),
    dueDate: s(r.dueDate).slice(0, 10) || null, currency: s(r.currency), status: s(r.status), lines,
    netMinor: r.netMinor != null ? n(r.netMinor) : gross - tax, taxMinor: tax, grossMinor: gross, createdAt: s(r.createdAt),
  };
}
const toOpen = (r: Record<string, unknown>): OpenItem => ({
  kind: (s(r.kind) || 'customer_invoice') as OpenItem['kind'], id: s(r.id), number: s(r.number), partyId: s(r.partyId) || null, currency: s(r.currency),
  totalMinor: n(r.totalMinor), paidMinor: n(r.paidMinor), leftMinor: r.leftMinor != null ? n(r.leftMinor) : n(r.totalMinor) - n(r.paidMinor),
  dueDate: s(r.dueDate).slice(0, 10), daysOverdue: Math.max(0, n(r.daysOverdue)),
});
const toPayment = (r: Record<string, unknown>): LivePayment => ({
  id: s(r.id), direction: s(r.direction) === 'out' ? 'out' : 'in', amountMinor: n(r.amountMinor), paidOn: s(r.paidOn).slice(0, 10),
  customerInvoiceId: s(r.customerInvoiceId) || null, status: s(r.status),
});

// One shared copy per page load.
let state: LiveSales = { status: 'idle', invoices: null, openIn: null, openOut: null, payments: null, one: {}, currency: '', version: 0 };
let failedAt = 0;
const asking = new Set<string>();
const subs = new Set<() => void>();
const set = (x: Partial<LiveSales>) => { state = { ...state, ...x, version: state.version + 1 }; for (const f of subs) f(); };

function mostUsed(xs: string[]) {
  const m = new Map<string, number>();
  for (const x of xs) if (x) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}
function load() {
  if (SAMPLE || state.status === 'loading') return;
  if (state.status === 'ready' && !(state.invoices === null && Date.now() - failedAt > 30_000)) return;
  state = { ...state, status: 'loading' };
  const get = <T,>(path: string, map: (r: Record<string, unknown>) => T) => getOnce<unknown>(path).then((v) => arr(v).map(map), () => null);
  // The invoice list comes 200 at a time (?offset=, as the old invoices page pages): read every page, so the list and its totals hold
  // all invoices (they added up only the newest 200: tester, 3 Dec 2026). Stops at 50 pages.
  const getAll = async <T,>(path: string, size: number, map: (r: Record<string, unknown>) => T): Promise<T[] | null> => {
    const out: T[] = [];
    for (let k = 0; k < 50; k++) {
      let page: Record<string, unknown>[];
      try { page = arr(await getOnce<unknown>(k ? `${path}?offset=${k * size}` : path)); } catch { return k ? out : null; }
      out.push(...page.map(map));
      if (page.length < size) break;
    }
    return out;
  };
  void Promise.all([
    getAll('/v1/sales/invoices', PAGE.invoices, toInvoice), get('/v1/finance/open-items?direction=in', toOpen), get('/v1/finance/open-items?direction=out', toOpen),
    getAll('/v1/finance/payments', PAGE.payments, toPayment),
  ]).then(([invoices, openIn, openOut, payments]) => {
    if (invoices === null) failedAt = Date.now();
    const currency = mostUsed([...(invoices ?? []).map((i) => i.currency), ...(openIn ?? []).map((o) => o.currency), ...(openOut ?? []).map((o) => o.currency)]);
    set({ status: 'ready', invoices, openIn, openOut, payments, currency });
  });
}
/** Fetch everything again (after a change elsewhere). */
export function reloadLiveSales() {
  if (SAMPLE) return;
  state = { ...state, status: 'idle', one: {} };
  load();
}
/** The live sales money now (starts loading on first use). Never used in the sample build. */
export function liveSales(): LiveSales {
  // Started after this render, never inside it (a page must not change other pages while it is drawn).
  if (!SAMPLE && (state.status === 'idle' || (state.status === 'ready' && state.invoices === null && Date.now() - failedAt > 30_000))) queueMicrotask(load);
  return state;
}
/** One invoice that is not in the list (the list holds the newest 200): read it once by its id. */
export function askInvoice(id: string) {
  if (SAMPLE || id in state.one || asking.has(id) || !/^[0-9a-f-]{36}$/i.test(id)) return;
  asking.add(id);
  void Promise.resolve().then(() => getOnce<unknown>(`/v1/sales/invoices/${id}`).then(
    (v) => (v && typeof v === 'object' ? toInvoice(v as Record<string, unknown>) : null),
    () => null,
  )).then((inv) => { asking.delete(id); set({ one: { ...state.one, [id]: inv } }); });
}
export const isAsking = (id: string) => asking.has(id);

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const snap = () => state.version;
/** For a page drawn from live sales money: draws again when an answer comes. */
export function useLiveSales(): LiveSales {
  useSyncExternalStore(subscribe, snap, snap);
  useEffect(() => { load(); }, []);
  return state;
}
/** For the shared list and record pages (bx/kit), which take their rows from the page data: when the live money answers after the
 *  page was drawn, it loads the page data again (reload), so the rows are worked out again. Draws nothing. */
export function LiveSync({ reload }: { reload: () => void }) {
  const v = useSyncExternalStore(subscribe, snap, snap);
  const first = useRef(v);
  useEffect(() => { load(); }, []);
  useEffect(() => { if (!SAMPLE && v !== first.current && state.status === 'ready') { first.current = v; reload(); } }, [v, reload]);
  return null;
}

// ---- Customer facts: what each customer owes, how much is late, how late (open items, in) ----

/** A customer's money facts. limitMinor and salesperson exist only in the sample build (no credit limit or salesperson is kept per
 *  customer yet): on real data they are 0 and '' and the pages hide them. ages: what is late, by 1-30, 31-60, 61-90, 90+ days. */
export type CustFacts = { balanceMinor: number; overdueMinor: number; daysLate: number; limitMinor: number; salesperson: string; ages?: [number, number, number, number] };
let factsCache: { v: number; m: Map<string, CustFacts> } | null = null;
function liveFacts(): Map<string, CustFacts> {
  const st = liveSales();
  if (factsCache && factsCache.v === st.version) return factsCache.m;
  const m = new Map<string, CustFacts>();
  for (const o of st.openIn ?? []) {
    if (o.kind !== 'customer_invoice' || !o.partyId || o.leftMinor <= 0 || (st.currency && o.currency !== st.currency)) continue;
    const x = m.get(o.partyId) ?? { balanceMinor: 0, overdueMinor: 0, daysLate: 0, limitMinor: 0, salesperson: '', ages: [0, 0, 0, 0] };
    x.balanceMinor += o.leftMinor;
    if (o.daysOverdue > 0) {
      x.overdueMinor += o.leftMinor;
      x.daysLate = Math.max(x.daysLate, o.daysOverdue);
      x.ages![o.daysOverdue > 90 ? 3 : o.daysOverdue > 60 ? 2 : o.daysOverdue > 30 ? 1 : 0] += o.leftMinor;
    }
    m.set(o.partyId, x);
  }
  factsCache = { v: st.version, m };
  return m;
}
/** One customer's money facts: the sample facts in the sample build, open items on real data. */
export const custFacts = (id: string): CustFacts | undefined => (SAMPLE ? CUSTOMER_FACTS[id] : liveFacts().get(id));
/** Every customer's money facts, by customer id. */
export const allCustFacts = (): [string, CustFacts][] => (SAMPLE ? Object.entries(CUSTOMER_FACTS) : [...liveFacts().entries()]);
/** On real data: true when what customers owe could be read (else the figures are hidden). Always true in the sample build. */
export const owedInKnown = () => SAMPLE || liveSales().openIn !== null;

// ---- What the company owes (open items, out) ----

export type BillDue = { id: string; name: string; amountMinor: number; inDays: number };
const DAY = 86_400_000;
const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
/** Whole days from today to a YYYY-MM-DD date (negative: late). */
export const daysUntil = (ymd: string) => Math.round((new Date(`${ymd}T00:00:00`).getTime() - today()) / DAY);
/** Open supplier bills and expenses in the company's currency. */
const openOut = () => { const st = liveSales(); return (st.openOut ?? []).filter((o) => o.leftMinor > 0 && (!st.currency || o.currency === st.currency)); };
// "You owe" and "due this week" themselves come from bx/live/money.ts (L3), the same source as the Purchasing and Money pages.
/** Supplier bills due within 7 days or late, one row per supplier (the soonest date), soonest first. Sample: BILLS_DUE. */
export function billsDue(d: Data): BillDue[] {
  if (SAMPLE) return BILLS_DUE;
  const m = new Map<string, BillDue>();
  for (const o of openOut()) {
    if (o.kind !== 'supplier_invoice' || !o.partyId || !o.dueDate) continue;
    const inDays = daysUntil(o.dueDate);
    if (inDays > 7) continue;
    const x = m.get(o.partyId) ?? { id: o.partyId, name: d.suppliers.find((p) => p.id === o.partyId)?.name ?? o.number, amountMinor: 0, inDays };
    x.amountMinor += o.leftMinor;
    x.inDays = Math.min(x.inDays, inDays);
    m.set(o.partyId, x);
  }
  return [...m.values()].sort((a, b) => a.inDays - b.inDays);
}
