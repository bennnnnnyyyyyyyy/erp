import { COST, coverDays, type Data, freeQty, type Item, LEAD_DAYS, onHand, PRICE, stockVerdict, type Warehouse } from '../../data';

// Figures for the stock section's new versions (bx/alt/stock), all computed from the sample data `d`.
// Words used here: "on hand" is the physical stock in the warehouses (onHand); "free" is on hand minus what is reserved for an
// approved request (freeQty); "free to sell" is free stock outside hold areas (quarantine, returns, damaged: never sold).

const DAY = 86_400_000;

/** Sample facts the sample build does not keep: days a supplier needs to deliver, and the most we want to hold. */
export { LEAD_DAYS };
export const maxLevel = (i: Item) => (i.reorderLevel === null ? null : i.reorderLevel * 3);

/** A warehouse as the real product may send it (sql/105 Arabic name, sql/124 hold area). */
type Wh = Warehouse & { nameAr?: string; holdArea?: boolean };
export const isHold = (d: Data, warehouseId: string) => !!(d.warehouses.find((w) => w.id === warehouseId) as Wh | undefined)?.holdArea;
export const whName = (d: Data, id: string, ar: boolean) => {
  const w = d.warehouses.find((x) => x.id === id) as Wh | undefined;
  return (ar && w?.nameAr) || w?.name || id;
};
export const itemName = (d: Data, id: string, ar: boolean) => {
  const i = d.items.find((x) => x.id === id);
  return (ar ? i?.nameAr : i?.name) ?? id;
};

/** Stock reserved for approved requests (on hand minus free). */
export const reservedQty = (d: Data, itemId: string, wh?: string) => onHand(d, itemId, wh) - freeQty(d, itemId, wh);
/** Stock in hold areas: counted as on hand, never sold. */
export const holdQty = (d: Data, itemId: string) => d.stock.filter((s) => s.itemId === itemId && isHold(d, s.warehouseId)).reduce((n, s) => n + s.onHand, 0);
/** Free stock outside hold areas: what can be sold today. */
export const sellable = (d: Data, itemId: string, wh?: string) =>
  d.stock.filter((s) => s.itemId === itemId && (!wh || s.warehouseId === wh) && !isHold(d, s.warehouseId)).reduce((n, s) => n + Math.max(0, s.available), 0);

/** Purchase orders still to arrive (live ones only: the past ones are history). */
export const openPOs = (d: Data) => d.pos.filter((p) => !p.past && p.status !== 'received' && p.status !== 'cancelled');
export const incoming = (d: Data, itemId: string, wh?: string) =>
  openPOs(d).filter((p) => !wh || (p.warehouseId ?? 'w1') === wh).reduce((n, p) => n + p.lines.filter((l) => l.itemId === itemId).reduce((m, l) => m + l.qty, 0), 0);
/** Stock that will go out and is not reserved yet: requests waiting for a decision, and open sales orders with no request yet. */
export const outgoing = (d: Data, itemId: string, wh?: string) =>
  d.reqs.filter((r) => r.status === 'submitted' && (!wh || r.warehouseId === wh)).reduce((n, r) => n + r.lines.filter((l) => l.itemId === itemId).reduce((m, l) => m + l.qty, 0), 0)
  + d.orders.filter((o) => !o.past && o.status === 'open' && (!wh || o.warehouseId === wh)).reduce((n, o) => n + o.lines.filter((l) => l.itemId === itemId).reduce((m, l) => m + l.qty, 0), 0);
/** Free to sell, plus what arrives, minus what will go out. */
export const forecast = (d: Data, itemId: string) => sellable(d, itemId) + incoming(d, itemId) - outgoing(d, itemId);

export const stockVal = (d: Data, itemId: string, wh?: string) => onHand(d, itemId, wh) * (COST[itemId] ?? 0);
export const marginPct = (id: string) => (PRICE[id] ? Math.round(((PRICE[id]! - (COST[id] ?? 0)) / PRICE[id]!) * 100) : null);
/** The stock state, from the one verdict for the new screens (`stockVerdict` in data.ts, erp-master 2 Dec 2026). Problem has three
 *  words: "Out of stock" (nothing on hand), "Low" (at or below the reorder level) and "Runs out soon" (lasts less than the supplier's
 *  lead time). Then "Watch" (lasts less than the lead time plus 7 days) and "Enough". */
export type State = 'out' | 'low' | 'soon' | 'watch' | 'ok';
export const STATES: State[] = ['out', 'low', 'soon', 'watch', 'ok'];
export function stateOf(d: Data, i: Item, wh?: string): State {
  const have = onHand(d, i.id, wh);
  if (have <= 0) return 'out';
  const { v, days, lead } = stockVerdict(d, i.id, wh);
  // The item passed in may carry a reorder level edited on the page (item E), so its own level is checked too.
  if (i.reorderLevel !== null && have <= i.reorderLevel) return 'low';
  if (v === 'problem') return days !== null && days < lead ? 'soon' : 'low';
  return v;
}
/** Out, low and runs out soon are all "Problem". */
export const isProblem = (s: State) => s === 'out' || s === 'low' || s === 'soon';
/** Tone and symbol for each state: problem = bad (✕ / !), watch = warn (~), enough = ok (✓). */
export const STATE_TONE: Record<State, 'bad' | 'warn' | 'ok'> = { out: 'bad', low: 'bad', soon: 'bad', watch: 'warn', ok: 'ok' };
export const STATE_MARK: Record<State, string> = { out: '✕', low: '!', soon: '!', watch: '~', ok: '✓' };
export const STATE_RANK: Record<State, number> = { out: 0, low: 1, soon: 2, watch: 3, ok: 4 };

/** Units sold in the last 60 days (sales orders that were not cancelled), and the daily average. */
export const sold60 = (d: Data, itemId: string) => {
  const from = Date.now() - 60 * DAY;
  return d.orders.filter((o) => o.status !== 'cancelled' && new Date(o.createdAt).getTime() >= from).reduce((n, o) => n + o.lines.filter((l) => l.itemId === itemId).reduce((m, l) => m + l.qty, 0), 0);
};
export const perDay = (d: Data, itemId: string) => sold60(d, itemId) / 60;
/** Days the free stock lasts at the last 30 days' pace (the same figure the stock verdict uses: `coverDays` in data.ts); null when
 *  nothing went out in 30 days. */
export const daysCover = (d: Data, itemId: string, wh?: string) => coverDays(d, itemId, wh);

/** The supplier this item came from most often. */
export function mainSupplier(d: Data, itemId: string) {
  const n = new Map<string, number>();
  for (const p of d.pos) if (p.lines.some((l) => l.itemId === itemId)) n.set(p.supplierId, (n.get(p.supplierId) ?? 0) + 1);
  const best = [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  return best ? d.suppliers.find((s) => s.id === best) ?? null : null;
}

/** One expected change of free-to-sell stock (Business Central's "item availability by event"). */
export type Ev = { key: string; at: number; kind: 'start' | 'request' | 'order' | 'po'; ref: string; to?: string; qty: number; bal: number };
const startOfDay = (t: number) => { const x = new Date(t); x.setHours(0, 0, 0, 0); return x.getTime(); };
/** The dates are expected dates: a waiting request leaves a day after it was asked, an open order three days after it was made, a
 * purchase order arrives after the supplier's lead time; never before tomorrow. */
export function events(d: Data, itemId: string, withRequests = true): Ev[] {
  const today = startOfDay(Date.now());
  const after = (iso: string, days: number) => Math.max(today + DAY, startOfDay(new Date(iso).getTime() + days * DAY));
  const out: Omit<Ev, 'bal'>[] = [];
  if (withRequests) for (const r of d.reqs) if (r.status === 'submitted') for (const [k, l] of r.lines.entries()) if (l.itemId === itemId) out.push({ key: `r${r.id}-${k}`, at: after(r.createdAt, 1), kind: 'request', ref: r.number, to: `/bx/stock/requests/${r.id}`, qty: -l.qty });
  for (const o of d.orders) if (!o.past && o.status === 'open') for (const [k, l] of o.lines.entries()) if (l.itemId === itemId) out.push({ key: `o${o.id}-${k}`, at: after(o.createdAt, 3), kind: 'order', ref: o.number, to: `/bx/sales/orders/${o.id}`, qty: -l.qty });
  for (const p of openPOs(d)) for (const [k, l] of p.lines.entries()) if (l.itemId === itemId) out.push({ key: `p${p.id}-${k}`, at: after(p.createdAt, LEAD_DAYS[itemId] ?? 7), kind: 'po', ref: p.number, to: `/bx/buy/orders/${p.id}`, qty: l.qty });
  out.sort((a, b) => a.at - b.at || b.qty - a.qty);
  let bal = sellable(d, itemId);
  const rows: Ev[] = [{ key: 'start', at: today, kind: 'start', ref: '', qty: bal, bal }];
  for (const e of out) { bal += e.qty; rows.push({ ...e, bal }); }
  return rows;
}

/** Odoo-style forecast: which supply covers each line of demand (free stock first, then purchase orders in date order). */
export type Peg = { ev: Ev; from: { ref: string; qty: number; to?: string; late: boolean }[]; short: number };
export function pegging(d: Data, itemId: string) {
  const evs = events(d, itemId);
  const supply = [{ ref: '', qty: sellable(d, itemId), to: undefined as string | undefined, at: 0 }, ...evs.filter((e) => e.kind === 'po').map((e) => ({ ref: e.ref, qty: e.qty, to: e.to, at: e.at }))];
  const pegs: Peg[] = [];
  for (const e of evs.filter((x) => x.qty < 0)) {
    let need = -e.qty;
    const from: Peg['from'] = [];
    for (const s of supply) {
      if (need <= 0) break;
      const take = Math.min(need, s.qty);
      if (take > 0) { from.push({ ref: s.ref, qty: take, to: s.to, late: s.at > e.at }); s.qty -= take; need -= take; }
    }
    pegs.push({ ev: e, from, short: need });
  }
  return { pegs, left: supply.filter((s) => s.qty > 0) };
}
