import type { ReactNode } from 'react';
import { COST, type Data, onHand } from '../../data';
import { Icon } from '../../icons';
import { useFmt } from '../../Shell';
import { useW } from '../kit';
import type { XCount, XTransfer } from './facts';
import { S2CW } from './wordsS2C';
import './s2c.css';

// Shared by the lead's Stock pages of round 2 (transfer G-I, counts G-I, count G-I). Transfers and counts had no pick (Ben: "hate
// all 3", "all 3 are shit"); transfer B and count D are his picks for the records (.temp/track-c/critique-stock.md).

export function useC() {
  return { ...useW(S2CW), f: useFmt() };
}
export type CT = ReturnType<typeof useC>['t'];

const DAY = 86_400_000;
export const days = (a: string | null | undefined, b: string | null | undefined) => (a && b ? Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / DAY)) : null);
export const costOf = (itemId: string) => COST[itemId] ?? 0;
export const lineValue = (lines: { itemId: string; qty: number }[]) => lines.reduce((s, l) => s + l.qty * costOf(l.itemId), 0);
export const countValue = (c: XCount) => c.delta * costOf(c.itemId);

/** A transfer's steps across the page: asked, approved, sent, received; days in transit under "sent". */
export function TrSteps({ x }: { x: XTransfer }) {
  const { t, f } = useC();
  const stopped = x.status === 'rejected' || x.status === 'cancelled';
  const steps = [
    { k: 'ask', label: t('stAsk'), at: x.createdAt, done: true },
    { k: 'ok', label: stopped ? t(x.status === 'rejected' ? 'stRejected' : 'stCancelled') : t('stOk'), at: x.decidedAt, done: !!x.decidedAt || stopped, bad: stopped },
    { k: 'sent', label: t('stSent'), at: x.dispatchedAt, done: !!x.dispatchedAt },
    { k: 'got', label: t('stGot'), at: x.receivedAt, done: !!x.receivedAt },
  ];
  const transit = days(x.dispatchedAt, x.receivedAt ?? (x.dispatchedAt ? new Date().toISOString() : null));
  return (
    <ol className="xs2c-steps" aria-label={t('steps')}>
      {steps.map((s, n) => (
        <li key={s.k} className={`${s.done ? 'xs2c-done' : ''}${s.bad ? ' xs2c-stop' : ''}`}>
          <span className="xs2c-dot" aria-hidden="true">{s.bad ? <Icon name="x" size={12} /> : s.done ? <Icon name="check" size={12} /> : n + 1}</span>
          <span className="xs2c-stxt"><b>{s.label}</b><small>{s.at ? f.short(s.at) : stopped && n > 1 ? '—' : t('later')}{s.k === 'sent' && transit !== null ? ` · ${x.receivedAt ? t('tookDays', { n: transit }) : t('onRoadDays', { n: transit })}` : ''}</small></span>
        </li>
      ))}
    </ol>
  );
}

/** Book quantity against counted, as two bars on one scale, with the difference in words. */
export function CountBars({ c }: { c: XCount }) {
  const { t } = useC();
  const max = Math.max(c.expectedQty, c.countedQty, 1);
  return (
    <div className="xs2c-bars" role="img" aria-label={t('barsLabel', { book: c.expectedQty, counted: c.countedQty })}>
      <span className="xs2c-bar-l">{t('inBooks')}</span><span className="xs2c-bar"><i className="xs2c-bk" style={{ inlineSize: `${(c.expectedQty / max) * 100}%` }} /></span><b>{c.expectedQty}</b>
      <span className="xs2c-bar-l">{t('counted')}</span><span className="xs2c-bar"><i className={c.delta < 0 ? 'xs2c-lo' : 'xs2c-hi'} style={{ inlineSize: `${(c.countedQty / max) * 100}%` }} /></span><b>{c.countedQty}</b>
    </div>
  );
}

/** "4 missing (EGP 84 at cost)" / "10 found (EGP 80 at cost)" / "Matches". */
export function DeltaWords({ c, unit }: { c: XCount; unit: string }) {
  const { t } = useC();
  const v = Math.abs(countValue(c)) / 100;
  const money = `EGP ${v.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
  if (c.delta === 0) return <span className="xs2c-dw">{t('matches')}</span>;
  return <span className={`xs2c-dw ${c.delta < 0 ? 'xs2c-dw-bad' : 'xs2c-dw-up'}`}><span className="xs2c-ic"><Icon name={c.delta < 0 ? 'alert' : 'plus'} size={13} /></span>{t(c.delta < 0 ? 'missingN' : 'foundN', { n: Math.abs(c.delta), unit, money })}</span>;
}

export const stockAt = (d: Data, itemId: string, wh: string) => onHand(d, itemId, wh);

export function Kv({ k, v, bad = false }: { k: ReactNode; v: ReactNode; bad?: boolean }) {
  return <div className="xs2c-kv"><dt>{k}</dt><dd className={bad ? 'bx-bad' : undefined}>{v}</dd></div>;
}
