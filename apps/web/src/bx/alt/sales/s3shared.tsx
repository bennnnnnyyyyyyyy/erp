import type { ReactNode } from 'react';
import type { Data } from '../../data';
import { useFmt } from '../../Shell';
import { useW } from '../kit';
import { DAY, type SortState, withVat } from './shared';
import { S3W } from './wordsS3';
import './s3.css';

// Helpers for the S3 pages (3 Dec 2026): customers K, invoices K, "Who to call today" (bxcollect A) and "Who to pay" (bxtopay A).
// Only the S3 files use this file.

export type S3Key = keyof typeof S3W;
/** Words of these pages. When the value n is 1, the key's "One" twin is used when it exists ("1 day late", not "1 days late"). */
export function useS3() {
  const { t: raw, ar } = useW(S3W);
  const f = useFmt();
  const t = (k: S3Key, v: Record<string, string | number> = {}) => {
    const one = `${String(k)}One`;
    return v.n === 1 && one in S3W ? raw(one as S3Key, v) : raw(k, v);
  };
  return { t, ar, f };
}

export const todayIso = () => new Date().toISOString().slice(0, 10);
/** Whole days from now to the date (negative: in the past). */
export const daysAway = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / DAY);
export const inLastDays = (iso: string, days: number) => Date.now() - new Date(iso).getTime() <= days * DAY;

/** A / B / C ranking by sales (after SAP's ABC analysis: behaviour only). Customers are ranked by sales, biggest first; the ones that
 *  together make the first 70% of sales are A, up to 90% B, the rest C. Sales are all the orders we hold, VAT included. */
export type Cls = 'A' | 'B' | 'C';
export const A_CUT = 70;
export const B_CUT = 90;
export type Rank = { cls: Cls; rank: number; sales: number; share: number; orders: number };
export function abcOf(d: Data): Map<string, Rank> {
  const rows = d.customers.map((c) => {
    const os = d.orders.filter((o) => o.customerId === c.id && o.status !== 'cancelled');
    return { id: c.id, sales: os.reduce((s, o) => s + withVat(o), 0), orders: os.length };
  }).sort((a, b) => b.sales - a.sales);
  const total = rows.reduce((s, r) => s + r.sales, 0) || 1;
  let run = 0;
  const out = new Map<string, Rank>();
  rows.forEach((r, i) => {
    const before = (run / total) * 100;
    run += r.sales;
    out.set(r.id, { cls: r.sales <= 0 ? 'C' : before < A_CUT ? 'A' : before < B_CUT ? 'B' : 'C', rank: i + 1, sales: r.sales, share: Math.round((r.sales / total) * 100), orders: r.orders });
  });
  return out;
}

/** A sortable header: short words on the button, the full words in its title (Ben: short headers, full text on hover). */
export function S3Th<K extends string>({ col, s, press, label, full, num = false, text = false }: { col: K; s: SortState<K>; press: (k: K, text?: boolean) => void; label: string; full?: string; num?: boolean; text?: boolean }) {
  const { t } = useS3();
  const on = s.k === col;
  return (
    <th scope="col" className={num ? 'bx-num' : undefined} aria-sort={on ? (s.asc ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="xs3-sortbtn" onClick={() => press(col, text)} title={`${full ?? label}. ${t('sortHint')}`}>
        {label}<span aria-hidden="true" className={on ? 'xs3-sortmark on' : 'xs3-sortmark'}>{on ? (s.asc ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  );
}

/** A row of filter buttons (one pressed at a time), each with its count. */
export function Chips<K extends string>({ items, value, set, label }: { items: { k: K; label: ReactNode; n?: number; tone?: 'bad' }[]; value: K; set: (k: K) => void; label: string }) {
  return (
    <div className="xs3-chips" role="group" aria-label={label}>
      {items.map((x) => (
        <button key={x.k} type="button" className={`xs3-chip${x.tone ? ` xs3-chip-${x.tone}` : ''}`} aria-pressed={value === x.k} onClick={() => set(x.k)}>
          {x.label}{x.n !== undefined ? <span className="xs3-chip-n">{x.n}</span> : null}
        </button>
      ))}
    </div>
  );
}

/** A date in the page's language, kept in one direction (dates mix Latin digits and Arabic month names). */
export const Day = ({ iso, short = false }: { iso: string; short?: boolean }) => {
  const { f } = useS3();
  // A short date of another year keeps its year ("9 Nov" of last year read as this year's: tester, 3 Dec 2026).
  const otherYear = !!iso && iso.slice(0, 4) !== String(new Date().getFullYear());
  return <bdi className="xs3-nowrap">{short && !otherYear ? f.short(iso) : f.date(iso)}</bdi>;
};
