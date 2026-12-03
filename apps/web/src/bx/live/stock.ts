import { getOnce } from './cache';
import { useEffect, useSyncExternalStore } from 'react';
import { api } from '../../lib/api';
import { COST, PRICE, SAMPLE } from '../data';

// Item cost, stock value and sales price for the new stock screens on real data (bellvox-app, BX_LIVE=1; track-c F, 3 Dec 2026). In
// the sample build nothing is fetched: costOf / priceOf give the sample COST and PRICE, unchanged. Read only, the same GET calls the
// old UI makes:
//   cost and value  GET /v1/accounting/stock-value (per item: on hand, average cost, value in the books; the stock value check page)
//   sales price     GET /v1/sales/items/:id/prices (the item's own sales price; the item prices panel). One call per item, a few at a
//                   time, only for the items a page asks for.
// A refused or missing call leaves the figure unknown (the pages show "—"), never a sample figure.

type ValueRow = { itemId: string; onHand: number; avgCostMinor: number | null; bookMinor: number };
type St = { v: number; value: Map<string, ValueRow> | null; valueOk: boolean; price: Map<string, number | null> };
let st: St = { v: 0, value: null, valueOk: false, price: new Map() };
let valueLoading = false;
const asking = new Set<string>();
const queue: string[] = [];
let running = 0;
let done = 0;
const subs = new Set<() => void>();
const emit = () => { st = { ...st, v: st.v + 1 }; for (const f of subs) f(); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const snap = () => st.v;
const num = (x: unknown) => { const n = typeof x === 'number' ? x : Number(x); return Number.isFinite(n) ? n : 0; };

function loadValue() {
  if (SAMPLE || valueLoading || st.value) return;
  valueLoading = true;
  getOnce<unknown>('/v1/accounting/stock-value').then(
    (rows) => {
      const m = new Map<string, ValueRow>();
      for (const r of Array.isArray(rows) ? (rows as Record<string, unknown>[]) : []) {
        if (!r || typeof r.itemId !== 'string') continue;
        m.set(r.itemId, { itemId: r.itemId, onHand: num(r.onHand), avgCostMinor: r.avgCostMinor == null ? null : num(r.avgCostMinor), bookMinor: num(r.bookMinor) });
      }
      st = { ...st, value: m, valueOk: true };
    },
    () => { st = { ...st, value: new Map(), valueOk: false }; },
  ).finally(() => { valueLoading = false; emit(); });
}
function pump() {
  while (running < 4 && queue.length) {
    const id = queue.shift()!;
    running++;
    getOnce<{ salesPrice?: { priceMinor?: number | null } | null }>(`/v1/sales/items/${id}/prices`).then(
      (r) => { const p = r?.salesPrice?.priceMinor; st.price.set(id, p == null ? null : num(p)); },
      () => { st.price.set(id, null); },
    ).finally(() => { running--; asking.delete(id); done++; if ((running === 0 && !queue.length) || done % 12 === 0) emit(); pump(); });
  }
}
/** Asks for these items' sales prices (each once per page load). */
export function askPrices(ids: string[]) {
  if (SAMPLE) return;
  let added = false;
  for (const id of ids) {
    if (st.price.has(id) || asking.has(id) || !/^[0-9a-f-]{36}$/i.test(id)) continue;
    asking.add(id); queue.push(id); added = true;
  }
  if (added) queueMicrotask(pump);
}

/** Draws the page again when costs or prices arrive; starts the stock value read. Pass the item ids whose sales price is shown. */
export function useLiveStock(priceIds?: string[]) {
  useSyncExternalStore(subscribe, snap, snap);
  const key = priceIds?.join(',') ?? '';
  useEffect(() => { loadValue(); }, []);
  useEffect(() => { if (key) askPrices(key.split(',')); }, [key]);
}

/** An item's unit cost (average cost in the books on real data); undefined when unknown. */
export function costOf(id: string): number | undefined {
  if (SAMPLE) return COST[id];
  const r = st.value?.get(id);
  return r && r.avgCostMinor != null ? r.avgCostMinor : undefined;
}
/** An item's sales price; undefined when unknown or not set. */
export function priceOf(id: string): number | undefined {
  if (SAMPLE) return PRICE[id];
  const p = st.price.get(id);
  return p == null ? undefined : p;
}
/** The value of a quantity of an item at its unit cost (0 when the cost is unknown). */
export const valueOf = (id: string, qty: number) => qty * (costOf(id) ?? 0);
/** On real data: the item's value in the books, if read (the warehouses together). */
export const bookValueOf = (id: string): number | undefined => (SAMPLE ? undefined : st.value?.get(id)?.bookMinor);
/** False on real data while the stock value is not read or was refused (pages then show "—" for values, not 0). */
export const valueKnown = () => SAMPLE || st.valueOk;
