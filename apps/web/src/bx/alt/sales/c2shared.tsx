import type { ReactNode } from 'react';
import type { Data } from '../../data';
import { custFacts } from '../../live/sales';
import { Icon } from '../../icons';
import { Meter } from '../../kit/viz';
import { whole } from '../../Shell';
import { useW } from '../kit';
import { allInvoices, type Invoice, type SortState } from './shared';
import { C2W } from './wordsC2';
import './c2.css';

// Helpers for the second round of customer pages (customers H-J, a customer G-I). Only the C2 files use them.

export type C2Key = keyof typeof C2W;
/** Words of these pages, with a singular form: when the value n is 1, the key's "One" twin is used when it exists ("1 day late",
 *  not "1 days late"). tn(k, n) is the same with n given apart. */
export function useC2() {
  const { t: raw, ar } = useW(C2W);
  const t = (k: C2Key, v: Record<string, string | number> = {}) => {
    const one = `${String(k)}One`;
    return v.n === 1 && one in C2W ? raw(one as C2Key, v) : raw(k, v);
  };
  const tn = (k: C2Key, n: number, v: Record<string, string | number> = {}) => t(k, { ...v, n });
  return { t, tn, ar };
}

/** The phone number as a tap-to-call address (digits and the leading + only). */
export const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
export const DAY = 86_400_000;
export const todayIso = () => new Date().toISOString().slice(0, 10);

/** One customer's money facts in one place (sample facts in the sample build, open items on real data: bx/live/sales.ts). */
export function cmoney(id: string) {
  const x = custFacts(id);
  const bal = x?.balanceMinor ?? 0;
  const late = x?.overdueMinor ?? 0;
  const limit = x?.limitMinor ?? 0;
  return { bal, late, days: late > 0 ? x?.daysLate ?? 0 : 0, limit, pct: limit > 0 ? Math.round((bal / limit) * 100) : 0, notDue: bal - late, sp: x?.salesperson ?? '' };
}
/** The credit verdict: fine under 50%, watch under 80%, near from 80%, over above 100%. Limits are sample figures. */
export type Verdict = 'fine' | 'watch' | 'near' | 'over';
export const verdictOf = (pct: number): Verdict => (pct > 100 ? 'over' : pct >= 80 ? 'near' : pct >= 50 ? 'watch' : 'fine');
const VERDICT_KEY: Record<Verdict, C2Key> = { fine: 'vFine', watch: 'vWatch', near: 'vNear', over: 'vOver' };

export const lastOrderOf = (d: Data, id: string) => d.orders.filter((o) => o.customerId === id && o.status !== 'cancelled').sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
export const invoicesOf = (d: Data, id: string) => allInvoices(d).filter((i) => i.customerId === id);
export const openOf = (d: Data, id: string) => invoicesOf(d, id).filter((i) => i.status !== 'paid');
export const lastPaidOf = (d: Data, id: string) => invoicesOf(d, id).filter((i) => i.paidAt).sort((a, b) => (b.paidAt ?? '').localeCompare(a.paidAt ?? ''))[0];
/** Whole days from today to the date (negative: in the past). */
export const daysFromNow = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / DAY);
/** The branch (warehouse) a customer is served from most. */
export function mainBranch(d: Data, id: string): string {
  const n = new Map<string, number>();
  for (const o of d.orders) if (o.customerId === id) n.set(o.warehouseId, (n.get(o.warehouseId) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}

/** The customer's status in words, with a symbol so colour is never the only sign. */
export function StatusPill({ id, strong = false }: { id: string; strong?: boolean }) {
  const { t } = useC2();
  const m = cmoney(id);
  const cls = strong ? ' bx-badge-strong' : '';
  if (m.late > 0) return <span className={`bx-badge bx-badge-bad${cls} xs-c2-pill`}><Icon name="alert" size={12} />{t('stLateDays', { n: m.days })}</span>;
  if (m.bal > 0) return <span className={`bx-badge bx-badge-ok${cls} xs-c2-pill`}><Icon name="check" size={12} />{t('stOnTime')}</span>;
  return <span className="bx-badge bx-badge-done xs-c2-pill">{t('stOwesNothing')}</span>;
}

/** The credit limit in one line with its verdict: "Uses 33% of a EGP 250,000 limit (sample): fine". */
export function CreditLine({ id, meter = true }: { id: string; meter?: boolean }) {
  const { t } = useC2();
  const m = cmoney(id);
  const v = verdictOf(m.pct);
  return (
    <span className={`xs-c2-credit xs-c2-v-${v}`}>
      {meter ? <Meter used={m.bal} of={m.limit} label={t('creditUsed')} /> : null}
      <small>{t('creditSays', { pct: m.pct, limit: whole(m.limit) })} <b>{t(VERDICT_KEY[v])}</b></small>
    </span>
  );
}
/** Ben (2 Dec 2026) on customers D: "what is credit limit, did you add a feature where we can add credit limit?". The answer, on the page. */
export function CreditExplain() {
  const { t } = useC2();
  return (
    <details className="xs-c2-explain">
      <summary>{t('whatIsLimit')}</summary>
      <p>{t('limitIs')}</p>
      <p><b>{t('limitSample')}</b></p>
    </details>
  );
}

/** A tap-to-call link (opens the phone's dialler). */
export function TelLink({ phone, label, big = false }: { phone: string; label?: ReactNode; big?: boolean }) {
  const { t } = useC2();
  return (
    <a className={big ? 'bx-btn bx-btn-primary xs-c2-callbig' : 'xs-c2-tel'} href={tel(phone)} onClick={(e) => e.stopPropagation()} aria-label={`${t('call')} ${phone}`}>
      <Icon name="phone" size={big ? 16 : 14} />{label ?? <bdi>{phone}</bdi>}
    </a>
  );
}

/** A sortable header with a short label and the full words in its title (Ben: short headers, full text on hover). */
export function C2Th<K extends string>({ col, s, press, label, full, num = false, text = false }: { col: K; s: SortState<K>; press: (k: K, text?: boolean) => void; label: string; full?: string; num?: boolean; text?: boolean }) {
  const { t } = useC2();
  const on = s.k === col;
  return (
    <th scope="col" className={num ? 'bx-num' : undefined} aria-sort={on ? (s.asc ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="xs-c2-sortbtn" onClick={() => press(col, text)} title={`${full ?? label}. ${t('sortHint')}`}>
        {label}<span aria-hidden="true" className={on ? 'xs-c2-sortmark on' : 'xs-c2-sortmark'}>{on ? (s.asc ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  );
}

/** An invoice's state in words: paid, part paid, late N days, due in N days. */
export function InvState({ i }: { i: Invoice }) {
  const { t } = useC2();
  if (i.status === 'paid') return <span className="bx-badge bx-badge-ok">{t('stPaid')}</span>;
  const n = daysFromNow(i.due);
  if (i.status === 'overdue') return <span className="bx-badge bx-badge-bad"><Icon name="alert" size={12} />{t('lateN', { n: Math.max(1, -n) })}</span>;
  return <span className={`bx-badge ${i.paidMinor > 0 ? 'bx-badge-warn' : 'bx-badge-info'}`}>{i.paidMinor > 0 ? `${t('partPaid')} · ` : ''}{n <= 0 ? t('dueToday') : t('dueInN', { n })}</span>;
}
