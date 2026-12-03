import { getOnce } from './live/cache';
import { useCallback, useEffect, useState } from 'react';
import type { LedgerEntry, TreasuryAccount, TrialBalanceRow, VatMonth } from '@erp/shared';
import { api } from '../lib/api';
import { demoMode } from '../lib/demo';
import { ensureMoney, liveDueWeekMinor, liveLateOutMinor, liveOwedOutMinor, moneyState } from './live/money';
import { addNew, PAGE, restPages } from './live/paging';
import { allCustFacts, owedInKnown } from './live/sales';

/** Sample history (past orders, customers, purchase orders, transfers, counts, stock moves) is for the sample build and the Lab only.
 *  On real data (bellvox-app) only the company's own rows show. */
export const SAMPLE = demoMode;
const ifSample = <T,>(xs: T[]): T[] => (SAMPLE ? xs : []);

// Data for the new ERP screens (bx). Live data comes through the sample build's API, under the real rules. The sample build holds only
// two sales orders and three customers, which cannot show a working list; so this layer adds a fixed sample history: earlier orders
// and four more customers (PAST_*), marked `past: true`. Past orders open read only; every action works on the live ones.

export type Status = 'open' | 'stock_requested' | 'approved' | 'delivered' | 'cancelled';
export type Line = { itemId: string; qty: number; unitPriceMinor: number; /** Real data: the item's own VAT rate (null: the company's default). */ vatRateId?: string | null };
export type Order = {
  id: string; number: string; customerId: string; warehouseId: string; status: Status; lines: Line[]; totalMinor: number;
  createdAt: string; createdBy: string; requestId: string | null; requestNumber: string | null; past: boolean;
};
export type Customer = { id: string; name: string; contact: string; phone: string; city: string; address: string };
export type Item = { id: string; sku: string; name: string; nameAr: string; uom: string; reorderLevel: number | null };
export type Warehouse = { id: string; name: string; nameAr?: string; /** A hold area (quarantine, returns; sql/124): its stock is never offered. */ holdArea?: boolean };
export type StockRow = { itemId: string; warehouseId: string; onHand: number; available: number };
export type Req = { id: string; number: string; requesterId: string; requesterName: string; warehouseId: string; reason: string; status: string; lines: { itemId: string; qty: number }[]; createdAt: string };
export type PO = { id: string; number: string; supplierId: string; warehouseId?: string; status: string; createdAt: string; receivedAt?: string | null; createdBy?: string; lines: { itemId: string; qty: number; unitCostMinor: number }[]; past?: boolean };
export type Move = { id: number; itemId: string; warehouseId: string; qty: number; kind: string; requestId: string | null; requestNumber?: string | null; ref: string | null; postedBy: string; postedAt: string };
export type Transfer = { id: string; number: string; requesterId: string; fromWarehouseId: string; toWarehouseId: string; reason: string; status: string; createdAt: string; decidedAt: string | null; dispatchedAt: string | null; receivedAt: string | null; lines: { itemId: string; qty: number }[]; past?: boolean };
export type Count = { id: string; number: string; itemId: string; warehouseId: string; countedQty: number; expectedQty: number; delta: number; reason: string; status: string; requesterId: string; createdAt: string; past?: boolean };
export type Supplier = { id: string; name: string; contact: string; phone: string; city: string; address?: string };

const DAY = 86_400_000;
const ago = (d: number, h = 10) => new Date(Date.now() - d * DAY - h * 3_600_000).toISOString();
export const PRICE: Record<string, number> = { i1: 5500, i2: 3200, i3: 1200, i4: 24000, i5: 9500 };

export const PAST_CUSTOMERS: Customer[] = [
  { id: 'x4', name: 'Delta Pharmacies', contact: 'Hany Lotfy', phone: '+20 40 333 1022', city: 'Tanta', address: '14 El-Geish St, Tanta' },
  { id: 'x5', name: 'Nile Valley Clinics', contact: 'Dina Farouk', phone: '+20 2 2735 4410', city: 'Cairo', address: '9 Road 233, Maadi, Cairo' },
  { id: 'x6', name: 'Cairo Beauty House', contact: 'Rana Samir', phone: '+20 2 3761 2208', city: 'Giza', address: '31 Mosadak St, Dokki, Giza' },
  { id: 'x7', name: 'Alex Medical Supply', contact: 'Tarek Nabil', phone: '+20 3 4870 915', city: 'Alexandria', address: '5 Fouad St, Alexandria' },
];
/** A fixed earlier history (deterministic, so the pictures and checks are stable). */
function pastOrders(): Order[] {
  const who = ['c1', 'c2', 'x4', 'x5', 'c3', 'x6', 'c1', 'x7', 'x4', 'c2', 'x5', 'c1'];
  const its = ['i1', 'i3', 'i2', 'i4', 'i5'];
  const out: Order[] = [];
  for (let k = 0; k < 24; k++) {
    const n = 2 + (k % 3);
    const lines: Line[] = Array.from({ length: n }, (_, j) => { const id = its[(k + j * 2) % its.length]!; return { itemId: id, qty: (((k * 7 + j * 13) % 40) + 5) * 10, unitPriceMinor: PRICE[id]! }; });
    const status: Status = k === 5 || k === 17 ? 'cancelled' : k === 2 ? 'approved' : 'delivered';
    out.push({
      id: `p${k + 1}`, number: `SO-${String(9001 + k)}`.replace('SO-9', 'SO-8'), customerId: who[k % who.length]!, warehouseId: k % 4 === 3 ? 'w2' : 'w1',
      status, lines, totalMinor: lines.reduce((s, l) => s + l.qty * l.unitPriceMinor, 0), createdAt: ago(3 + k * 2.6), createdBy: k % 2 ? 'u3' : 'u1',
      requestId: null, requestNumber: status === 'cancelled' ? null : `OUT-${String(9001 + k).replace('9', '8')}`, past: true,
    });
  }
  return out;
}
const PAST = pastOrders();
export const COST: Record<string, number> = { i1: 3600, i2: 2100, i3: 800, i4: 16500, i5: 6200 };
/** Earlier purchase orders (read only, like the past sales orders): the sample company has only one live purchase order. */
function pastPOs(): PO[] {
  const who = ['s1', 's2', 's3', 's1', 's2'];
  const its = ['i3', 'i2', 'i1', 'i5', 'i4'];
  return Array.from({ length: 12 }, (_, k) => {
    const n = 1 + (k % 3);
    const lines = Array.from({ length: n }, (_, j) => { const id = its[(k + j) % its.length]!; return { itemId: id, qty: (((k * 5 + j * 11) % 30) + 10) * 10, unitCostMinor: COST[id]! }; });
    const at = ago(4 + k * 5.3);
    const status = k === 7 ? 'cancelled' : 'received';
    return { id: `pp${k + 1}`, number: `PO-${String(8001 + k)}`, supplierId: who[k % who.length]!, warehouseId: k % 3 === 2 ? 'w2' : 'w1', status, createdAt: at, receivedAt: status === 'received' ? new Date(new Date(at).getTime() + 3 * DAY).toISOString() : null, createdBy: k % 2 ? 'u2' : 'u1', lines, past: true };
  });
}
export const PAST_POS = pastPOs();
/** Supplier facts the sample build does not keep (what we owe, terms). */
export const SUPPLIER_FACTS: Record<string, { owedMinor: number; dueSoonMinor: number; termsDays: number }> = SAMPLE ? {
  s1: { owedMinor: 2850000, dueSoonMinor: 2850000, termsDays: 30 }, s2: { owedMinor: 6860000, dueSoonMinor: 6860000, termsDays: 45 }, s3: { owedMinor: 0, dueSoonMinor: 0, termsDays: 30 },
} : {};
/** Earlier transfers and counts (read only): the sample company starts with none. */
export const PAST_TRANSFERS: Transfer[] = [
  { id: 'pt1', number: 'TR-008012', requesterId: 'u3', fromWarehouseId: 'w1', toWarehouseId: 'w2', reason: 'Stock for the Alexandria orders', status: 'received', createdAt: ago(6), decidedAt: ago(6, 6), dispatchedAt: ago(5), receivedAt: ago(4), lines: [{ itemId: 'i3', qty: 120 }, { itemId: 'i2', qty: 24 }], past: true },
  { id: 'pt2', number: 'TR-008011', requesterId: 'u2', fromWarehouseId: 'w2', toWarehouseId: 'w1', reason: 'Return extra pallets to Cairo', status: 'received', createdAt: ago(15), decidedAt: ago(15, 4), dispatchedAt: ago(14), receivedAt: ago(13), lines: [{ itemId: 'i4', qty: 6 }], past: true },
  { id: 'pt3', number: 'TR-008010', requesterId: 'u3', fromWarehouseId: 'w1', toWarehouseId: 'w2', reason: 'Gloves for the Alexandria team', status: 'rejected', createdAt: ago(22), decidedAt: ago(22, 5), dispatchedAt: null, receivedAt: null, lines: [{ itemId: 'i1', qty: 200 }], past: true },
];
export const PAST_COUNTS: Count[] = [
  { id: 'pc1', number: 'ADJ-0812', itemId: 'i2', warehouseId: 'w1', countedQty: 92, expectedQty: 96, delta: -4, reason: 'Monthly count: 4 rolls damaged', status: 'applied', requesterId: 'u3', createdAt: ago(9), past: true },
  { id: 'pc2', number: 'ADJ-0811', itemId: 'i3', warehouseId: 'w2', countedQty: 310, expectedQty: 300, delta: 10, reason: 'Monthly count: a carton box was not booked', status: 'applied', requesterId: 'u2', createdAt: ago(9, 14), past: true },
  { id: 'pc3', number: 'ADJ-0810', itemId: 'i5', warehouseId: 'w1', countedQty: 15, expectedQty: 20, delta: -5, reason: 'Count did not match; counted again', status: 'rejected', requesterId: 'u3', createdAt: ago(38), past: true },
];
export const poTotal = (p: PO) => p.lines.reduce((s, l) => s + l.qty * l.unitCostMinor, 0);

/** Customer facts that the sample build does not hold (balance, credit limit, overdue, salesperson): fixed sample values. */
export const CUSTOMER_FACTS: Record<string, { balanceMinor: number; overdueMinor: number; daysLate: number; limitMinor: number; salesperson: string }> = SAMPLE ? {
  c1: { balanceMinor: 8200000, overdueMinor: 0, daysLate: 0, limitMinor: 25000000, salesperson: 'Mona Saeed' },
  c2: { balanceMinor: 6400000, overdueMinor: 2100000, daysLate: 18, limitMinor: 15000000, salesperson: 'Karim Adel' },
  c3: { balanceMinor: 1250000, overdueMinor: 0, daysLate: 0, limitMinor: 10000000, salesperson: 'Mona Saeed' },
  x4: { balanceMinor: 4040000, overdueMinor: 3220000, daysLate: 34, limitMinor: 8000000, salesperson: 'Karim Adel' },
  x5: { balanceMinor: 2380000, overdueMinor: 0, daysLate: 0, limitMinor: 12000000, salesperson: 'Mona Saeed' },
  x6: { balanceMinor: 960000, overdueMinor: 0, daysLate: 0, limitMinor: 6000000, salesperson: 'Layla Hassan' },
  x7: { balanceMinor: 3150000, overdueMinor: 640000, daysLate: 9, limitMinor: 9000000, salesperson: 'Karim Adel' },
} : {};
export const BILLS_DUE = !SAMPLE ? [] : [
  { id: 's2', name: 'Nile Industrial Trading', amountMinor: 6860000, inDays: 2 },
  { id: 's1', name: 'Delta Packaging Supplies', amountMinor: 2850000, inDays: 5 },
];
export const PEOPLE: Record<string, { name: string; nameAr: string }> = {
  u1: { name: 'Layla Hassan', nameAr: 'ليلى حسن' }, u2: { name: 'Karim Adel', nameAr: 'كريم عادل' }, u3: { name: 'Mona Saeed', nameAr: 'منى سعيد' },
};

const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthStart = (back = 0) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() - back, 1); };
const monthEnd = (back = 0) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() - back + 1, 0); };

/** Sample stock movements that match the sample history (erp-master, 2 Dec 2026: "days of cover" must be real). Every delivered
 *  past sales order issues its lines the day after the order; every received past purchase order receives its lines; and one opening
 *  receipt per item and warehouse, dated before all of them, makes the ledger add up to today's stock exactly (on hand itself comes
 *  from the stock table and does not change). Ids are negative so they never clash with real ledger rows. Read only, like the rest of
 *  the sample history. */
function pastMoves(stock: StockRow[], live: Move[]): Move[] {
  const out: Move[] = [];
  let id = -1;
  const at = (iso: string, days: number) => new Date(Math.min(new Date(iso).getTime() + days * DAY, Date.now() - 3_600_000)).toISOString();
  for (const o of PAST) {
    if (o.status !== 'delivered') continue;
    for (const l of o.lines) out.push({ id: id--, itemId: l.itemId, warehouseId: o.warehouseId, qty: -l.qty, kind: 'issue', requestId: null, requestNumber: o.requestNumber ?? null, ref: o.number, postedBy: o.createdBy ?? 'u1', postedAt: at(o.createdAt, 1) });
  }
  for (const p of PAST_POS) {
    if (p.status !== 'received' || !p.receivedAt) continue;
    for (const l of p.lines) out.push({ id: id--, itemId: l.itemId, warehouseId: p.warehouseId ?? 'w1', qty: l.qty, kind: 'receipt', requestId: null, requestNumber: null, ref: p.number, postedBy: p.createdBy ?? 'u1', postedAt: p.receivedAt });
  }
  const first = [...out, ...live].reduce((m, x) => Math.min(m, new Date(x.postedAt).getTime()), Date.now());
  const opening = new Date(first - 2 * DAY).toISOString();
  const keys = new Set([...stock.map((s) => `${s.itemId}|${s.warehouseId}`), ...out.map((m) => `${m.itemId}|${m.warehouseId}`)]);
  for (const k of keys) {
    const [itemId, warehouseId] = k.split('|') as [string, string];
    const now = stock.filter((s) => s.itemId === itemId && s.warehouseId === warehouseId).reduce((n, s) => n + s.onHand, 0);
    const moved = [...out, ...live].filter((m) => m.itemId === itemId && m.warehouseId === warehouseId).reduce((n, m) => n + m.qty, 0);
    const open = now - moved;
    if (open !== 0) out.push({ id: id--, itemId, warehouseId, qty: open, kind: open > 0 ? 'receipt' : 'issue', requestId: null, requestNumber: null, ref: 'OPENING', postedBy: 'u1', postedAt: opening });
  }
  return out;
}
export type Data = {
  orders: Order[]; customers: Customer[]; items: Item[]; warehouses: Warehouse[]; stock: StockRow[]; reqs: Req[]; pos: PO[]; suppliers: Supplier[]; ledger: Move[]; transfers: Transfer[]; counts: Count[]; entries: LedgerEntry[]; vatMonths: VatMonth[];
  tbAll: TrialBalanceRow[]; months: { month: string; sales: number; cogs: number }[]; vatDueMinor: number;
  /** Real data only: sales in the same days of last month (1st to the same day), for a fair "this month so far" compare. */
  salesSameDaysLast?: number | null;
  /** Real data only: the company's cash boxes and bank accounts (GET /v1/treasury/accounts); [] when not readable. */
  treasury?: TreasuryAccount[];
  /** Real data only: true while the older pages of the long lists are still being read (bx/live/paging.ts). */
  loadingMore?: boolean;
};

/** A posting memo for people: quantities the database writes with three decimals ("receipt 5640.000 PO-0162") lose the trailing
 *  zeros ("receipt 5640 PO-0162"; "1.500" reads "1.5"). Real data only; the sample memos are already plain. */
const zeros = (m: string) => m.replace(/(-?\d+)\.(\d*?)0+(?!\d)/g, (_x, a: string, b: string) => (b ? `${a}.${b}` : a));
/** The stock posting memo the database writes ("{kind} {qty} {ref}", sql/046) in words: "issue -60.000 OUT-0387" reads
 *  "Goods issued: 60 · OUT-0387" (tester #22, 3 Dec 2026: memos were still technical). Other memos only lose the trailing zeros. */
const STOCK_MEMO: Record<string, string> = { receipt: 'Goods received', issue: 'Goods issued', adjust: 'Stock adjusted', transfer_out: 'Moved out', transfer_in: 'Moved in', return_in: 'Returned' };
export const plainMemo = (m: string | null): string | null => {
  if (m == null || SAMPLE) return m;
  const x = /^(receipt|issue|adjust|transfer_out|transfer_in|return_in) (-?\d+(?:\.\d+)?)(?: (.*))?$/.exec(m.trim());
  if (!x) return zeros(m);
  const n = Number(x[2]);
  const qty = Number.isFinite(n) ? (x[1] === 'adjust' ? n : Math.abs(n)).toLocaleString('en-US', { maximumFractionDigits: 3 }) : zeros(x[2]!);
  const ref = (x[3] ?? '').trim();
  return `${STOCK_MEMO[x[1]!]}: ${x[1] === 'adjust' && n > 0 ? '+' : ''}${qty}${ref ? ` · ${ref}` : ''}`;
};
/** The same for an entry and its lines. */
export const plainEntry = (e: LedgerEntry): LedgerEntry => (SAMPLE ? e : { ...e, memo: plainMemo(e.memo), ...(e.lines ? { lines: e.lines.map((l) => ({ ...l, memo: plainMemo(l.memo) })) } : {}) });

/** This year's VAT months, newest first. The API dates a month '2026-11-01'; the pages key it 'YYYY-MM' (as the sample build does). On
 *  real data the months before the company became VAT registered (GET /v1/core/org/vat, as the old VAT settings read it) are left out:
 *  nothing can be filed for them. */
async function vatMonthsOfYear(): Promise<VatMonth[]> {
  const y = new Date().getFullYear();
  const [xs, reg] = await Promise.all([
    Promise.all(Array.from({ length: new Date().getMonth() + 1 }, (_, k) => getOnce<VatMonth>(`/v1/accounting/vat-months/${y}-${pad(k + 1)}`).catch(() => null))),
    SAMPLE ? Promise.resolve(null) : getOnce<{ vatRegistered?: boolean; vatFrom?: string | null }>('/v1/core/org/vat').catch(() => null),
  ]);
  const from = reg?.vatFrom ? String(reg.vatFrom).slice(0, 7) : '';
  return xs.filter((x): x is VatMonth => !!x && typeof x === 'object')
    .map((x) => ({ ...x, month: String(x.month ?? '').slice(0, 7), end: String(x.end ?? '').slice(0, 10), returnDueOn: String(x.returnDueOn ?? '').slice(0, 10) }))
    .filter((x) => SAMPLE || !reg || (reg.vatRegistered !== false && (!from || x.month >= from)))
    .reverse();
}

export function useData() {
  const [tick, setTick] = useState(0);
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  // A reload draws again from the short read cache (live/cache.ts): every saved change empties it (lib/api.ts afterChange), so
  // data is fresh after a change; a redraw when late data arrives (LiveSync) must not read everything again.
  const reload = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    let live = true;
    const tb = (from: Date, to: Date) => getOnce<TrialBalanceRow[]>(`/v1/accounting/trial-balance?from=${ymd(from)}&to=${ymd(to)}`).catch(() => [] as TrialBalanceRow[]);
    const leafMove = (rows: TrialBalanceRow[], f: (r: TrialBalanceRow) => boolean) => rows.filter((r) => r.isLeaf && f(r)).reduce((s, r) => s + (r.creditMinor - r.debitMinor), 0);
    void Promise.all([
      getOnce<Omit<Order, 'past'>[]>('/v1/sales/orders'), getOnce<Customer[]>('/v1/sales/customers'), getOnce<Item[]>('/v1/inventory/items'),
      getOnce<Warehouse[]>('/v1/inventory/warehouses'), getOnce<StockRow[]>('/v1/inventory/stock'), getOnce<Req[]>('/v1/inventory/requests'),
      getOnce<PO[]>('/v1/purchasing/orders'), getOnce<Supplier[]>('/v1/purchasing/suppliers').catch(() => [] as Supplier[]),
      Promise.all([getOnce<Move[]>('/v1/inventory/ledger').catch(() => [] as Move[]), getOnce<Transfer[]>('/v1/inventory/transfers').catch(() => [] as Transfer[]), getOnce<Count[]>('/v1/inventory/adjustments').catch(() => [] as Count[]),
        getOnce<LedgerEntry[]>('/v1/accounting/entries').catch(() => [] as LedgerEntry[]),
        vatMonthsOfYear()]), tb(new Date(2000, 0, 1), new Date()),
      Promise.all([5, 4, 3, 2, 1, 0].map(async (back) => { const rows = await tb(monthStart(back), back ? monthEnd(back) : new Date()); return { month: ymd(monthStart(back)).slice(0, 7), sales: leafMove(rows, (r) => r.kind === 'revenue'), cogs: -leafMove(rows, (r) => r.kind === 'expense' && r.code.startsWith('51')) }; })),
      getOnce<{ dueMinor: number }>(`/v1/finance/vat-summary?from=${ymd(monthStart(1))}&to=${ymd(monthEnd(1))}`).catch(() => ({ dueMinor: 0 })),
      SAMPLE ? Promise.resolve([] as TreasuryAccount[]) : getOnce<unknown>('/v1/treasury/accounts').then((x) => (Array.isArray(x) ? (x as TreasuryAccount[]) : []), () => [] as TreasuryAccount[]),
      SAMPLE ? Promise.resolve(null) : (async () => { const s = monthStart(1); const e = new Date(s.getFullYear(), s.getMonth(), Math.min(new Date().getDate(), monthEnd(1).getDate())); return leafMove(await tb(s, e), (r) => r.kind === 'revenue'); })(),
    ]).then(([orders0, customers, items, warehouses, stock, reqs, pos, suppliers, [ledger, transfers, counts, entries, vatMonths], tbAll, months, vat, treasuryRows, sameDays]) => {
      if (!live) return;
      // Real data: each order line carries its item's own VAT rate, so the order's VAT is worked out as its invoice will be.
      const itemVat = new Map(items.map((i) => [i.id, (i as { vatRateId?: string | null }).vatRateId ?? null]));
      const withItemVat = (o: Omit<Order, 'past'>): Omit<Order, 'past'> => (SAMPLE ? o : { ...o, lines: (o.lines ?? []).map((l) => ({ ...l, vatRateId: itemVat.get(l.itemId) ?? null })) });
      const orders = orders0.map(withItemVat);
      // Real data: the lists the API pages (?offset=) are read to the end after the first page is drawn, so every page opens at once
      // and the lists then hold every row (tester #20, 3 Dec 2026: they stopped at 200 or 300). Pages say "Loading…" meanwhile.
      const full = [orders.length >= PAGE.orders, reqs.length >= PAGE.requests, pos.length >= PAGE.purchaseOrders, ledger.length >= PAGE.ledger, transfers.length >= PAGE.transfers, counts.length >= PAGE.adjustments, entries.length >= PAGE.entries].some(Boolean);
      setD({
        orders: [...orders.map((o) => ({ ...o, past: false })), ...ifSample(PAST)].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        // Real data: an item without an Arabic name shows its English name on Arabic pages (the column was empty: tester, 3 Dec 2026).
        // The API gives no Arabic unit name, so units stay as kept.
        customers: [...customers, ...ifSample(PAST_CUSTOMERS)], items: SAMPLE ? items : items.map((i) => ({ ...i, nameAr: i.nameAr?.trim() ? i.nameAr : i.name })), warehouses, stock, reqs, suppliers, ledger: [...ledger, ...ifSample(pastMoves(stock, ledger))].sort((a, b) => b.postedAt.localeCompare(a.postedAt)), transfers: [...transfers, ...ifSample(PAST_TRANSFERS)], counts: [...counts, ...ifSample(PAST_COUNTS)], entries: SAMPLE ? entries : entries.map(plainEntry), vatMonths,
        pos: [...pos.map((p) => ({ ...p, past: false })), ...ifSample(PAST_POS)].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), tbAll, months, vatDueMinor: vat.dueMinor, salesSameDaysLast: sameDays, treasury: treasuryRows,
        loadingMore: !SAMPLE && full,
      });
      if (SAMPLE || !full) return;
      void Promise.all([
        restPages<Omit<Order, 'past'>>('/v1/sales/orders', PAGE.orders, orders.length), restPages<Req>('/v1/inventory/requests', PAGE.requests, reqs.length),
        restPages<PO>('/v1/purchasing/orders', PAGE.purchaseOrders, pos.length), restPages<Move>('/v1/inventory/ledger', PAGE.ledger, ledger.length),
        restPages<Transfer>('/v1/inventory/transfers', PAGE.transfers, transfers.length), restPages<Count>('/v1/inventory/adjustments', PAGE.adjustments, counts.length),
        restPages<LedgerEntry>('/v1/accounting/entries', PAGE.entries, entries.length),
      ]).then(([mo, mr, mp, ml, mt, mc, me]) => {
        if (!live) return;
        const newest = <T extends { createdAt: string }>(xs: T[]) => xs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setD((x) => (x ? {
          ...x, loadingMore: false,
          orders: newest(addNew(x.orders, mo.map((o) => ({ ...withItemVat(o), past: false })))), reqs: addNew(x.reqs, mr),
          pos: newest(addNew(x.pos, mp.map((p) => ({ ...p, past: false })))), ledger: addNew(x.ledger, ml).sort((a, b) => b.postedAt.localeCompare(a.postedAt)),
          transfers: addNew(x.transfers, mt), counts: addNew(x.counts, mc), entries: addNew(x.entries, me.map(plainEntry)),
        } : x));
      }, () => { if (live) setD((x) => (x ? { ...x, loadingMore: false } : x)); });
    }, (e) => { if (live) setErr(e instanceof Error ? e.message : String(e)); });
    return () => { live = false; };
  }, [tick]);
  return { d, err, reload };
}

/** Figures from the books (trial balance from the start to today). */
/** The cash and bank accounts in the trial balance. The sample chart keeps them under 11; a real company's chart may not, so on real
 *  data they are the ledger accounts of its treasury accounts (bx/live/money.ts), else the asset accounts named cash, bank or safe. */
export function cashRows(d: Data): TrialBalanceRow[] {
  const leaf = d.tbAll.filter((r) => r.isLeaf && r.kind === 'asset');
  if (SAMPLE) return leaf.filter((r) => r.code.startsWith('11'));
  const treasury = d.treasury?.length ? d.treasury : moneyState().treasury;
  if (treasury.length) {
    // One row per ledger account behind the treasury accounts; an account the trial balance does not list yet (no movement) still
    // shows, with the treasury's own balance.
    const out = new Map<string, TrialBalanceRow>();
    for (const t of treasury) {
      if (out.has(t.ledgerAccountId)) continue;
      const r = leaf.find((x) => x.accountId === t.ledgerAccountId);
      out.set(t.ledgerAccountId, r ?? { accountId: t.ledgerAccountId, code: t.code, name: t.name, nameAr: t.nameAr, kind: 'asset', parentId: null, isLeaf: true, currency: t.currency, openingMinor: 0, debitMinor: 0, creditMinor: 0, closingMinor: Number(t.balanceMinor) || 0 });
    }
    return [...out.values()];
  }
  return leaf.filter((r) => /cash|bank|safe|نقد|بنك|خزين|صندوق/i.test(`${r.name} ${r.nameAr ?? ''}`));
}

/** A cash or bank account's kind: the treasury account's own kind on real data, the sample chart's 1101 (cash) otherwise. */
export function cashKindOf(d: Data, r: TrialBalanceRow): 'bank' | 'cash' | 'clearing' {
  const t = (d.treasury?.length ? d.treasury : moneyState().treasury).find((x) => x.ledgerAccountId === r.accountId);
  if (t) return t.kind === 'cash' ? 'cash' : t.kind === 'clearing' ? 'clearing' : 'bank';
  return r.code === '1101' ? 'cash' : 'bank';
}

export function figures(d: Data) {
  const bal = (f: (r: TrialBalanceRow) => boolean) => d.tbAll.filter((r) => r.isLeaf && f(r)).reduce((s, r) => s + r.closingMinor, 0);
  const cash = cashRows(d).reduce((s, r) => s + r.closingMinor, 0);
  void bal;
  // Owed to you and owed by you come from the customer and supplier facts, the same source as the Sales and Purchasing pages
  // (erp-master, 2 Dec 2026: the trial balance gave 244,350 and 72,000 here, against 263,800 and 97,100 there). On real data both
  // must come from one source: receivables and payables in the ledger are the sum of the open invoices and bills, so the new UI never
  // shows two truths.
  // On real data (bellvox-app) both come from the open items (bx/live/sales.ts): what is left on each customer invoice, and on each
  // supplier bill and expense (what you owe: bx/live/money.ts, the same source as the Purchasing and Money pages). knownIn / knownOut
  // are false when that could not be read (hide the figure).
  if (!SAMPLE) queueMicrotask(ensureMoney);
  const cf = allCustFacts().map(([, c]) => c);
  const owedIn = cf.reduce((s, c) => s + c.balanceMinor, 0);
  const owedOut = SAMPLE ? Object.values(SUPPLIER_FACTS).reduce((s, x) => s + x.owedMinor, 0) : liveOwedOutMinor();
  const now = d.months[d.months.length - 1] ?? { sales: 0, cogs: 0 };
  const last = d.months[d.months.length - 2] ?? { sales: 0, cogs: 0 };
  const gp = now.sales - now.cogs;
  return {
    cash, owedIn, owedOut, afterOpen: cash + owedIn - owedOut, salesNow: now.sales, salesChange: SAMPLE ? (last.sales ? Math.round(((now.sales - last.sales) / last.sales) * 100) : null) : d.salesSameDaysLast ? Math.round(((now.sales - d.salesSameDaysLast) / d.salesSameDaysLast) * 100) : null,
    gp, margin: now.sales ? Math.round((gp / now.sales) * 100) : null,
    overdueIn: cf.reduce((s, c) => s + c.overdueMinor, 0),
    /** Of what you owe, what is already late (real data; the sample has none). dueWeek counts it too. */
    lateOut: SAMPLE ? 0 : liveLateOutMinor(),
    dueWeek: SAMPLE ? BILLS_DUE.filter((b) => b.inDays <= 7).reduce((s, b) => s + b.amountMinor, 0) : liveDueWeekMinor(),
    knownIn: owedInKnown(), knownOut: SAMPLE || (moneyState().state === 'ready' && moneyState().openOk),
  };
}

/** Physical stock on hand (the sum of the warehouses). It used to add up "available" (on hand minus reserved), so the total did not
 * match the warehouse columns (erp-master, 1 Dec 2026). Free stock is `freeQty`. */
export const onHand = (d: Data, itemId: string, warehouseId?: string) =>
  d.stock.filter((s) => s.itemId === itemId && (!warehouseId || s.warehouseId === warehouseId)).reduce((n, s) => n + s.onHand, 0);
/** Stock not reserved for an approved request (on hand minus reserved). */
export const freeQty = (d: Data, itemId: string, warehouseId?: string) =>
  d.stock.filter((s) => s.itemId === itemId && (!warehouseId || s.warehouseId === warehouseId)).reduce((n, s) => n + s.available, 0);
export const itemOf = (d: Data, id: string) => d.items.find((i) => i.id === id);
export const customerOf = (d: Data, id: string) => d.customers.find((c) => c.id === id);
/** The warehouse's name in the page's language (Arabic when the page is Arabic and the warehouse has an Arabic name, sql/105). The
 * language is read from the page (`lib/i18n.tsx` sets it), so the many callers need not pass it. */
export const warehouseName = (d: Data, id: string) => {
  const w = d.warehouses.find((x) => x.id === id);
  if (!w) return id;
  const ar = typeof document !== 'undefined' && document.documentElement.lang === 'ar';
  return ar && w.nameAr ? w.nameAr : w.name;
};
export const lowItems = (d: Data) => d.items.filter((i) => i.reorderLevel !== null && onHand(d, i.id) <= (i.reorderLevel ?? 0));
export const vatOf = (minor: number) => Math.round(minor * 0.14);

export const act = {
  requestStock: (id: string) => api<Order>(`/v1/sales/orders/${id}/request-stock`, { method: 'POST' }),
  cancel: (id: string) => api<Order>(`/v1/sales/orders/${id}/cancel`, { method: 'POST' }),
  issue: (id: string) => api<Req>(`/v1/inventory/requests/${id}/issue`, { method: 'POST' }),
  transfer: (id: string, action: 'approve' | 'reject' | 'dispatch' | 'receive') => api<Transfer>(`/v1/inventory/transfers/${id}/${action}`, { method: 'POST', body: JSON.stringify({ comment: '' }) }),
  count: (id: string, action: 'approve' | 'reject') => api<Count>(`/v1/inventory/adjustments/${id}/${action}`, { method: 'POST', body: JSON.stringify({ comment: '' }) }),
  receive: (id: string) => api<PO>(`/v1/purchasing/orders/${id}/receive`, { method: 'POST' }),
  decide: (id: string, action: 'approve' | 'reject') => api<Req>(`/v1/inventory/requests/${id}/${action}`, { method: 'POST', body: JSON.stringify({ comment: '' }) }),
};
export const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Sample: days each item's usual supplier needs to deliver (the sample build keeps no lead times). */
export const LEAD_DAYS: Record<string, number> = { i1: 7, i2: 5, i3: 10, i4: 14, i5: 6 };
/** Units that went out in the last 30 days, from the stock's own movements (so the pace agrees with the stock levels). Company-wide:
 *  issues only (a transfer moves stock, it is not used). One branch: issues and transfers out of it. */
export function usedOut30(d: Data, itemId: string, warehouseId?: string) {
  const from = Date.now() - 30 * DAY;
  return d.ledger.filter((m) => m.itemId === itemId && m.qty < 0 && new Date(m.postedAt).getTime() >= from
    && (warehouseId ? m.warehouseId === warehouseId && (m.kind === 'issue' || m.kind === 'transfer_out') : m.kind === 'issue'))
    .reduce((n, m) => n - m.qty, 0);
}
/** Days the free stock lasts at the last 30 days' pace; null when nothing went out in 30 days (no guess). */
export function coverDays(d: Data, itemId: string, warehouseId?: string) {
  const perDay = usedOut30(d, itemId, warehouseId) / 30;
  return perDay > 0 ? Math.floor(freeQty(d, itemId, warehouseId) / perDay) : null;
}
export type StockVerdict = 'problem' | 'watch' | 'ok';
/** The one stock verdict for the new screens (erp-master, 2 Dec 2026), using both signals so "Enough" never sits next to "lasts 2
 *  days": Problem when on hand is at or below the reorder level, or the stock lasts less than the supplier's lead time; Watch when it
 *  lasts less than the lead time plus 7 days; otherwise Enough. With no use in 30 days, only the reorder level counts. */
export function stockVerdict(d: Data, itemId: string, warehouseId?: string): { v: StockVerdict; days: number | null; lead: number } {
  const item = itemOf(d, itemId);
  const lead = LEAD_DAYS[itemId] ?? 7;
  const days = coverDays(d, itemId, warehouseId);
  const atReorder = item?.reorderLevel != null && onHand(d, itemId, warehouseId) <= item.reorderLevel;
  const v: StockVerdict = atReorder || (days !== null && days < lead) ? 'problem' : days !== null && days < lead + 7 ? 'watch' : 'ok';
  return { v, days, lead };
}
