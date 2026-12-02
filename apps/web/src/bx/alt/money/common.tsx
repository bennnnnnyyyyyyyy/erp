import type { ReactNode } from 'react';
import { Icon } from '../../icons';
import { type Go, money, useFmt } from '../../Shell';
import { Crumbs } from '../../ui';
import { useW } from '../kit';
import type { Payment } from './facts';
import { WORDS } from './words';

// Small shared pieces of the money section's new versions.

export function useM() {
  const { t, ar } = useW(WORDS);
  const f = useFmt();
  return { t, ar, f };
}
export type M = ReturnType<typeof useM>;
export type WordKey = keyof typeof WORDS;

export const methodWord = (m: M, p: Payment) => m.t(p.method === 'bank' ? 'mBank' : p.method === 'cash' ? 'mCash' : 'mCheque');
export const dirWord = (m: M, p: Payment) => m.t(p.dir === 'in' ? 'moneyIn' : 'moneyOut');
/** An amount with its sign as a symbol and a word for screen readers, so colour is never the only sign. */
export const Signed = ({ m, minor, whole = false }: { m: M; minor: number; whole?: boolean }) => {
  const v = whole ? `EGP ${Math.round(Math.abs(minor) / 100).toLocaleString('en-US')}` : money(Math.abs(minor));
  return <span className={`bx-num ${minor > 0 ? 'xy-in' : minor < 0 ? 'xy-out' : ''}`}><span aria-hidden="true">{minor > 0 ? '+ ' : minor < 0 ? '− ' : ''}</span><span className="bx-sr">{minor > 0 ? m.t('moneyIn') : minor < 0 ? m.t('moneyOut') : ''} </span>{v}</span>;
};

/** A link that opens another page of the app. */
export const To = ({ go, to, children }: { go: Go; to: string; children: ReactNode }) => (
  <a href={to} onClick={(e) => { e.preventDefault(); e.stopPropagation(); go(to); }}>{children}</a>
);

/** The page head: where you are, what this is, and the main actions. */
export function Head({ m, go, screen, crumbs, kicker, title, sub, actions }: { m: M; go: Go; screen: string; crumbs: { label: string; to?: string }[]; kicker: string; title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="xy-head">
      <div data-part={`${screen}.title`}>
        <Crumbs go={go} items={[{ label: m.t('money'), to: '/bx/money/payments' }, ...crumbs]} />
        <p className="bx-kicker">{kicker}</p>
        <h1 className="bx-h1">{title}</h1>
        {sub ? <p className="bx-muted xy-sub">{sub}</p> : null}
      </div>
      {actions ? <div className="xy-acts" data-part={`${screen}.actions`}>{actions}</div> : null}
    </header>
  );
}
export const Back = ({ m, go, to, label }: { m: M; go: Go; to: string; label: string }) => (
  <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(to)}><Icon name={m.ar ? 'chevEnd' : 'chevStart'} size={16} />{label}</button>
);
/** The plain note under a page: these figures are sample figures. */
export const SampleNote = ({ m, text }: { m: M; text?: string }) => <p className="bx-muted bx-small xy-foot">{text ?? m.t('sampleNote')}</p>;
/** A record that is not found: says so and offers the way back. */
export const NotFound = ({ m, go, to }: { m: M; go: Go; to: string }) => (
  <div className="bx-page"><p className="bx-muted">{m.t('notFound')}</p><button type="button" className="bx-btn" onClick={() => go(to)}>{m.t('backToList')}</button></div>
);
