import { type ReactNode, useState } from 'react';
import { invoices, type Invoice } from '../../areas/sales';
import { act, CUSTOMER_FACTS, COST, type Data, errText, itemOf, type Order, type Status } from '../../data';
import { Icon, type IconName } from '../../icons';
import type { Go } from '../../Shell';
import { withVat } from '../../ui';
import { useCompanyName, useW } from '../kit';
import { useT } from '../../words';
import { SW } from './words';

// Small helpers shared by the sales section's new versions (bx/alt/sales). Only this folder uses them.

export const DAY = 86_400_000;
export const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / DAY));
export const daysTo = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / DAY);
export const itemName = (d: Data, id: string, ar: boolean) => (ar ? itemOf(d, id)?.nameAr : itemOf(d, id)?.name) ?? id;
export const custName = (d: Data, id: string) => d.customers.find((c) => c.id === id)?.name ?? id;
export const facts = (id: string) => CUSTOMER_FACTS[id];
export const invTotal = (i: Invoice) => i.subMinor + i.vatMinor;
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

/** What a customer owes, by age: 0-30, 31-60, 61-90, 90+ days. */
export function ages(id: string): [number, number, number, number] {
  const x = CUSTOMER_FACTS[id];
  if (!x) return [0, 0, 0, 0];
  const out: [number, number, number, number] = [x.balanceMinor - x.overdueMinor, 0, 0, 0];
  const b = x.daysLate > 90 ? 3 : x.daysLate > 60 ? 2 : x.daysLate > 30 ? 1 : 0;
  out[b] += x.overdueMinor;
  return out;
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
  const primary = (o: Order): OrderAct | null => {
    if (o.past) return null;
    if (o.status === 'open') return { label: t('askStock'), icon: 'box', doIt: () => void r.run(() => act.requestStock(o.id), t('doneAsked', { n: o.number })) };
    if (o.status === 'stock_requested') return { label: t('openRequest'), icon: 'file', doIt: () => go(o.requestId ? `/bx/stock/requests/${o.requestId}` : '/bx/stock/requests') };
    if (o.status === 'approved') return { label: t('shipFromRequest'), icon: 'truck', doIt: () => go(o.requestId ? `/bx/stock/requests/${o.requestId}` : '/bx/stock/requests') };
    if (o.status === 'delivered') return { label: t('openInvoice'), icon: 'file', doIt: () => go(`/bx/sales/invoices/i-${o.id}`) };
    return null;
  };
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
