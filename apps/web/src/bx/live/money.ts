import { getOnce } from './cache';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { AccountLine, TreasuryAccount } from '@erp/shared';
import { api } from '../../lib/api';
import type { Payment } from '../areas/money';
import type { Bill } from '../areas/purchasing';
import { type Data, plainMemo, type PO, SAMPLE } from '../data';
import { allPages, PAGE } from './paging';

// Real money and purchasing data for the new screens on real data (bellvox-app, BX_LIVE=1; track-c L3, 3 Dec 2026). In the sample
// build and the Lab (SAMPLE) nothing here is fetched and the pages keep their sample data. Read only: the same GET calls the old UI
// makes. Each call fails on its own: a refused or missing endpoint gives an empty list, never a sample figure.
//   payments        GET /v1/finance/payments (the newest 300)
//   supplier bills  GET /v1/purchasing/supplier-invoices (the newest 250)
//   owed and due    GET /v1/finance/open-items?direction=out (what is still owed on each bill and expense)
//   invoice names   GET /v1/sales/invoices (only to name the customer of a payment in and the invoice it pays)
//   bank and cash   GET /v1/treasury/accounts, and per account GET /v1/treasury/accounts/:id/lines (on demand)

type LivePay = {
  id: string; number: string; direction: 'in' | 'out'; amountMinor: number; currency: string; paidOn: string; method: string;
  customerInvoiceId: string | null; supplierInvoiceId: string | null; expenseId: string | null; targetNumber: string | null;
  note: string | null; status: string; createdAt: string;
};
type LiveBillLine = { orderLineId: string; qty: number; unitCostMinor: number; taxRate?: number; netMinor?: number; taxMinor?: number };
type LiveBill = {
  id: string; number: string; supplierId: string; orderId: string; invoiceDate: string; dueDate: string | null; currency: string; createdAt: string;
  lines: LiveBillLine[]; netMinor?: number; taxMinor?: number; totalMinor: number;
};
export type OpenItem = { kind: 'customer_invoice' | 'supplier_invoice' | 'expense'; id: string; number: string; partyId: string | null; currency: string; totalMinor: number; paidMinor: number; leftMinor: number; dueDate: string; daysOverdue: number };
type LiveInvoice = { id: string; number: string; customerId: string; invoiceDate: string; dueDate: string | null; totalMinor: number };

type Store = {
  state: 'idle' | 'ready';
  payments: LivePay[]; bills: LiveBill[]; openOut: OpenItem[]; openOk: boolean; invoices: LiveInvoice[]; treasury: TreasuryAccount[];
  /** The calls that failed (shown as a plain note, never a crash). */
  failed: string[];
  /** Goes up each time a load ends, so pages know to draw again. */
  v: number;
};
const EMPTY: Store = { state: 'idle', payments: [], bills: [], openOut: [], openOk: false, invoices: [], treasury: [], failed: [], v: 0 };
let store: Store = EMPTY;
let loading = false;
const subs = new Set<() => void>();
const emit = () => { for (const f of subs) f(); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const snap = () => store;

const asList = <T,>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);
/** One list; with `size`, every page of a list the API pages (?offset=, bx/live/paging.ts: payments and bills stopped at 300 / 250). */
async function get<T>(path: string, name: string, failed: string[], size?: number): Promise<{ rows: T[]; ok: boolean }> {
  try { return { rows: size ? await allPages<T>(path, size) : asList<T>(await getOnce<unknown>(path)), ok: true }; } catch { failed.push(name); return { rows: [], ok: false }; }
}

/** Starts the one load of this page load (nothing in the sample build). Safe to call while drawing: it tells the pages only when the
 *  load ends. */
export function ensureMoney() {
  if (SAMPLE || loading || store.state === 'ready') return;
  // Not part of the store object, so starting a load while a page draws changes nothing the pages read.
  loading = true;
  const failed: string[] = [];
  void Promise.all([
    get<LivePay>('/v1/finance/payments', 'payments', failed, PAGE.payments),
    get<LiveBill>('/v1/purchasing/supplier-invoices', 'bills', failed, PAGE.bills),
    get<OpenItem>('/v1/finance/open-items?direction=out', 'openItems', failed),
    get<LiveInvoice>('/v1/sales/invoices', 'invoices', failed, PAGE.invoices),
    get<TreasuryAccount>('/v1/treasury/accounts', 'treasury', failed),
  ]).then(([p, b, o, i, t]) => {
    store = {
      state: 'ready', failed, v: store.v + 1, openOk: o.ok, invoices: i.rows, treasury: t.rows,
      payments: p.rows.filter((x) => x && x.status !== 'void'), bills: b.rows.filter((x) => x?.id), openOut: o.rows.filter((x) => x && x.leftMinor > 0),
    };
    loading = false;
    lines.clear();
    emit();
  });
}
/** Loads everything again (after a payment is recorded elsewhere). */
export function reloadMoney() {
  if (SAMPLE) return;
  if (loading) return;
  store = { ...store, state: 'idle' };
  ensureMoney();
}

/** The live money data; the page draws again when it arrives. In the sample build: an empty, unchanging store. */
export function useLiveMoney(): Store {
  const s = useSyncExternalStore(subscribe, snap, snap);
  useEffect(() => { ensureMoney(); }, []);
  return s;
}
/** Calls `reload` once the live money data arrives after the page was drawn (for the shared list pages, which keep their rows until
 *  the page's data changes). Draws nothing. */
export function LiveSync({ reload }: { reload: () => void }) {
  const s = useLiveMoney();
  const seen = useRef(s.v);
  useEffect(() => { if (s.v !== seen.current) { seen.current = s.v; reload(); } }, [s.v, reload]);
  return null;
}
export const moneyState = () => store;

// ---------------------------------------------------------------- shapes the pages already use

const DAY = 86_400_000;
const dayIso = (ymd: string | null | undefined) => (ymd ? (ymd.length === 10 ? `${ymd}T00:00:00.000Z` : ymd) : '');
type PoLine = { lineId?: string; itemId: string };

let billCache: { v: number; d: Data | null; rows: Bill[] } = { v: -1, d: null, rows: [] };
/** The real supplier bills in the Bill shape (newest first). What is left comes from the open items; if they could not be read, from
 *  the payments against each bill. */
export function liveBills(d: Data): Bill[] {
  ensureMoney();
  if (billCache.v === store.v && billCache.d === d) return billCache.rows;
  const now = Date.now();
  const open = new Map(store.openOut.filter((o) => o.kind === 'supplier_invoice').map((o) => [o.id, o.leftMinor]));
  const paidBy = new Map<string, { sum: number; at: string }>();
  for (const p of store.payments) {
    if (!p.supplierInvoiceId) continue;
    const e = paidBy.get(p.supplierInvoiceId);
    paidBy.set(p.supplierInvoiceId, { sum: (e?.sum ?? 0) + (Number(p.amountMinor) || 0), at: e && e.at > p.paidOn ? e.at : p.paidOn });
  }
  const rows = store.bills.map((b): Bill => {
    const po = d.pos.find((x) => x.id === b.orderId);
    const poLines = (po?.lines ?? []) as (PO['lines'][number] & PoLine)[];
    const lines = asList<LiveBillLine>(b.lines);
    const stub: PO = {
      id: b.orderId, number: po?.number ?? '—', supplierId: b.supplierId, warehouseId: po?.warehouseId, status: po?.status ?? 'received',
      createdAt: po?.createdAt ?? b.createdAt, receivedAt: po?.receivedAt ?? null, createdBy: po?.createdBy,
      lines: lines.map((l) => ({ itemId: poLines.find((x) => x.lineId === l.orderLineId)?.itemId ?? '', qty: Number(l.qty) || 0, unitCostMinor: Number(l.unitCostMinor) || 0 })),
    };
    const total = Number(b.totalMinor) || 0;
    const vat = Number(b.taxMinor) || 0;
    const paid = paidBy.get(b.id);
    const openMinor = Math.max(0, store.openOk ? (open.get(b.id) ?? 0) : total - (paid?.sum ?? 0));
    const date = dayIso(b.invoiceDate) || b.createdAt;
    const due = dayIso(b.dueDate) || date;
    const status: Bill['status'] = openMinor === 0 ? 'paid' : new Date(due).getTime() + DAY <= now ? 'overdue' : 'unpaid';
    return { id: b.id, number: b.number, po: stub, supplierId: b.supplierId, date, due, subMinor: total - vat, vatMinor: vat, status, openMinor, paidMinor: total - openMinor, paidAt: paid ? dayIso(paid.at) : null };
  });
  // Open expenses are bills to pay too (Home counts them from the same open items): shown beside the supplier invoices, with their own
  // number, so the bills page never says 0 while Home says there are bills to pay.
  // Open supplier bills older than the newest the bill list holds are added from the open items too, so every page that adds up what
  // we owe (Home, Who to pay, Suppliers, the bills list) counts the same open items (tester, 3 Dec 2026: four different "you owe").
  const have = new Set(rows.map((b) => b.id));
  for (const o of store.openOut) {
    if ((o.kind !== 'expense' && o.kind !== 'supplier_invoice') || have.has(o.id)) continue;
    const due = dayIso(o.dueDate) || new Date().toISOString();
    const stub: PO = { id: '', number: '—', supplierId: o.partyId ?? '', status: 'received', createdAt: due, receivedAt: null, lines: [] } as unknown as PO;
    rows.push({ id: o.id, number: o.number, po: stub, supplierId: o.partyId ?? '', date: due, due, subMinor: o.totalMinor, vatMinor: 0, status: o.leftMinor === 0 ? 'paid' : o.daysOverdue > 0 ? 'overdue' : 'unpaid', openMinor: o.leftMinor, paidMinor: o.paidMinor, paidAt: null });
  }
  rows.sort((a, b) => b.date.localeCompare(a.date));
  billCache = { v: store.v, d, rows };
  return rows;
}
/** One real bill's lines with their own VAT (the shape the bill page shows). */
export function liveBillLines(id: string): LiveBillLine[] {
  return asList<LiveBillLine>(store.bills.find((b) => b.id === id)?.lines);
}

let payCache: { v: number; d: Data | null; rows: Payment[] } = { v: -1, d: null, rows: [] };
const METHOD: Record<string, Payment['method']> = { bank: 'bank', cash: 'cash', cheque: 'cheque', card: 'bank', other: 'bank' };
/** The real payments (in and out) in the Payment shape, newest first. A payment does not name its bank or cash account (accountCode ''). */
export function livePayments(d: Data): Payment[] {
  ensureMoney();
  if (payCache.v === store.v && payCache.d === d) return payCache.rows;
  const inv = new Map(store.invoices.map((i) => [i.id, i]));
  const bill = new Map(store.bills.map((b) => [b.id, b]));
  const cust = (id: string | undefined) => (id ? d.customers.find((c) => c.id === id)?.name : undefined);
  const supp = (id: string | undefined) => (id ? d.suppliers.find((s) => s.id === id)?.name : undefined);
  const rows = store.payments.map((p): Payment => {
    const i = p.customerInvoiceId ? inv.get(p.customerInvoiceId) : undefined;
    const b = p.supplierInvoiceId ? bill.get(p.supplierInvoiceId) : undefined;
    const partyId = p.direction === 'in' ? i?.customerId : b?.supplierId;
    const party = (p.direction === 'in' ? cust(partyId) : supp(partyId)) ?? (p.expenseId ? (p.note ?? '—') : '—');
    return {
      id: p.id, number: p.number, dir: p.direction === 'in' ? 'in' : 'out', party,
      partyTo: partyId ? (p.direction === 'in' ? `/bx/sales/customers/${partyId}` : `/bx/buy/suppliers/${partyId}`) : '',
      docNumber: p.targetNumber ?? i?.number ?? b?.number ?? '—',
      docTo: p.customerInvoiceId ? `/bx/sales/invoices/${p.customerInvoiceId}` : p.supplierInvoiceId ? `/bx/buy/bills/${p.supplierInvoiceId}` : '',
      date: dayIso(p.paidOn) || p.createdAt, amountMinor: Number(p.amountMinor) || 0, method: METHOD[p.method] ?? 'bank', accountCode: '',
    };
  }).sort((a, b) => b.date.localeCompare(a.date));
  payCache = { v: store.v, d, rows };
  return rows;
}

/** The document a real payment settles, for the payment page: a sales invoice (what is open worked out from the payments read) or a
 *  supplier bill. */
export type LiveDoc = { id: string; number: string; to: string; date: string; due: string; totalMinor: number; openMinor: number; status: 'paid' | 'unpaid' | 'overdue'; partyId: string };
export function liveDocOf(d: Data, p: Payment): LiveDoc | undefined {
  const id = p.docTo.split('/').pop() ?? '';
  if (!id) return undefined;
  if (p.dir === 'out') {
    const b = liveBills(d).find((x) => x.id === id);
    return b ? { id: b.id, number: b.number, to: `/bx/buy/bills/${b.id}`, date: b.date, due: b.due, totalMinor: b.subMinor + b.vatMinor, openMinor: b.openMinor, status: b.status, partyId: b.supplierId } : undefined;
  }
  const i = store.invoices.find((x) => x.id === id);
  if (!i) return undefined;
  const total = Number(i.totalMinor) || 0;
  const paid = store.payments.filter((x) => x.customerInvoiceId === id).reduce((s, x) => s + (Number(x.amountMinor) || 0), 0);
  const open = Math.max(0, total - paid);
  const date = dayIso(i.invoiceDate);
  const due = dayIso(i.dueDate) || date;
  return { id, number: i.number, to: `/bx/sales/invoices/${id}`, date, due, totalMinor: total, openMinor: open, status: open === 0 ? 'paid' : new Date(due).getTime() + DAY <= Date.now() ? 'overdue' : 'unpaid', partyId: i.customerId };
}

/** What we owe a supplier, from the open items (bills and expenses): all of it, what is late or due within 7 days, the soonest due
 *  date (days from today; below 0 = late) and the supplier's own payment terms (null: the company default, not shown). */
export function liveSupplierFacts(d: Data, supplierId: string) {
  ensureMoney();
  const xs = store.openOut.filter((o) => o.partyId === supplierId);
  const now = Date.now();
  const inDays = (due: string) => Math.round((new Date(dayIso(due)).getTime() - now) / DAY);
  const owedMinor = xs.reduce((s, o) => s + o.leftMinor, 0);
  // Late and due this week are apart: "due soon" never counts a bill that is already late.
  const lateMinor = xs.filter((o) => inDays(o.dueDate) < 0).reduce((s, o) => s + o.leftMinor, 0);
  const dueSoonMinor = xs.filter((o) => { const n = inDays(o.dueDate); return n >= 0 && n <= 7; }).reduce((s, o) => s + o.leftMinor, 0);
  const next = [...xs].sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  const sup = d.suppliers.find((s) => s.id === supplierId) as { paymentTermsDays?: number | null } | undefined;
  const terms = typeof sup?.paymentTermsDays === 'number' ? sup.paymentTermsDays : null;
  return { owedMinor, lateMinor, dueSoonMinor, termsDays: terms, next: next ? { inDays: inDays(next.dueDate), amountMinor: xs.filter((o) => o.dueDate === next.dueDate).reduce((s, o) => s + o.leftMinor, 0) } : null };
}

/** All we owe a supplier (open bills and expenses). */
export const liveOwedMinor = (supplierId: string) => store.openOut.filter((o) => o.partyId === supplierId).reduce((s, o) => s + o.leftMinor, 0);

/** For Home (L1's figures()): all we owe (open bills and expenses), and what is late or due within 7 days. 0 until loaded. */
export const liveOwedOutMinor = () => store.openOut.reduce((s, o) => s + o.leftMinor, 0);
export const liveDueWeekMinor = () => store.openOut.filter((o) => o.daysOverdue <= 0 && new Date(dayIso(o.dueDate)).getTime() - Date.now() <= 7 * DAY).reduce((s, o) => s + o.leftMinor, 0);
/** Of that: what is already late (past its due date). */
export const liveLateOutMinor = () => store.openOut.filter((o) => o.daysOverdue > 0).reduce((s, o) => s + o.leftMinor, 0);

/** The treasury account behind a ledger account (bank and cash pages open by ledger account id). */
export const treasuryOf = (ledgerAccountId: string) => store.treasury.find((t) => t.ledgerAccountId === ledgerAccountId);

// An account's ledger lines, read once per account per page load (the last 12 months).
const lines = new Map<string, { state: 'loading' | 'ready'; rows: AccountLine[] }>();
const ymd = (t: number) => new Date(t).toISOString().slice(0, 10);
export function useAccountLines(treasuryId: string | undefined): AccountLine[] | null {
  useLiveMoney();
  const s = useSyncExternalStore(subscribe, () => (treasuryId ? lines.get(treasuryId) : undefined), () => undefined);
  useEffect(() => {
    if (SAMPLE || !treasuryId || lines.has(treasuryId)) return;
    lines.set(treasuryId, { state: 'loading', rows: [] });
    const to = Date.now();
    getOnce<{ lines?: AccountLine[] }>(`/v1/treasury/accounts/${treasuryId}/lines?from=${ymd(to - 365 * DAY)}&to=${ymd(to)}`)
      .then((r) => asList<AccountLine>(r?.lines), () => [] as AccountLine[])
      .then((rows) => { lines.set(treasuryId, { state: 'ready', rows: rows.filter((l) => !l.isOpening).map((l) => ({ ...l, memo: plainMemo(l.memo) })) }); emit(); });
  }, [treasuryId]);
  return s?.state === 'ready' ? s.rows : null;
}
