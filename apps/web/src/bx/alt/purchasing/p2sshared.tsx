import type { ReactNode } from 'react';
import { BILLS_DUE, type Data, type PO, SUPPLIER_FACTS, type Supplier } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import { useW } from '../kit';
import { type Bill, bills, costHistory, DAY, gross } from './lib';
import { P2SW } from './wordsP2S';
import './p2s.css';

// Helpers for the second round of supplier pages (suppliers H-J, a supplier H-J). Only the P2S files use them. Money agrees with the
// other Purchasing pages, Home and Money: what we owe and when it falls due come from SUPPLIER_FACTS and BILLS_DUE (97,100 in all in the
// sample), the bills from bills() in lib.tsx (which is built to add up to the same figures).

export type P2SKey = keyof typeof P2SW;
/** Words of these pages, with a singular form: when the value n is 1, the key's "One" twin is used when it exists. */
export function useP2S() {
  const { t: raw, ar } = useW(P2SW);
  const t = (k: P2SKey, v: Record<string, string | number> = {}) => {
    const one = `${String(k)}One`;
    return v.n === 1 && one in P2SW ? raw(one as P2SKey, v) : raw(k, v);
  };
  return { t, ar };
}
export type P2ST = ReturnType<typeof useP2S>['t'];

/** Whole days from today to a date (negative: in the past). */
export const daysTo = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / DAY);
/** The phone number as a tap-to-call address. */
export const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
export const supNameOf = (d: Data, id: string) => d.suppliers.find((s) => s.id === id)?.name ?? id;

/** One supplier's money and goods, in one place. */
export function supFacts(d: Data, s: Supplier) {
  const f = SUPPLIER_FACTS[s.id];
  const owed = f?.owedMinor ?? 0;
  const terms = f?.termsDays ?? 30;
  const due = BILLS_DUE.find((b) => b.id === s.id);
  const dueAt = due && owed > 0 ? new Date(Date.now() + due.inDays * DAY).toISOString() : null;
  const all = bills(d).filter((b) => b.supplierId === s.id);
  const open = all.filter((b) => b.openMinor > 0).sort((a, b) => a.due.localeCompare(b.due));
  const pos = d.pos.filter((p) => p.supplierId === s.id);
  const coming = pos.filter((p) => p.status === 'ordered');
  const last = pos.filter((p) => p.receivedAt).sort((a, b) => (b.receivedAt ?? '').localeCompare(a.receivedAt ?? ''))[0];
  const items = [...new Set(pos.filter((p) => p.status !== 'cancelled').flatMap((p) => p.lines.map((l) => l.itemId)))];
  const paid = all.filter((b) => b.paidAt).sort((a, b) => (b.paidAt ?? '').localeCompare(a.paidAt ?? ''))[0];
  return { s, owed, terms, dueAt, inDays: dueAt ? (due?.inDays ?? null) : null, bills: all, open, pos, coming, last, items, lastPaid: paid?.paidAt ?? null };
}
export type SupFacts = ReturnType<typeof supFacts>;

/** What we bought from a supplier (all suppliers when sid is null) between `from` and `to` days ago, VAT included; cancelled orders
 *  do not count. */
export function spendIn(d: Data, sid: string | null, fromDaysAgo: number, toDaysAgo: number) {
  const a = Date.now() - fromDaysAgo * DAY;
  const b = Date.now() - toDaysAgo * DAY;
  return d.pos.filter((p) => p.status !== 'cancelled' && (!sid || p.supplierId === sid)).filter((p) => { const t = new Date(p.createdAt).getTime(); return t > a && t <= b; })
    .reduce((n, p) => n + gross(p), 0);
}

/** How an item's price moved with a supplier: the last price paid against the one before it (null when bought once). */
export function priceMove(d: Data, sid: string, itemId: string) {
  const h = costHistory(d, sid, itemId);
  const last = h[h.length - 1];
  const before = [...h].reverse().find((x) => last && x.cost !== last.cost) ?? h[h.length - 2];
  if (!last) return null;
  const pct = before && before.cost ? Math.round(((last.cost - before.cost) / before.cost) * 100) : null;
  return { h, last, before: before ?? null, pct };
}

/** Due in words: "today", "tomorrow", "in 3 days", "2 days late". */
export function dueIn(t: P2ST, n: number) {
  return n < 0 ? t('daysLate', { n: -n }) : n === 0 ? t('dueToday') : n === 1 ? t('dueTomorrow') : t('inDays', { n });
}
/** A price change in words with a symbol: "▲ 131% dearer", "▼ 4% cheaper", "= same price". Dearer is the bad way. */
export function PriceWord({ pct }: { pct: number | null }) {
  const { t } = useP2S();
  if (pct === null) return <span className="bx-muted">{t('boughtOnce')}</span>;
  if (pct === 0) return <span className="xp2s-pw">= {t('samePrice')}</span>;
  return pct > 0
    ? <span className="xp2s-pw xp2s-pw-up"><span aria-hidden="true">▲</span> {t('dearerBy', { n: pct })}</span>
    : <span className="xp2s-pw xp2s-pw-down"><span aria-hidden="true">▼</span> {t('cheaperBy', { n: -pct })}</span>;
}

/** A supplier's money state in words, with an icon (never colour alone): late, pay by a date, or nothing due. */
export function DuePill({ f, strong = false }: { f: SupFacts; strong?: boolean }) {
  const { t } = useP2S();
  const fmt = useFmt().short;
  if (!f.dueAt || f.inDays === null) return <span className="xp2s-pill xp2s-pill-ok"><span className="xp2s-ic"><Icon name="check" size={14} /></span>{t('nothingDue')}</span>;
  if (f.inDays < 0) return <span className="xp2s-pill xp2s-pill-bad"><span className="xp2s-ic"><Icon name="alert" size={14} /></span>{t('lateSince', { date: fmt(f.dueAt) })}</span>;
  return <span className={`xp2s-pill xp2s-pill-due${strong ? ' xp2s-pill-strong' : ''}`}><span className="xp2s-ic"><Icon name="clock" size={14} /></span>{t('payBy', { date: fmt(f.dueAt) })}</span>;
}

/** A short header with the full text on hover (Ben: short table headers, full text in `title`). */
export const Hd = ({ short, full }: { short: string; full: string }) => <span title={full}>{short}</span>;

/** A link that stays in the app. */
export function Lk({ go, to, children, className }: { go: (to: string) => void; to: string; children: ReactNode; className?: string }) {
  return <a href={to} className={className ?? 'xp2s-link'} onClick={(e) => { e.preventDefault(); e.stopPropagation(); go(to); }}>{children}</a>;
}

/** The open bills of a supplier as words: "BILL-8010 (EGP 40,000), BILL-8012 (EGP 28,600)". */
export const billList = (bs: Bill[], sep: string) => bs.map((b) => `${b.number} (${whole(b.openMinor)})`).join(sep);
/** Where a purchase order stands, as a word key and a tone. */
export function poStands(p: PO, bs: Bill[]): { k: P2SKey; tone: 'way' | 'open' | 'done' | 'off' } {
  if (p.status === 'cancelled') return { k: 'standCancelled', tone: 'off' };
  if (p.status === 'ordered') return { k: 'standOnWay', tone: 'way' };
  const b = bs.find((x) => x.po.id === p.id);
  if (!b) return { k: 'standReceived', tone: 'open' };
  return b.openMinor > 0 ? { k: 'standBilledOpen', tone: 'open' } : { k: 'standPaid', tone: 'done' };
}
