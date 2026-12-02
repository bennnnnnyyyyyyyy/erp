import type { ReactNode } from 'react';
import { type Data, type PO, SUPPLIER_FACTS } from '../../data';
import { Icon, type IconName } from '../../icons';
import { useW } from '../kit';
import { type Bill, costHistory, daysFrom, expected, shortQty } from './lib';
import { WP2O } from './wordsP2O';
import './p2o.css';

// Shared parts of the round 2 purchase order pages (bxpos H-J, bxpo H-J: Ben's picks D pushed further). Their CSS (p2o.css) comes in
// here, which every one of them uses. "Where it stands" is one word set for an order: late to arrive, arriving, bill late, to pay,
// paid, cancelled; it sorts with what needs someone first.

export const useP2O = () => useW(WP2O);
export type P2T = ReturnType<typeof useP2O>['t'];

/** A number of days in words, with the right Arabic form (1, 2, 3-10, 11 and more). */
export function daysTxt(t: P2T, n: number) {
  const a = Math.abs(n);
  return t(a === 1 ? 'day1' : a === 2 ? 'day2' : a >= 3 && a <= 10 ? 'daysFew' : 'daysMany', { n: a });
}

export type Stage = 'late' | 'arriving' | 'billLate' | 'toPay' | 'paid' | 'cancelled';
/** Sort rank: what needs someone first. */
export const STAGE_RANK: Record<Stage, number> = { late: 0, billLate: 1, arriving: 2, toPay: 3, paid: 4, cancelled: 5 };
const STAGE_ICON: Record<Stage, IconName> = { late: 'alert', billLate: 'alert', arriving: 'truck', toPay: 'wallet', paid: 'check', cancelled: 'x' };

export type Standing = { stage: Stage; bill?: Bill; short: number; days: number };
/** Where an order stands, from the order and its bill. `days`: to the expected day (arriving / late) or to the bill's due day. */
export function standing(p: PO, bl: Bill[]): Standing {
  const short = p.lines.reduce((s, _, i) => s + shortQty(p, i), 0);
  if (p.status === 'cancelled') return { stage: 'cancelled', short: 0, days: 0 };
  if (p.status === 'ordered') { const days = daysFrom(expected(p)); return { stage: days < 0 ? 'late' : 'arriving', short: 0, days }; }
  const bill = bl.find((b) => b.po.id === p.id);
  if (!bill || bill.status === 'paid') return { stage: 'paid', bill, short, days: 0 };
  return { stage: bill.status === 'overdue' ? 'billLate' : 'toPay', bill, short, days: daysFrom(bill.due) };
}

/** Where it stands, in words with an icon (never colour alone). `fmt` formats a date. */
export function StandWords({ s, fmt, wide = false }: { s: Standing; fmt: (iso: string) => string; wide?: boolean }) {
  const { t } = useP2O();
  let text: string;
  if (s.stage === 'late') text = t('stLate', { days: daysTxt(t, s.days) });
  else if (s.stage === 'arriving') text = s.days === 0 ? t('stArrivesToday') : t('stArrivesIn', { days: daysTxt(t, s.days) });
  else if (s.stage === 'billLate') text = t('stBillLate', { date: fmt(s.bill!.due) });
  else if (s.stage === 'toPay') text = t('stToPay', { date: fmt(s.bill!.due) });
  else if (s.stage === 'paid') text = t('stPaid');
  else text = t('stCancelled');
  return (
    <span className={`xp2o-st xp2o-st-${s.stage}`}>
      <span className="xp2o-ico" aria-hidden="true"><Icon name={STAGE_ICON[s.stage]} size={14} /></span>
      <span>{text}{wide && s.short ? <span className="xp2o-st-short"> · {t('cameShort', { n: s.short })}</span> : null}</span>
    </span>
  );
}

/** What we paid for the item the time before this order (same supplier), or null. */
export function lastCostBefore(d: Data, p: PO, itemId: string) {
  const h = costHistory(d, p.supplierId, itemId).filter((x) => x.po.id !== p.id && x.at < p.createdAt);
  return h[h.length - 1] ?? null;
}
/** Price change against last time, in words; equal says "same", never "better". */
export function CostCompare({ now, before, fmt }: { now: number; before: { cost: number; at: string } | null; fmt: (iso: string) => string }) {
  const { t } = useP2O();
  if (!before) return <span className="bx-muted">{t('firstTime')}</span>;
  if (before.cost === now) return <span className="bx-muted">{t('sameAsLast', { date: fmt(before.at) })}</span>;
  const pct = Math.round(((now - before.cost) / before.cost) * 100);
  return now > before.cost
    ? <span className="xp2o-up"><span className="xp2o-ico" aria-hidden="true">▲</span>{t('costUp', { p: Math.abs(pct) || '<1' })}</span>
    : <span className="xp2o-down"><span className="xp2o-ico" aria-hidden="true">▼</span>{t('costDown', { p: Math.abs(pct) || '<1' })}</span>;
}

export const termsDays = (supplierId: string) => SUPPLIER_FACTS[supplierId]?.termsDays ?? 30;

/** A small labelled pair. */
export const Pair = ({ k, v }: { k: ReactNode; v: ReactNode }) => <div className="xp2o-pair"><dt>{k}</dt><dd>{v}</dd></div>;
