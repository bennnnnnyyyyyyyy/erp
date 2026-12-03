import type { ReactNode } from 'react';
import { type Data, warehouseName } from '../../data';
import { custFacts } from '../../live/sales';
import { Icon } from '../../icons';
import { useFmt } from '../../Shell';
import { useW } from '../kit';
import { DAY, daysTo, invTotal, type Invoice, partPaid } from './shared';
import { paidOn } from './facts';
import { I2W } from './wordsI2';
import './i2.css';

// Shared by the invoice versions of round 2 (invoices H-J, invoice H-J): they start from Ben's pick D and push it further
// (.temp/track-c/critique-sales.md). Only these six pages use this file.

export type St = 'overdue' | 'part' | 'unpaid' | 'paid';
/** One status for an invoice, the same everywhere on the page (the pick's bug: the title said "Not paid yet" for a part-paid one). */
export const stOf = (i: Invoice): St => (i.status === 'paid' ? 'paid' : i.status === 'overdue' ? 'overdue' : partPaid(i) ? 'part' : 'unpaid');
const ST_WORD = { overdue: 'stLate', part: 'stPart', unpaid: 'stUnpaid', paid: 'stPaid' } as const;
const ST_TONE = { overdue: 'bad', part: 'warn', unpaid: 'info', paid: 'ok' } as const;
export const ST_RANK: Record<St, number> = { overdue: 0, part: 1, unpaid: 2, paid: 3 };

export function useI2() {
  const w = useW(I2W);
  const f = useFmt();
  return { ...w, f };
}

export function StBadge({ i }: { i: Invoice }) {
  const { t } = useW(I2W);
  const s = stOf(i);
  return <span className={`bx-badge bx-badge-${ST_TONE[s]}`}>{t(ST_WORD[s])}</span>;
}

/** Where the money stands, in words: "12 days late", "Due in 5 days", "Due today", "Paid 3 Dec". */
export function Where({ i }: { i: Invoice }) {
  const { t, f } = useI2();
  const n = daysTo(i.due);
  if (i.status === 'paid') return <span className="xs-i2-where paid"><Icon name="check" size={13} />{t('paidOn', { date: f.short(paidOn(i)) })}</span>;
  if (n < 0) return <span className="xs-i2-where late"><Icon name="alert" size={13} />{-n === 1 ? t('lateOne') : t('lateN', { n: -n })}</span>;
  return <span className={`xs-i2-where${n <= 7 ? ' soon' : ''}`}><Icon name="clock" size={13} />{n === 0 ? t('dueToday') : n === 1 ? t('dueOne') : t('dueN', { n })}</span>;
}

export const custOf = (d: Data, id: string) => d.customers.find((c) => c.id === id);
export const custName = (d: Data, id: string) => custOf(d, id)?.name ?? id;
export const whOf = (i: Invoice) => i.order?.warehouseId ?? null;
export const whName = (d: Data, i: Invoice, ar: boolean) => { const w = whOf(i); if (!w) return null; const x = d.warehouses.find((k) => k.id === w); return (ar ? x?.nameAr : null) ?? x?.name ?? warehouseName(d, w); };
export const inLast = (iso: string, days: number) => Date.now() - new Date(iso).getTime() <= days * DAY;
export const openSum = (l: Invoice[]) => l.reduce((s, i) => s + i.openMinor, 0);
export const totalSum = (l: Invoice[]) => l.reduce((s, i) => s + invTotal(i), 0);
export const vatSum = (l: Invoice[]) => l.reduce((s, i) => s + i.vatMinor, 0);
export const lateDays = (i: Invoice) => Math.max(0, -daysTo(i.due));
export const customerLate = (id: string) => custFacts(id)?.overdueMinor ?? 0;
export const customerBalance = (id: string) => custFacts(id)?.balanceMinor ?? 0;

/** "Invoices: 3" (no plural trouble in either language). */
export function useCount() {
  const { t } = useW(I2W);
  return (n: number) => t('invoicesN', { n });
}

/** The invoice's steps across the page, left to right (Ben on documents: "the status change of D but horizontal"). */
export function InvSteps({ i }: { i: Invoice }) {
  const { t, f } = useI2();
  const s = stOf(i);
  const steps: { k: string; label: string; sub?: string; done: boolean; now: boolean }[] = [
    { k: 'issued', label: t('stepIssued'), sub: f.short(i.date), done: true, now: false },
    { k: 'part', label: t('stepPart'), sub: i.paidMinor > 0 && i.paidAt ? f.short(i.paidAt) : undefined, done: i.paidMinor > 0, now: s === 'part' },
    { k: 'paid', label: t('stepPaid'), sub: s === 'paid' ? f.short(paidOn(i)) : t('dueShort', { date: f.short(i.due) }), done: s === 'paid', now: false },
  ];
  return (
    <ol className="xs-i2-steps" aria-label={t('steps')}>
      {steps.map((x, n) => (
        <li key={x.k} className={`${x.done ? 'done' : ''}${x.now ? ' now' : ''}${s === 'overdue' && x.k === 'paid' ? ' late' : ''}`} aria-current={x.now ? 'step' : undefined}>
          <span className="xs-i2-dot" aria-hidden="true">{x.done ? <Icon name="check" size={12} /> : n + 1}</span>
          <span><b>{x.label}</b>{x.sub ? <small>{x.sub}</small> : null}</span>
        </li>
      ))}
    </ol>
  );
}

/** Paid share of the invoice as a bar, with its point in words beside it. */
export function PaidBar({ i }: { i: Invoice }) {
  const { t } = useI2();
  const total = invTotal(i) || 1;
  const pct = Math.round((i.paidMinor / total) * 100);
  return (
    <div className="xs-i2-paidbar">
      <span className="xs-i2-paidbar-track" role="img" aria-label={t('paidPct', { pct })}><i style={{ inlineSize: `${pct}%` }} /></span>
      <small>{t('paidPct', { pct })}</small>
    </div>
  );
}

export function Kv({ k, v, bad = false }: { k: ReactNode; v: ReactNode; bad?: boolean }) {
  return <div className="xs-i2-kv"><dt>{k}</dt><dd className={bad ? 'bx-bad' : undefined}>{v}</dd></div>;
}
