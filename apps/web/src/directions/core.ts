import { useCallback, useEffect, useState } from 'react';
import type { TrialBalanceRow } from '@erp/shared';
import { api } from '../lib/api';
import { demoActor } from '../lib/demo';

// The data behind the three Directions (1 Dec 2026). Everything reads and writes through the sample build's API, under the same
// rules as the real app: a request is approved by someone other than the person who asked, only approved stock goes out, and so on.
// Where the sample build has no data (invoices, payments, due dates), the values below are marked as prototype values.

export type Item = { id: string; sku: string; name: string; nameAr: string; uom: string; reorderLevel: number | null };
export type Stock = { itemId: string; warehouseId: string; onHand: number; available: number };
export type Place = { id: string; name: string };
export type Party = { id: string; name: string; phone?: string; city?: string };
export type Req = { id: string; number: string; requesterId: string; requesterName: string; warehouseId: string; reason: string; status: string; lines: { itemId: string; qty: number }[]; createdAt: string };
export type Order = { id: string; number: string; customerId: string; warehouseId: string; status: string; totalMinor: number; currency: string; createdAt: string; lines: { itemId: string; qty: number; unitPriceMinor: number }[] };
export type PO = { id: string; number: string; supplierId: string; warehouseId: string; status: string; createdAt: string; lines: { itemId: string; qty: number; unitCostMinor: number }[] };

/** People in the sample company, and what each may do (the real roles: owner, admin = manager, member = warehouse). */
export const PEOPLE = [
  { id: 'u1', role: 'owner' as const, first: 'Layla', firstAr: 'ليلى' },
  { id: 'u2', role: 'admin' as const, first: 'Karim', firstAr: 'كريم' },
  { id: 'u3', role: 'member' as const, first: 'Mona', firstAr: 'منى' },
];
export type PersonId = 'u1' | 'u2' | 'u3';
export const canDecide = (id: PersonId) => id === 'u1' || id === 'u2';
/** A person's first name in the page's language (the sample data holds English names only). */
export const firstName = (id: string, fallback: string, ar: boolean) => { const p = PEOPLE.find((x) => x.id === id); return p ? (ar ? p.firstAr : p.first) : (fallback.split(' ')[0] ?? fallback); };

/** Prototype price list (the sample items carry no selling price). */
export const PRICE: Record<string, number> = { i1: 5500, i2: 3200, i3: 1200, i4: 24000, i5: 1800 };
/** Prototype money lists (the sample build has no due dates). Amounts in piastres. */
export const OWED_TO_US = [
  { id: 'c3', name: 'Delta Pharmacies', nameAr: 'صيدليات دلتا', amountMinor: 3220000, daysLate: 34 },
  { id: 'c2', name: 'Sphinx Retail Group', nameAr: 'مجموعة سفنكس للتجزئة', amountMinor: 2100000, daysLate: 18 },
  { id: 'c1', name: 'Al-Ahram Distribution', nameAr: 'الأهرام للتوزيع', amountMinor: 8200000, daysLate: 0 },
];
export const WE_OWE = [
  { id: 's2', name: 'Delta Plastics', nameAr: 'دلتا للبلاستيك', amountMinor: 6860000, inDays: 2 },
  { id: 's1', name: 'Nile Packaging Co.', nameAr: 'النيل للتغليف', amountMinor: 2850000, inDays: 5 },
];

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthStart = (back = 0) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() - back, 1); };
const monthEnd = (back = 0) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() - back + 1, 0); };

export function useBusiness() {
  const [tick, setTick] = useState(0);
  const [d, setD] = useState<null | {
    items: Item[]; stock: Stock[]; places: Place[]; customers: Party[]; suppliers: Party[]; reqs: Req[]; orders: Order[]; pos: PO[];
    tbAll: TrialBalanceRow[]; tbNow: TrialBalanceRow[]; tbLast: TrialBalanceRow[]; vatDueMinor: number;
  }>(null);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    let live = true;
    const tb = (from: string, to: string) => api<TrialBalanceRow[]>(`/v1/accounting/trial-balance?from=${from}&to=${to}`).catch(() => [] as TrialBalanceRow[]);
    void Promise.all([
      api<Item[]>('/v1/inventory/items'), api<Stock[]>('/v1/inventory/stock'), api<Place[]>('/v1/inventory/warehouses'),
      api<Party[]>('/v1/sales/customers'), api<Party[]>('/v1/purchasing/suppliers'), api<Req[]>('/v1/inventory/requests'),
      api<Order[]>('/v1/sales/orders'), api<PO[]>('/v1/purchasing/orders'),
      tb('2000-01-01', ymd(new Date())), tb(ymd(monthStart()), ymd(new Date())), tb(ymd(monthStart(1)), ymd(monthEnd(1))),
      api<{ dueMinor: number }>(`/v1/finance/vat-summary?from=${ymd(monthStart(1))}&to=${ymd(monthEnd(1))}`).catch(() => ({ dueMinor: 0 })),
    ]).then(([items, stock, places, customers, suppliers, reqs, orders, pos, tbAll, tbNow, tbLast, vat]) => {
      if (live) setD({ items, stock, places, customers, suppliers, reqs, orders, pos, tbAll, tbNow, tbLast, vatDueMinor: vat.dueMinor });
    });
    return () => { live = false; };
  }, [tick]);
  return { d, reload };
}
export type Biz = NonNullable<ReturnType<typeof useBusiness>['d']>;

/** The figures for "Am I OK? Am I making money?", from the books (trial balance). */
export function figures(b: Biz) {
  const leaf = (rows: TrialBalanceRow[], f: (r: TrialBalanceRow) => boolean) => rows.filter((r) => r.isLeaf && f(r));
  const bal = (rows: TrialBalanceRow[], f: (r: TrialBalanceRow) => boolean) => leaf(rows, f).reduce((s, r) => s + r.closingMinor, 0);
  const move = (rows: TrialBalanceRow[], f: (r: TrialBalanceRow) => boolean) => leaf(rows, f).reduce((s, r) => s + (r.creditMinor - r.debitMinor), 0);
  const cash = bal(b.tbAll, (r) => r.kind === 'asset' && r.code.startsWith('11'));
  const owedIn = bal(b.tbAll, (r) => r.kind === 'asset' && r.code.startsWith('12'));
  const owedOut = -bal(b.tbAll, (r) => r.kind === 'liability' && r.code.startsWith('21'));
  const sales = (rows: TrialBalanceRow[]) => move(rows, (r) => r.kind === 'revenue');
  const cogs = (rows: TrialBalanceRow[]) => -move(rows, (r) => r.kind === 'expense' && r.code.startsWith('51'));
  const soldNow = sales(b.tbNow); const soldLast = sales(b.tbLast);
  const keptNow = soldNow - cogs(b.tbNow); const keptLast = soldLast - cogs(b.tbLast);
  const later = cash + owedIn - owedOut;
  const change = (a: number, c: number) => (c ? Math.round(((a - c) / Math.abs(c)) * 100) : null);
  return { cash, owedIn, owedOut, later, tone: later < 0 ? 'bad' : later < cash ? 'watch' : 'good', soldNow, keptNow, soldChange: change(soldNow, soldLast), keptChange: change(keptNow, keptLast) } as const;
}

export const onHand = (b: Biz, itemId: string, warehouseId?: string) =>
  b.stock.filter((s) => s.itemId === itemId && (!warehouseId || s.warehouseId === warehouseId)).reduce((n, s) => n + s.available, 0);
export const runningOut = (b: Biz) => b.items.filter((i) => i.reorderLevel !== null && onHand(b, i.id) <= (i.reorderLevel ?? 0));
export const itemName = (b: Biz, id: string, ar: boolean) => { const i = b.items.find((x) => x.id === id); return i ? (ar && i.nameAr ? i.nameAr : i.name) : id; };
export const placeName = (b: Biz, id: string) => b.places.find((p) => p.id === id)?.name ?? id;
export const vatDate = () => monthEnd();

/** The person using the prototype (the sample build's acting member), so job 3 shows honestly that someone else approves. */
export function usePerson(): [PersonId, (p: PersonId) => void] {
  const [p, setP] = useState<PersonId>(() => (demoActor.id as PersonId) ?? 'u1');
  const set = (id: PersonId) => {
    const who = PEOPLE.find((x) => x.id === id)!;
    demoActor.id = id;
    demoActor.role = who.role;
    setP(id);
  };
  return [p, set];
}

/** Actions, through the API (the rules are the API's: own requests cannot be approved, only approved stock goes out). */
export const act = {
  ask: (warehouseId: string, itemId: string, qty: number, reason: string) =>
    api<Req>('/v1/inventory/requests', { method: 'POST', body: JSON.stringify({ warehouseId, reason, lines: [{ itemId, qty }] }) }),
  decide: (id: string, action: 'approve' | 'reject') => api<Req>(`/v1/inventory/requests/${id}/${action}`, { method: 'POST', body: JSON.stringify({ comment: '' }) }),
  sendOut: (id: string) => api<Req>(`/v1/inventory/requests/${id}/issue`, { method: 'POST', body: JSON.stringify({}) }),
  sell: (customerId: string, warehouseId: string, lines: { itemId: string; qty: number; unitPriceMinor: number }[]) =>
    api<Order>('/v1/sales/orders', { method: 'POST', body: JSON.stringify({ customerId, warehouseId, lines }) }),
  receive: (poId: string) => api<PO>(`/v1/purchasing/orders/${poId}/receive`, { method: 'POST', body: JSON.stringify({}) }),
};

export const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
