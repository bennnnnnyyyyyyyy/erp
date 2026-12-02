import { type ReactNode, useState } from 'react';
import type { Data, Item } from '../../data';
import { Icon } from '../../icons';
import type { Go } from '../../Shell';
import { Crumbs } from '../../ui';
import { useW } from '../kit';
import { type State, STATE_MARK, STATE_TONE, stateOf } from './facts';
import { type PlKey, plural, unitWord, W } from './words';

const STATE_KEY = { out: 'stOut', low: 'stLow', soon: 'stSoon', watch: 'stWatch', ok: 'stOk' } as const satisfies Record<State, string>;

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

/** The one stock verdict (stateOf, from stockVerdict): out of stock, low, runs out soon, watch or enough. A word and a symbol, never
 *  colour alone. */
export function StateBadge({ d, i, wh }: { d: Data; i: Item; wh?: string }) {
  const { t } = useW(W);
  const s = stateOf(d, i, wh);
  return <span className={`bx-badge bx-badge-${STATE_TONE[s]}`}>{STATE_MARK[s]} {t(STATE_KEY[s])}</span>;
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

/** Counted words and units in the page's language: p('items', 3) = "3 items" / "3 أصناف"; u('roll') = "roll" / "لفة". */
export function useWords() {
  const { ar } = useW(W);
  return { p: (k: PlKey, n: number) => plural(ar, k, n), u: (uom: string) => unitWord(uom, ar) };
}

/** A list's sort: which column, and up or down. A click on the same column turns it round. */
export type Sort<K extends string> = { k: K; up: boolean };
export function useSort<K extends string>(k: K, up = true) {
  const [s, set] = useState<Sort<K>>({ k, up });
  const by = (k2: K, firstUp = true) => set(s.k === k2 ? { k: k2, up: !s.up } : { k: k2, up: firstUp });
  return [s, by] as const;
}
/** Compare two cell values: numbers as numbers, words as words (Arabic aware), empty last. */
export function cmp(a: number | string | null | undefined, b: number | string | null | undefined, up: boolean) {
  if (a === null || a === undefined || a === '') return b === null || b === undefined || b === '' ? 0 : 1;
  if (b === null || b === undefined || b === '') return -1;
  const c = typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), undefined, { numeric: true });
  return up ? c : -c;
}
/** A column header that sorts its list (aria-sort says how). */
export function SortTh<K extends string>({ s, k, by, num, firstUp = true, title, className, children }: {
  s: Sort<K>; k: K; by: (k: K, firstUp?: boolean) => void; num?: boolean; firstUp?: boolean; title?: string; className?: string; children: ReactNode;
}) {
  const on = s.k === k;
  const cls = [num ? 'bx-num' : '', className ?? ''].filter(Boolean).join(' ') || undefined;
  return (
    <th scope="col" className={cls} aria-sort={on ? (s.up ? 'ascending' : 'descending') : 'none'} title={title}>
      <button type="button" className="xk-sort" onClick={() => by(k, firstUp)}>{children}<span className="xk-arrow" aria-hidden="true">{on ? (s.up ? '▲' : '▼') : '↕'}</span></button>
    </th>
  );
}
