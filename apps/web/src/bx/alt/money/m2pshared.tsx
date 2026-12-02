import type { ReactNode } from 'react';
import { money } from '../../Shell';
import { Icon } from '../../icons';
import { useFmt } from '../../Shell';
import { Crumbs } from '../../ui';
import type { Go } from '../../Shell';
import { useW } from '../kit';
import { cleared, type Payment } from './facts';
import { M2PW } from './wordsM2P';
import './m2p.css';

// Shared by the lead's Money pages of round 2 (payments G-I, payment G-I), from Ben's picks E and F (.temp/track-c/critique-money.md).
// Every figure comes from the same sample payments (one per paid invoice and bill), so the pages agree with Sales and Purchasing.

export function useP() {
  return { ...useW(M2PW), f: useFmt() };
}
export type PT = ReturnType<typeof useP>['t'];

/** Crumbs that start at Home (the picks' crumbs started at Money). */
export function PCrumbs({ go, items }: { go: Go; items: { label: string; to?: string }[] }) {
  const { t } = useW(M2PW);
  return <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('money') }, ...items]} />;
}

export const signedOf = (p: Payment) => (p.dir === 'in' ? p.amountMinor : -p.amountMinor);
export const partyIdOf = (p: Payment) => p.partyTo.split('/').pop() ?? p.party;

/** An amount with + or − as a symbol and a word for screen readers (colour is never the only sign). */
export function Amt({ minor, strong = false }: { minor: number; strong?: boolean }) {
  const { t } = useW(M2PW);
  const v = <><span aria-hidden="true">{minor > 0 ? '+ ' : minor < 0 ? '− ' : ''}</span><span className="bx-sr">{t(minor >= 0 ? 'moneyIn' : 'moneyOut')} </span>{money(Math.abs(minor))}</>;
  return <span className={`bx-num xm2p-amt ${minor > 0 ? 'xm2p-in' : minor < 0 ? 'xm2p-out' : ''}`}>{strong ? <b>{v}</b> : v}</span>;
}

/** On the bank statement yet? (sample rule: a transfer clears in 2 days, a cheque in 15; cash never goes to the bank). */
export function Cleared({ p }: { p: Payment }) {
  const { t } = useW(M2PW);
  if (p.method === 'cash') return <span className="xm2p-st bx-muted">{t('cashNoBank')}</span>;
  return cleared(p)
    ? <span className="xm2p-st xm2p-ok"><span className="xm2p-ic"><Icon name="check" size={12} /></span>{t('onStatement')}</span>
    : <span className="xm2p-st xm2p-wait"><span className="xm2p-ic"><Icon name="clock" size={12} /></span>{t('notYet')}</span>;
}

export function Kv({ k, v }: { k: ReactNode; v: ReactNode }) {
  return <div className="xm2p-kv"><dt>{k}</dt><dd>{v}</dd></div>;
}
