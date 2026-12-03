import { type ReactNode, useState } from 'react';
import { invoices, type Invoice, partPaid } from '../../areas/sales';
import { act, COST, type Data, errText, itemOf, type Order, PEOPLE, SAMPLE, type Status } from '../../data';
import { custFacts, liveSales } from '../../live/sales';
import { AgeBar, Meter } from '../../kit/viz';
import { whole } from '../../Shell';
import { CITY_AR } from './facts';
import { Icon, type IconName } from '../../icons';
import type { Go } from '../../Shell';
import { withVat } from '../../ui';
import { useCompanyName, useW } from '../kit';
import { useT } from '../../words';
import { SW } from './words';
import { askShip, useCanIssue } from './ship';

// Small helpers shared by the sales section's new versions (bx/alt/sales). Only this folder uses them.

export const DAY = 86_400_000;
export const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / DAY));
export const daysTo = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / DAY);
export const itemName = (d: Data, id: string, ar: boolean) => (ar ? itemOf(d, id)?.nameAr : itemOf(d, id)?.name) ?? id;
export const custName = (d: Data, id: string) => d.customers.find((c) => c.id === id)?.name ?? id;
/** A customer's money facts: sample facts in the sample build, the open items on real data (bx/live/sales.ts). */
export const facts = (id: string) => custFacts(id);
export const invTotal = (i: Invoice) => i.subMinor + i.vatMinor;
/** Something is paid on the invoice, but not all of it (openMinor is what is left, paidMinor what is paid). */
export { partPaid };
export const allInvoices = (d: Data) => invoices(d);
export { withVat };
export { warehouseName as warehouseOf } from '../../data';
export type { Invoice };

/** Ben (1 Dec 2026), on the orders list B: the orders that still need someone (open, waiting, ready) must stand out. */
export const ACTIVE: Status[] = ['open', 'stock_requested', 'approved'];
export const isActive = (o: Order) => ACTIVE.includes(o.status);
export const ORDER_FLOW: Status[] = ['open', 'stock_requested', 'approved', 'delivered', 'cancelled'];

/** Who an order waits for, in plain words (key in SW). */
export const WAITS_FOR: Record<Status, keyof typeof SW> = { open: 'needSales', stock_requested: 'needManager', approved: 'needWarehouse', delivered: 'needNobody', cancelled: 'needNobody' };
export const STATUS_ICON: Record<Status, IconName> = { open: 'file', stock_requested: 'clock', approved: 'truck', delivered: 'check', cancelled: 'x' };

/** Cost of an order's lines (sample costs), and its gross profit before VAT. */
export const orderCost = (o: Order) => o.lines.reduce((s, l) => s + l.qty * (COST[l.itemId] ?? 0), 0);
export const orderProfit = (o: Order) => o.totalMinor - orderCost(o);

/** What a customer owes that is late, by how late: 1-30, 31-60, 61-90, 90+ days. What is not due yet is NOT in here (see notDue):
 *  Ben (2 Dec 2026) wants money not yet due kept apart, in grey, never in a late colour. */
export function ages(id: string): [number, number, number, number] {
  const x = custFacts(id);
  const out: [number, number, number, number] = [0, 0, 0, 0];
  if (!x || x.overdueMinor <= 0) return out;
  if (x.ages) return [...x.ages];
  out[x.daysLate > 90 ? 3 : x.daysLate > 60 ? 2 : x.daysLate > 30 ? 1 : 0] = x.overdueMinor;
  return out;
}
/** What a customer owes that is not due yet. */
export const notDue = (id: string) => { const x = custFacts(id); return x ? x.balanceMinor - x.overdueMinor : 0; };
/** The late band in words: "1–30", "31–60", "61–90", "90+". */
export const lateBand = (days: number) => (days > 90 ? '90+' : days > 60 ? '61–90' : days > 30 ? '31–60' : '1–30');
/** The share of the (sample) credit limit in use, in whole per cent. */
export const limitPct = (id: string) => { const x = custFacts(id); return x && x.limitMinor > 0 ? Math.round((x.balanceMinor / x.limitMinor) * 100) : 0; };
/** The three figures customers D shows on top (owed to you, late, late payers): the same numbers on every version. */
export function owedFigures(d: Data) {
  const xs = d.customers.map((c) => ({ c, x: custFacts(c.id) }));
  const owed = xs.reduce((s, r) => s + (r.x?.balanceMinor ?? 0), 0);
  const late = xs.reduce((s, r) => s + (r.x?.overdueMinor ?? 0), 0);
  const payers = xs.filter((r) => (r.x?.overdueMinor ?? 0) > 0).sort((a, b) => (b.x?.overdueMinor ?? 0) - (a.x?.overdueMinor ?? 0)).map((r) => r.c);
  return { owed, late, payers, owing: xs.filter((r) => (r.x?.balanceMinor ?? 0) > 0).length };
}

/** A salesperson's name in the page's language (the sample facts keep the English name; PEOPLE has both). */
export function personName(name: string | undefined, ar: boolean) {
  if (!name) return '—';
  return (ar ? Object.values(PEOPLE).find((p) => p.name === name)?.nameAr : null) ?? name;
}
/** A city's name in the page's language (sample cities; any other city shows as it is kept). */
export const cityName = (city: string, ar: boolean) => (ar ? CITY_AR[city] ?? city : city);

/** Sorting a table by any column: press a header once for one way, again for the other. */
export type SortState<K extends string> = { k: K; asc: boolean };
export function useSort<K extends string>(k: K, asc = false) {
  const [s, setS] = useState<SortState<K>>({ k, asc });
  const by = <T,>(rows: T[], key: (r: T, k: K) => string | number) => [...rows].sort((a, b) => {
    const x = key(a, s.k); const y = key(b, s.k);
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
    return s.asc ? c : -c;
  });
  /** Text columns start A to Z; numbers and dates start biggest / newest first. */
  const press = (col: K, textCol = false) => setS(s.k === col ? { k: col, asc: !s.asc } : { k: col, asc: textCol });
  return { s, by, press };
}
/** A sortable column header: a real button, aria-sort on the cell, a ▲ / ▼ mark that says the way. */
export function SortTh<K extends string>({ col, s, press, label, num = false, text = false, className }: { col: K; s: SortState<K>; press: (k: K, text?: boolean) => void; label: string; num?: boolean; text?: boolean; className?: string }) {
  const on = s.k === col;
  const { t } = useW(SW);
  return (
    <th scope="col" className={[num ? 'bx-num' : '', className ?? ''].join(' ').trim() || undefined} aria-sort={on ? (s.asc ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="xsl-sortbtn" onClick={() => press(col, text)} title={t('sortHint')}>
        {label}<span aria-hidden="true" className={on ? 'xsl-sortmark on' : 'xsl-sortmark'}>{on ? (s.asc ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  );
}

/** The age bar with its point in words under it: "EGP 21,000 late, 1–30 days" or "EGP 82,000, none late". Grey = not due yet. */
export function AgeWords({ id, wide = false }: { id: string; wide?: boolean }) {
  const { t } = useW(SW);
  const x = custFacts(id);
  const bal = x?.balanceMinor ?? 0;
  const late = x?.overdueMinor ?? 0;
  const words = !bal ? t('owesNothing') : late > 0 ? t('lateRange', { amount: whole(late), days: lateBand(x?.daysLate ?? 0) }) : t('noneLate', { amount: whole(bal) });
  const full = `${t('notDueYet')}: ${whole(notDue(id))}. ${late > 0 ? words : t('nothingLate')}.`;
  return (
    <span className={`xsl-graphw${wide ? ' xsl-graphw-wide' : ''}`}>
      <AgeBar notDue={notDue(id)} parts={ages(id)} total={bal} label={full} />
      <small className={late > 0 ? 'bx-bad' : undefined}>{late > 0 ? <Icon name="alert" size={12} /> : null}{words}</small>
    </span>
  );
}
/** The credit meter with its point in words: "43% of a EGP 150,000 limit". Limits are sample figures (say so near it). */
export function CreditWords({ id }: { id: string }) {
  const { t } = useW(SW);
  const x = custFacts(id);
  const p = limitPct(id);
  return (
    <span className="xsl-graphw">
      <Meter used={x?.balanceMinor ?? 0} of={x?.limitMinor ?? 0} label={t('creditUsed')} />
      <small>{t('limitUse', { pct: p, limit: whole(x?.limitMinor ?? 0) })}</small>
    </span>
  );
}
/** The key to the age bar's colours (grey first, then the late bands, warm and darker when older). */
export function AgeKey() {
  const { t } = useW(SW);
  return (
    <p className="bx-legend late xsl-agekey">
      <span><i className="nd" />{t('notDueYet')}</span>
      <span className="bx-muted">{t('lateKey')}</span>
      <span><i className="a0" />1–30</span><span><i className="a1" />31–60</span><span><i className="a2" />61–90</span><span><i className="a3" />90+</span>
    </p>
  );
}
/** The three figures Ben liked on customers D, each with its point in words. Pressing "Late" or "Late payers" can filter the page. */
export function OwedTiles({ d, onLate, lateOn = false }: { d: Data; onLate?: () => void; lateOn?: boolean }) {
  const { t } = useW(SW);
  const tn = useTn();
  const o = owedFigures(d);
  const pct = o.owed ? Math.round((o.late / o.owed) * 100) : 0;
  const tile = (label: string, value: ReactNode, sub: string, tone?: 'bad', click = false) => {
    const inner = <><span className="bx-kpi-label">{label}</span><b className={`xsl-tile-v${tone ? ' bx-bad' : ''}`}>{value}</b><small>{sub}</small></>;
    return click && onLate ? <button type="button" className="xsl-tile xsl-tile-btn" aria-pressed={lateOn} onClick={onLate}>{inner}</button> : <div className="xsl-tile">{inner}</div>;
  };
  return (
    <div className="xsl-tiles">
      {tile(t('owedToYou'), whole(o.owed), tn('owedSub', o.owing))}
      {tile(t('overdueWord'), whole(o.late), t('lateSub', { pct }), 'bad', true)}
      {tile(t('latePayers'), o.payers.length, o.payers.map((c) => c.name).join(t('listSep')) || t('nothingLate'), undefined, true)}
    </div>
  );
}

/** t() with a singular form: for n = 1 it uses the key's "One" twin when words.ts has one ("1 invoice", not "1 invoices"). */
export function useTn() {
  const { t } = useW(SW);
  return (k: keyof typeof SW, n: number, v: Record<string, string | number> = {}) => {
    const one = `${String(k)}One`;
    return n === 1 && one in SW ? t(one as keyof typeof SW, { ...v, n }) : t(k, { ...v, n });
  };
}

/** A link inside the app (keeps the address bar right, opens in a new tab with the middle button). */
export function Lnk({ to, go, children, className }: { to: string; go: Go; children: ReactNode; className?: string }) {
  return <a href={to} className={className} onClick={(e) => { e.preventDefault(); e.stopPropagation(); go(to); }}>{children}</a>;
}

export type Msg = { ok: boolean; text: string } | null;
/** Runs a real action and keeps the result message. */
export function useRun(reload: () => void) {
  const { t } = useW(SW);
  const [msg, setMsg] = useState<Msg>(null);
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); setMsg({ ok: true, text: ok }); } catch (e) { setMsg({ ok: false, text: t('failed', { why: errText(e) }) }); }
    reload();
  };
  return { msg, setMsg, run };
}
export const Note = ({ msg }: { msg: Msg }) => (msg ? <p className={msg.ok ? 'bx-note bx-note-ok' : 'bx-note bx-note-bad'} role="status">{msg.text}</p> : null);

/** The order's real next action (the same calls as bx/SalesOrder.tsx). Null for past (read-only) and cancelled orders. */
export type OrderAct = { label: string; icon: IconName; doIt: () => void };
export function useOrderAct(go: Go, reload: () => void) {
  const { t } = useW(SW);
  const r = useRun(reload);
  const canIssue = useCanIssue();
  const primary = (o: Order): OrderAct | null => {
    if (o.past) return null;
    if (o.status === 'open') return { label: t('askStock'), icon: 'box', doIt: () => void r.run(() => act.requestStock(o.id), t('doneAsked', { n: o.number })) };
    if (o.status === 'stock_requested') return { label: t('openRequest'), icon: 'file', doIt: () => go(o.requestId ? `/bx/stock/requests/${o.requestId}` : '/bx/stock/requests') };
    // Ben, 2 Dec 2026: "Ready to ship" ships in one press, for someone who may issue stock. Others still go to the stock request.
    if (o.status === 'approved' && o.requestId && canIssue) return { label: t('shipNow'), icon: 'truck', doIt: () => askShip(o, r.setMsg, reload) };
    if (o.status === 'approved') return { label: t('shipFromRequest'), icon: 'truck', doIt: () => go(o.requestId ? `/bx/stock/requests/${o.requestId}` : '/bx/stock/requests') };
    if (o.status === 'delivered') return { label: t('openInvoice'), icon: 'file', doIt: () => go(SAMPLE ? `/bx/sales/invoices/i-${o.id}` : invoiceLink(o)) };
    return null;
  };
  // Real data: the invoice made from the order, else the invoices list.
  const invoiceLink = (o: Order) => { const i = (liveSales().invoices ?? []).find((x) => x.orderId === o.id && x.status === 'issued'); return i ? `/bx/sales/invoices/${i.id}` : '/bx/sales/invoices'; };
  const cancel = (o: Order) => void r.run(() => act.cancel(o.id), t('doneCancelled', { n: o.number }));
  return { ...r, primary, cancel };
}

/** A two-step cancel: the first press asks, the second does it. */
export function CancelOrder({ o, onCancel, compact = false }: { o: Order; onCancel: (o: Order) => void; compact?: boolean }) {
  const { t } = useW(SW);
  const [ask, setAsk] = useState(false);
  if (o.past || o.status !== 'open') return null;
  if (!ask) return <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setAsk(true)}><Icon name="x" size={16} />{compact ? t('cancelShort') : t('cancelOrder')}</button>;
  return (
    <span className="xsl-ask" role="group" aria-label={t('confirmCancel')}>
      <span>{t('confirmCancel')}</span>
      <button type="button" className="bx-btn bx-btn-no" onClick={() => { setAsk(false); onCancel(o); }}>{t('yesCancel')}</button>
      <button type="button" className="bx-btn" onClick={() => setAsk(false)}>{t('keepIt')}</button>
    </span>
  );
}

/** Saves rows as a CSV file (opens in Excel). */
export function downloadCsv(name: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const blob = new Blob([`﻿${rows.map((r) => r.map(esc).join(',')).join('\n')}`], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Chevrons that point the reading way (they flip in Arabic). */
export const chev = (ar: boolean) => ({ start: (ar ? 'chevEnd' : 'chevStart') as IconName, end: (ar ? 'chevStart' : 'chevEnd') as IconName });

/** The seller's name on invoice paper: the signed-in company, never typed in (falls back to the sample company's word). */
export function useSeller() {
  const name = useCompanyName();
  const { t } = useT();
  return name || t('sampleCompany');
}
