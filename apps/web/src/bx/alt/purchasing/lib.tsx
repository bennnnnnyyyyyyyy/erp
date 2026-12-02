import { type ReactNode, useState } from 'react';
import { type Bill as AreaBill, bills as areaBills, billPartPaid } from '../../areas/purchasing';
import { type Data, errText, itemOf, type PO, poTotal, SUPPLIER_FACTS, type Supplier, vatOf, warehouseName } from '../../data';
import { Icon } from '../../icons';
import type { Go } from '../../Shell';
import { Crumbs } from '../../ui';
import { useW } from '../kit';
import { W } from './words';

// Shared helpers for the purchasing section's new versions (bx/alt/purchasing). Sample facts the sample build does not keep (promised
// dates, short deliveries, supplier tax numbers) are made here from each record's own id, so they are stable and clearly sample.

export const DAY = 86_400_000;
export const usePW = () => useW(W);
export type T = ReturnType<typeof usePW>['t'];
type WKey = keyof typeof W;
/** A counted word: uses the key's one-item form (`<key>1`) when n is 1 ("1 day", not "1 days"). */
export const tn = (t: T, k: WKey, n: number, v: Record<string, string | number> = {}) => t((n === 1 && `${k}1` in W ? `${k}1` : k) as WKey, { ...v, n });

/** A supplier bill with what is still open on it (from the area's `bills()`, which makes the sample bills agree with SUPPLIER_FACTS
 *  and BILLS_DUE). `part` is true when it is partly paid. */
export type Bill = AreaBill & { part: boolean };
export function bills(d: Data): Bill[] {
  return areaBills(d).map((b) => ({ ...b, part: billPartPaid(b) }));
}
export const supName = (d: Data, id: string) => d.suppliers.find((s) => s.id === id)?.name ?? id;
export const itemName = (d: Data, id: string, ar: boolean) => (ar ? itemOf(d, id)?.nameAr : itemOf(d, id)?.name) ?? id;
export const whName = (d: Data, p: PO) => warehouseName(d, p.warehouseId ?? 'w1');
export const gross = (p: PO) => poTotal(p) + vatOf(poTotal(p));
export const billGross = (b: Bill) => b.subMinor + b.vatMinor;
/** The amount a bill list shows: what is still open on an unpaid bill, the full amount on a paid one. */
export const billAmt = (b: Bill) => (b.status === 'paid' ? billGross(b) : b.openMinor);
/** When the goods are expected: three days after ordering (as in the area config). */
export const expected = (p: PO) => new Date(new Date(p.createdAt).getTime() + 3 * DAY).toISOString();
/** Whole days from today to a date (negative: in the past). */
export const daysFrom = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / DAY);

const hash = (s: string) => [...s].reduce((n, ch) => n + ch.charCodeAt(0), 0);
/** Sample: how many days late the goods came (0 = on time). */
export const lateDays = (p: PO) => (p.status === 'received' ? [0, 0, 0, 1, 0, 2, 0, 0][hash(p.id) % 8]! : 0);
/** Sample: the date the supplier promised. */
export const promisedAt = (p: PO) => (p.receivedAt ? new Date(new Date(p.receivedAt).getTime() - lateDays(p) * DAY).toISOString() : expected(p));
/** Sample: how many came short on a line of a received order (the first line of some orders). */
export const shortQty = (p: PO, i: number) => {
  const l = p.lines[i];
  return p.status === 'received' && l && i === 0 && hash(p.id) % 5 === 1 ? Math.max(1, Math.round(l.qty * 0.05)) : 0;
};
export const receivedQty = (p: PO, i: number) => (p.status === 'received' ? (p.lines[i]?.qty ?? 0) - shortQty(p, i) : 0);
/** Sample supplier details the sample build does not keep (all made up). */
export const SUP_EXTRA: Record<string, { tax: string; cat: [string, string]; bank: string }> = {
  s1: { tax: '100-245-871', cat: ['Packaging', 'تغليف'], bank: 'Bank 01 · ****4410' },
  s2: { tax: '210-337-092', cat: ['Industrial supplies', 'مستلزمات صناعية'], bank: 'Bank 02 · ****1187' },
  s3: { tax: '305-118-466', cat: ['Raw materials', 'خامات'], bank: 'Bank 01 · ****9032' },
};
export const supExtra = (id: string) => SUP_EXTRA[id] ?? { tax: '—', cat: ['General', 'عام'] as [string, string], bank: '—' };
export const termsOf = (id: string) => SUPPLIER_FACTS[id]?.termsDays ?? 30;

/** A supplier's figures, from its orders and bills. */
export function supStats(d: Data, s: Supplier | string) {
  const id = typeof s === 'string' ? s : s.id;
  const pos = d.pos.filter((p) => p.supplierId === id);
  const got = pos.filter((p) => p.status === 'received');
  const onTime = got.filter((p) => lateDays(p) === 0).length;
  const lines = got.reduce((n, p) => n + p.lines.length, 0);
  const fullLines = got.reduce((n, p) => n + p.lines.filter((_, i) => shortQty(p, i) === 0).length, 0);
  const spend = pos.filter((p) => p.status !== 'cancelled').reduce((n, p) => n + gross(p), 0);
  const bl = bills(d).filter((b) => b.supplierId === id);
  const open = bl.reduce((n, b) => n + b.openMinor, 0);
  const overdue = bl.filter((b) => b.status === 'overdue').reduce((n, b) => n + b.openMinor, 0);
  const lead = got.length ? got.reduce((n, p) => n + (new Date(p.receivedAt!).getTime() - new Date(p.createdAt).getTime()) / DAY, 0) / got.length : 0;
  return {
    pos, got, bills: bl, spend, open, overdue, toReceive: pos.filter((p) => p.status === 'ordered').length,
    onTimePct: got.length ? Math.round((onTime / got.length) * 100) : null,
    fullPct: lines ? Math.round((fullLines / lines) * 100) : null,
    lead: Math.round(lead * 10) / 10,
  };
}

/** The cost paid for an item each time it was ordered from a supplier, oldest first. */
export function costHistory(d: Data, supplierId: string, itemId: string) {
  return d.pos.filter((p) => p.supplierId === supplierId && p.status !== 'cancelled').flatMap((p) => p.lines.filter((l) => l.itemId === itemId).map((l) => ({ at: p.createdAt, cost: l.unitCostMinor, qty: l.qty, po: p })))
    .sort((a, b) => a.at.localeCompare(b.at));
}

export const poTone = (s: string) => (s === 'ordered' ? 'info' : s === 'received' ? 'done' : 'off');
export const billTone = (s: string) => (s === 'paid' ? 'ok' : s === 'overdue' ? 'bad' : 'info');
export function PoBadge({ s }: { s: string }) {
  const { t } = usePW();
  return <span className={`bx-badge bx-badge-${poTone(s)}`}>{t(s === 'ordered' ? 'stOrdered' : s === 'received' ? 'stReceived' : 'stCancelled')}</span>;
}
/** A bill's status in a word. Pass `part` (the bill's `part`) to show "Part paid" for a bill that is partly paid and not late. */
export function BillBadge({ s, part }: { s: string; part?: boolean }) {
  const { t } = usePW();
  if (part && s === 'unpaid') return <span className="bx-badge bx-badge-warn">{t('stPart')}</span>;
  return <span className={`bx-badge bx-badge-${billTone(s)}`}>{t(s === 'paid' ? 'stPaid' : s === 'overdue' ? 'stOverdue' : 'stUnpaid')}</span>;
}

export type SortDir = 'asc' | 'desc';
/** Sorting for a list table: `th` draws a header that sorts on click (with aria-sort and a mark), `sort` orders the rows. A new column
 *  sorts high to low (newest first for dates) on the first click. */
export function useSort<K extends string>(first: K, dir: SortDir = 'desc') {
  const [s, setS] = useState<{ k: K; dir: SortDir }>({ k: first, dir });
  const th = (k: K, label: ReactNode, num = false) => (
    <th scope="col" className={num ? 'bx-num xp-th' : 'xp-th'} aria-sort={s.k === k ? (s.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="xp-sortbtn" onClick={() => setS(s.k === k ? { k, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { k, dir: 'desc' })}>
        {label}<span className={`xp-sortmark${s.k === k ? ' on' : ''}`} aria-hidden="true">{s.k === k ? (s.dir === 'asc' ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  );
  const sort = <R,>(rows: R[], get: Record<K, (r: R) => string | number>) => [...rows].sort((a, b) => {
    const x = get[s.k](a);
    const y = get[s.k](b);
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
    return s.dir === 'asc' ? c : -c;
  });
  return { th, sort, key: s.k, dir: s.dir };
}
/** Passed / failed, in words and a symbol (never colour alone). */
export function Check({ ok, label }: { ok: boolean; label?: string }) {
  const { t } = usePW();
  return <span className={`xp-check ${ok ? 'ok' : 'no'}`}><Icon name={ok ? 'check' : 'x'} size={14} />{label ?? t(ok ? 'passed' : 'failed')}</span>;
}

/** A link that stays in the app. */
export function To({ go, to, children }: { go: Go; to: string; children: ReactNode }) {
  return <a href={to} onClick={(e) => { e.preventDefault(); e.stopPropagation(); go(to); }}>{children}</a>;
}

/** The top of a page: crumbs, title, badges and the command buttons. */
export function Top({ screen, go, crumbs, kicker, title, badges, actions, sub }: {
  screen: string; go: Go; crumbs: { label: string; to?: string }[]; kicker?: ReactNode; title: ReactNode; badges?: ReactNode; actions?: ReactNode; sub?: ReactNode;
}) {
  return (
    <header className="xp-top">
      <div data-part={`${screen}.title`}>
        <Crumbs items={crumbs} go={go} />
        {kicker ? <p className="bx-kicker">{kicker}</p> : null}
        <h1 className="bx-h1 xp-title">{title}{badges}</h1>
        {sub ? <p className="bx-muted xp-sub">{sub}</p> : null}
      </div>
      {actions ? <div className="xp-acts" role="toolbar" data-part={`${screen}.actions`}>{actions}</div> : null}
    </header>
  );
}

/** A record that is not there: says so and offers the way back. */
export function Missing({ go, back, label }: { go: Go; back: string; label: string }) {
  const { t } = usePW();
  return (
    <div className="bx-page">
      <p className="bx-note bx-note-info">{t('notFound')}</p>
      <button type="button" className="bx-btn" onClick={() => go(back)}>{label}</button>
    </div>
  );
}

/** Runs a real action (an API call), then reloads; keeps a plain message of what happened. */
export function useRun(reload: () => void) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (fn: () => Promise<unknown>, done: string) => {
    setBusy(true); setMsg(null);
    void fn().then(() => { setMsg({ ok: true, text: done }); setBusy(false); reload(); }, (e: unknown) => { setMsg({ ok: false, text: errText(e) }); setBusy(false); });
  };
  const note = msg ? <p className={`bx-note ${msg.ok ? 'bx-note-ok' : 'bx-note-bad'}`} role="status">{msg.text}</p> : null;
  return { busy, run, note, setMsg };
}

/** Prev / next chevrons that point the right way in Arabic. */
export const chev = (ar: boolean, dir: 'back' | 'fwd') => ((dir === 'fwd') !== ar ? 'chevEnd' : 'chevStart');
