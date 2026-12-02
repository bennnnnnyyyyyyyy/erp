import type { ReactNode } from 'react';
import { COST, coverDays, type Data, freeQty, type Item, onHand, type StockRow, usedOut30 } from '../../data';
import { useW } from '../kit';
import { isProblem, type State, STATE_MARK, stateOf } from './facts';
import { S2W } from './wordsS2I';
import './stock.css';
import './s2i.css';

// Helpers shared by the stock round 2 pages for items, an item and stock on hand (items H-J, item G-I, on hand H-J). Only these
// pages use them. Classes start with xs2i-; the sort headers come from bits.tsx (its classes live in stock.css, imported here).

export const DAY = 86_400_000;
export const useS = () => useW(S2W);
export type T = ReturnType<typeof useS>['t'];
export const homeCrumbs = (t: T) => [{ label: t('home'), to: '/bx' }, { label: t('stock'), to: '/bx/stock/items' }];

/** Units that went out of stock in a window of days back from now, from the stock's own movements (d.ledger), so the pace agrees
 *  with the stock levels: usedIn(d, id, 30, 0) = the last 30 days; (60, 30) = the 30 days before. Company-wide: issues only (a
 *  transfer moves stock, it is not used). For one branch (wh): issues and transfers out of that branch. Like is compared with like:
 *  always two 30-day windows. */
export function usedIn(d: Data, itemId: string, from: number, to: number, wh?: string) {
  const a = Date.now() - from * DAY, b = Date.now() - to * DAY;
  return d.ledger.filter((m) => m.itemId === itemId && m.qty < 0 && (wh ? m.warehouseId === wh && (m.kind === 'issue' || m.kind === 'transfer_out') : m.kind === 'issue'))
    .filter((m) => { const x = new Date(m.postedAt).getTime(); return x >= a && x < b; })
    .reduce((n, m) => n - m.qty, 0);
}
/** Units a day at the last 30 days' pace (out-moves, `usedOut30` in data.ts); 0 when nothing went out. */
export const pace30 = (d: Data, itemId: string, wh?: string) => usedOut30(d, itemId, wh) / 30;
/** Days the free stock lasts at the last 30 days' pace: the same figure the stock verdict uses (`coverDays` in data.ts), so "lasts"
 *  always agrees with the state word; null when nothing went out in 30 days (no guess). */
export const cover30 = (d: Data, itemId: string, wh?: string) => coverDays(d, itemId, wh);
/** The class for a "lasts" figure, in the tone of the stock state: problem red, watch amber, enough plain. */
export const coverTone = (st: State) => (isProblem(st) ? 'xs2i-badword' : st === 'watch' ? 'xs2i-warnword' : undefined);
/** Cover in plain words: "about 12 days", "less than a day", "no use in 30 days". */
export function coverWords(t: T, days: number | null) {
  if (days === null) return t('noSales30');
  if (days < 1) return t('lessThanDay');
  return days === 1 ? t('aboutOneDay') : t('aboutNDays', { n: days });
}

/** The stock bar with ONE scale per row (Ben, 2 Dec 2026: "the line is outside of the tube"): the tube always runs from 0 to twice
 *  the reorder level, so the reorder line always sits in the middle, inside the tube. Stock above twice the level fills the tube and
 *  gets a "more" cap. An item with no reorder level gets no bar: a dashed empty tube and the words say so. */
export function ScaleBar({ have, level, unit }: { have: number; level: number | null; unit: string }) {
  const { t } = useS();
  if (level === null || level <= 0) {
    return <span className="xs2i-bar xs2i-bar-none"><span className="xs2i-bar-track xs2i-bar-dash" aria-hidden="true" /><small>{t('barNoLevel', { n: have, u: unit })}</small></span>;
  }
  const top = level * 2;
  const tone = have <= 0 ? 'out' : have <= level ? 'low' : 'ok';
  const words = have <= 0 ? t('barNone', { level }) : have > top ? t('barOver', { n: have, level }) : t('barLeft', { n: have, level });
  return (
    <span className={`xs2i-bar xs2i-bar-${tone}`} title={words}>
      <span className="xs2i-bar-track" aria-hidden="true">
        <span className="xs2i-bar-fill" style={{ inlineSize: `${Math.max(0, Math.min(100, (have / top) * 100))}%` }} />
        <span className="xs2i-bar-mark" />
        {have > top ? <span className="xs2i-bar-cap">+</span> : null}
      </span>
      <small>{words}</small>
    </span>
  );
}

/** Many branches (Ben, 2 Dec 2026: "needs to consider people with a lot of branches"). The sample company has two warehouses, so a
 *  page may show a preview with seven more sample branches (made-up stock, nothing saved, other pages unchanged). */
const EXTRA = [
  { id: 'pv1', name: 'Giza branch', nameAr: 'فرع الجيزة', at: [30.01, 31.21] },
  { id: 'pv2', name: 'Tanta branch', nameAr: 'فرع طنطا', at: [30.79, 31.0] },
  { id: 'pv3', name: 'Mansoura branch', nameAr: 'فرع المنصورة', at: [31.04, 31.38] },
  { id: 'pv4', name: 'Port Said branch', nameAr: 'فرع بورسعيد', at: [31.26, 32.3] },
  { id: 'pv5', name: 'Assiut branch', nameAr: 'فرع أسيوط', at: [27.18, 31.18] },
  { id: 'pv6', name: 'Hurghada branch', nameAr: 'فرع الغردقة', at: [27.26, 33.81] },
  { id: 'pv7', name: '6th of October branch', nameAr: 'فرع السادس من أكتوبر', at: [29.97, 30.94] },
] as const;
export const isPreviewBranch = (id: string) => EXTRA.some((x) => x.id === id);
export function withBranches(d: Data): Data {
  const stock: StockRow[] = [...d.stock];
  EXTRA.forEach((w, j) => d.items.forEach((i, k) => {
    const base = i.reorderLevel ?? 60;
    const q = (k * 37 + j * 53) % 7 === 0 ? 0 : Math.round((base * ((k * 13 + j * 29) % 11)) / 5);
    stock.push({ itemId: i.id, warehouseId: w.id, onHand: q, available: Math.max(0, q - ((k + j) % 3) * 2) });
  }));
  return { ...d, warehouses: [...d.warehouses, ...EXTRA.map((w) => ({ id: w.id, name: w.name, nameAr: w.nameAr }))], stock };
}
/** The preview switch: offered only while the company has fewer than six warehouses. */
export function BranchPreview({ d, on, set }: { d: Data; on: boolean; set: (on: boolean) => void }) {
  const { t } = useS();
  if (d.warehouses.length >= 6) return null;
  return (
    <label className="xs2i-preview">
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} />
      <span><b>{t('previewBranches')}</b><small>{t('previewNote')}</small></span>
    </label>
  );
}

/** Sample places for the distance between branches (the warehouses keep no address yet). Unknown warehouses get no distance. */
const PLACE: Record<string, readonly [number, number]> = { w1: [30.04, 31.24], w2: [31.2, 29.92], ...Object.fromEntries(EXTRA.map((w) => [w.id, w.at])) };
/** Road distance in km between two warehouses (straight line × 1.25, rounded to 5 km); null when a place is unknown. */
export function kmBetween(a: string, b: string): number | null {
  if (a === b) return 0;
  const p = PLACE[a], q = PLACE[b];
  if (!p || !q) return null;
  const r = Math.PI / 180;
  const h = Math.sin(((q[0] - p[0]) * r) / 2) ** 2 + Math.cos(p[0] * r) * Math.cos(q[0] * r) * Math.sin(((q[1] - p[1]) * r) / 2) ** 2;
  return Math.round((6371 * 2 * Math.asin(Math.sqrt(h)) * 1.25) / 5) * 5;
}

/** Stock in one warehouse: on hand and free. */
export const qtyAt = (d: Data, itemId: string, wh: string) => d.stock.find((s) => s.itemId === itemId && s.warehouseId === wh)?.onHand ?? 0;
export const freeAt = (d: Data, itemId: string, wh: string) => d.stock.find((s) => s.itemId === itemId && s.warehouseId === wh)?.available ?? 0;
/** The stock state as a word with its symbol (never colour alone): out "None", "Low", "Runs out soon", "Watch", "Enough". */
export function StateWord({ st }: { st: State }) {
  const { t } = useS();
  const cls = isProblem(st) ? 'xs2i-badword' : st === 'watch' ? 'xs2i-warnword' : 'xs2i-okword';
  const k = st === 'out' ? 'none' : st === 'low' ? 'lowWord' : st === 'soon' ? 'soonWord' : st === 'watch' ? 'watchWord' : 'okWord';
  return <span className={cls}>{STATE_MARK[st]} {t(k)}</span>;
}
/** A stock problem in one branch, by the one verdict (`stockVerdict` with the branch): nothing there, at or below the reorder level,
 *  or the branch's stock lasts less than the supplier's lead time. */
export const lowAt = (d: Data, i: Item, wh: string) => isProblem(stateOf(d, i, wh));
export const valueAt = (d: Data, wh: string) => d.stock.filter((s) => s.warehouseId === wh).reduce((n, s) => n + s.onHand * (COST[s.itemId] ?? 0), 0);
export const totalOnHand = (d: Data, itemId: string) => onHand(d, itemId);
export const totalFree = (d: Data, itemId: string) => freeQty(d, itemId);

/** A short "figure" for a page band: a label, the number, and its point in words. */
export function Fig({ label, value, says, tone, onClick, pressed }: { label: string; value: ReactNode; says?: ReactNode; tone?: 'bad' | 'warn' | 'ok'; onClick?: () => void; pressed?: boolean }) {
  const inner = <><span className="xs2i-fig-l">{label}</span><b className={tone ? `xs2i-fig-v xs2i-${tone}` : 'xs2i-fig-v'}>{value}</b>{says ? <small>{says}</small> : null}</>;
  return onClick
    ? <button type="button" className={`xs2i-fig xs2i-fig-btn${tone ? ` xs2i-fig-${tone}` : ''}`} aria-pressed={pressed} onClick={onClick}>{inner}</button>
    : <div className={`xs2i-fig${tone ? ` xs2i-fig-${tone}` : ''}`}>{inner}</div>;
}
