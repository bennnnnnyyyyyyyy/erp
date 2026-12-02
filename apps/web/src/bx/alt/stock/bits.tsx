import type { ReactNode } from 'react';
import type { Data, Item } from '../../data';
import { Icon } from '../../icons';
import type { Go } from '../../Shell';
import { Crumbs } from '../../ui';
import { useW } from '../kit';
import { stateOf } from './facts';
import { W } from './words';

// Small pieces shared by the stock section's new versions.

/** Crumbs, the title and the page's own buttons. The caller gives the Lab part names (title, actions). */
export function Head({ go, crumbs, title, sub, kicker, actions, titlePart, actionsPart }: {
  go: Go; crumbs: { label: string; to?: string }[]; title: ReactNode; sub?: ReactNode; kicker?: ReactNode; actions?: ReactNode; titlePart: string; actionsPart: string;
}) {
  return (
    <header className="xk-head">
      <Crumbs items={crumbs} go={go} />
      <div className="xk-head-row">
        <div data-part={titlePart} className="xk-head-title">
          {kicker ? <p className="bx-kicker">{kicker}</p> : null}
          <h1 className="bx-h1">{title}</h1>
          {sub ? <p className="xk-sub">{sub}</p> : null}
        </div>
        {actions ? <div className="xk-acts" data-part={actionsPart}>{actions}</div> : null}
      </div>
    </header>
  );
}

/** A link inside the app (no page load). */
export function To({ go, to, children }: { go: Go; to: string; children: ReactNode }) {
  return <a className="xk-link" href={to} onClick={(e) => { e.preventDefault(); e.stopPropagation(); go(to); }}>{children}</a>;
}

/** Out of stock, low, or enough: a word and a symbol, never colour alone. */
export function StateBadge({ d, i }: { d: Data; i: Item }) {
  const { t } = useW(W);
  const s = stateOf(d, i);
  return <span className={`bx-badge bx-badge-${s === 'ok' ? 'ok' : s === 'low' ? 'warn' : 'bad'}`}>{s === 'ok' ? '✓ ' : s === 'low' ? '! ' : '✕ '}{t(s === 'ok' ? 'stOk' : s === 'low' ? 'stLow' : 'stOut')}</span>;
}

/** A hold area's mark: its stock is never offered for selling. */
export function HoldMark() {
  const { t } = useW(W);
  return <span className="bx-badge bx-badge-off xk-hold" title={t('holdLong')}>⛔ {t('hold')}</span>;
}

/** The previous and next item, so a person can walk the list without going back (arrows flip in Arabic). */
export function ItemWalk({ d, i, go, base }: { d: Data; i: Item; go: Go; base: string }) {
  const { t, ar } = useW(W);
  const k = d.items.findIndex((x) => x.id === i.id);
  const prev = d.items[k - 1], next = d.items[k + 1];
  return (
    <span className="xk-walk">
      <button type="button" className="bx-btn bx-btn-ghost" disabled={!prev} onClick={() => prev && go(`${base}/${prev.id}`)} aria-label={t('prevItem')} title={t('prevItem')}><Icon name={ar ? 'chevEnd' : 'chevStart'} size={16} /></button>
      <span className="bx-small bx-muted">{t('nOfM', { n: k + 1, m: d.items.length })}</span>
      <button type="button" className="bx-btn bx-btn-ghost" disabled={!next} onClick={() => next && go(`${base}/${next.id}`)} aria-label={t('nextItem')} title={t('nextItem')}><Icon name={ar ? 'chevStart' : 'chevEnd'} size={16} /></button>
    </span>
  );
}

/** The item was not found (a wrong address): say so, and offer the way back. */
export function NoItem({ go }: { go: Go }) {
  const { t } = useW(W);
  return (
    <div className="bx-page">
      <p className="bx-note bx-note-info">{t('noItem')}</p>
      <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/stock/items')}>{t('backToItems')}</button>
    </div>
  );
}

export const signed = (n: number) => (n > 0 ? `+${n}` : String(n));
