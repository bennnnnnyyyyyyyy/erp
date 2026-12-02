import type { ReactNode } from 'react';
import { SUPPLIER_FACTS } from '../../data';
import { Icon } from '../../icons';
import { useFmt } from '../../Shell';
import { useW } from '../kit';
import { type Bill, billGross, DAY, daysFrom } from './lib';
import { P2BW } from './wordsP2B';
import './p2b.css';

// Shared by the bill versions of round 2 (bills G-I, bill G-I). Bills had no pick (Ben on A-C: "3 new versions this is shit"), so
// these start from his patterns and the critique (.temp/track-c/critique-purchasing.md). Only these six pages use this file.

export type BSt = 'overdue' | 'part' | 'unpaid' | 'paid';
export const bSt = (b: Bill): BSt => (b.status === 'paid' ? 'paid' : b.status === 'overdue' ? 'overdue' : b.part ? 'part' : 'unpaid');
const WORD = { overdue: 'stLate', part: 'stPart', unpaid: 'stUnpaid', paid: 'stPaid' } as const;
const TONE = { overdue: 'bad', part: 'warn', unpaid: 'info', paid: 'ok' } as const;
export const B_RANK: Record<BSt, number> = { overdue: 0, part: 1, unpaid: 2, paid: 3 };

export function useB() {
  const w = useW(P2BW);
  return { ...w, f: useFmt() };
}
export type BT = ReturnType<typeof useB>['t'];

export function BStBadge({ b }: { b: Bill }) {
  const { t } = useW(P2BW);
  const s = bSt(b);
  return <span className={`bx-badge bx-badge-${TONE[s]}`}>{t(WORD[s])}</span>;
}

/** When the money is due, in words: "3 days late", "Due in 5 days", "Paid 26 Nov". */
export function BWhere({ b }: { b: Bill }) {
  const { t, f } = useB();
  const n = daysFrom(b.due);
  if (b.status === 'paid') return <span className="xp2b-where xp2b-w-paid"><span className="xp2b-ic"><Icon name="check" size={13} /></span>{t('paidOn', { date: f.short(b.paidAt ?? b.due) })}</span>;
  if (n < 0) return <span className="xp2b-where xp2b-w-late"><span className="xp2b-ic"><Icon name="alert" size={13} /></span>{-n === 1 ? t('lateOne') : t('lateN', { n: -n })}</span>;
  return <span className={`xp2b-where${n <= 7 ? ' xp2b-w-soon' : ''}`}><span className="xp2b-ic"><Icon name="clock" size={13} /></span>{n === 0 ? t('dueToday') : n === 1 ? t('dueOne') : t('dueN', { n })}</span>;
}

export const openSum = (l: Bill[]) => l.reduce((s, b) => s + b.openMinor, 0);
export const grossSum = (l: Bill[]) => l.reduce((s, b) => s + billGross(b), 0);
export const paidSum = (l: Bill[]) => l.reduce((s, b) => s + b.paidMinor, 0);
export const inLast = (iso: string | null, days: number) => !!iso && Date.now() - new Date(iso).getTime() <= days * DAY;
export const termsOf = (id: string) => SUPPLIER_FACTS[id]?.termsDays ?? 30;

/** The bill's steps across the page: goods received, bill in, part paid, paid in full. */
export function BSteps({ b }: { b: Bill }) {
  const { t, f } = useB();
  const s = bSt(b);
  const steps = [
    { k: 'got', label: t('stepGot'), sub: b.po.receivedAt ? f.short(b.po.receivedAt) : undefined, done: true },
    { k: 'in', label: t('stepIn'), sub: f.short(b.date), done: true },
    // A bill paid in one go skips the part-paid step; it shows only while some is paid and some is left.
    ...(s === 'paid' ? [] : [{ k: 'part', label: t('stepPart'), sub: b.paidMinor > 0 && b.paidAt ? f.short(b.paidAt) : undefined, done: b.paidMinor > 0 }]),
    { k: 'paid', label: t('stepPaid'), sub: s === 'paid' ? f.short(b.paidAt ?? b.due) : t('dueShort', { date: f.short(b.due) }), done: s === 'paid' },
  ];
  return (
    <ol className="xp2b-steps" aria-label={t('steps')}>
      {steps.map((x, n) => (
        <li key={x.k} className={`${x.done ? 'xp2b-done' : ''}${s === 'overdue' && x.k === 'paid' ? ' xp2b-late' : ''}`}>
          <span className="xp2b-dot" aria-hidden="true">{x.done ? <Icon name="check" size={12} /> : n + 1}</span>
          <span className="xp2b-stxt"><b>{x.label}</b>{x.sub ? <small>{x.sub}</small> : null}</span>
        </li>
      ))}
    </ol>
  );
}

export function Kv({ k, v, bad = false }: { k: ReactNode; v: ReactNode; bad?: boolean }) {
  return <div className="xp2b-kv"><dt>{k}</dt><dd className={bad ? 'bx-bad' : undefined}>{v}</dd></div>;
}
