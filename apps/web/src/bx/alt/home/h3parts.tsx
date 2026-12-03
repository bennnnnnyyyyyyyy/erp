import { type ReactNode, useRef } from 'react';
import { CUSTOMER_FACTS, type Data, PEOPLE } from '../../data';
import { Icon, type IconName } from '../../icons';
import { type Go, useFmt } from '../../Shell';
import { type Key, useT } from '../../words';
import { useW } from '../kit';
import { type Cue, cuesOf, ME, type Need, type NeedKind } from './common';
import { HW3 } from './wordsH3';

// Shared parts of the home versions L, M, N (3 Dec 2026). Ben: "For home A is really good, just needs some polishing so this is my
// final decision, now we have to make sub options for our tiles." Each version is Home A as a whole (the same greeting, actions bar
// and layout) with other designs for its four tiles: kpis, needs, cues, insights. The part names are A's, so the Lab's Parts tab can
// put any of these tiles into A.

const ACTIONS: { k: Key; icon: IconName; to: string; primary?: boolean }[] = [
  { k: 'newSalesOrder', icon: 'plus', primary: true, to: '/bx/sales/orders/new' }, { k: 'newPurchaseOrder', icon: 'plus', to: '/bx/soon/newPurchaseOrder' },
  { k: 'receiveGoods', icon: 'truck', to: '/bx/buy/orders' }, { k: 'askStock', icon: 'box', to: '/bx/stock/requests' }, { k: 'recordPayment', icon: 'wallet', to: '/bx/soon/recordPayment' },
];

/** Home A's frame: greeting, actions bar, message, the figures, then needs you beside the counts, then insights. */
export function H3Frame({ v, go, needsN, msg, kpis, needs, cues, insights }: { v: 'l' | 'm' | 'n'; go: Go; needsN: number; msg: { ok: boolean; text: string } | null; kpis: ReactNode; needs: ReactNode; cues: ReactNode; insights: ReactNode }) {
  const { t, ar } = useT();
  const f = useFmt();
  const ins = useRef<HTMLDivElement>(null);
  const me = PEOPLE[ME];
  const first = (ar ? me?.nameAr : me?.name)?.split(' ')[0] ?? '';
  const lead = needsN === 0 ? t('needsNone') : needsN === 1 ? t('needsOne') : t('needsCount', { n: needsN });
  return (
    <div className={`bx-page bx-rc xh3 xh3-${v}`}>
      <header className="bx-rc-head" data-part="bxhome.head">
        <div><h1 className="bx-h1">{t('hello', { name: first })}</h1><p className="bx-lead">{lead}</p></div>
        <span className="bx-muted bx-small"><bdi>{f.date(new Date().toISOString())}</bdi></span>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('more')} data-part="bxhome.actions">
        {ACTIONS.map((a) => <button key={a.k} type="button" className={a.primary ? 'bx-btn bx-btn-primary' : 'bx-btn bx-btn-ghost'} onClick={() => go(a.to)}><Icon name={a.icon} size={16} />{t(a.k)}</button>)}
        <span className="bx-cmd-gap" />
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => ins.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><Icon name="chevDown" size={16} />{t('insights')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/reports')}><Icon name="chart" size={16} />{t('allReports')}</button>
      </div>
      {msg ? <p className={msg.ok ? 'bx-note bx-note-ok' : 'bx-note bx-note-bad'} role="status">{msg.text}</p> : null}
      {kpis}
      <div className="bx-rc-grid">{needs}{cues}</div>
      <div ref={ins} className="xh3-insbox">{insights}</div>
    </div>
  );
}

/** A link that opens a page in the app (keeps the address for a new tab). */
export function To({ to, go, className, children, label }: { to: string; go: Go; className?: string; children: ReactNode; label?: string }) {
  return <a href={to} className={className} aria-label={label} onClick={(e) => { e.preventDefault(); go(to); }}>{children}</a>;
}

/** The action for one need: approve and reject in place for a stock request (not your own), else open it. Same size everywhere. */
export function H3Act({ n, go, decide }: { n: Need; go: Go; decide: (id: string, no: string, a: 'approve' | 'reject') => Promise<void> }) {
  const { t, ar } = useW(HW3);
  const tt = useT().t;
  if (n.kind === 'request') {
    if (n.mine) return <span className="bx-small bx-muted">{tt('ownRequest')}</span>;
    return (
      <span className="xh3-acts">
        <button type="button" className="bx-btn bx-btn-yes xh3-btn" onClick={() => void decide(n.reqId!, n.reqNo!, 'approve')}><Icon name="check" size={14} />{tt('approve')}</button>
        <button type="button" className="bx-btn bx-btn-no xh3-btn" onClick={() => void decide(n.reqId!, n.reqNo!, 'reject')}><Icon name="x" size={14} />{tt('reject')}</button>
      </span>
    );
  }
  return <button type="button" className="bx-btn xh3-btn" onClick={() => go(n.to)}>{t('open')}<Icon name={ar ? 'chevStart' : 'chevEnd'} size={14} /></button>;
}

/** When a need falls due, in words (stock problems have no date). */
export function useH3When() {
  const { t } = useW(HW3);
  return (n: Need) => (n.kind === 'low' ? '' : n.days < 0 ? t('whenLate', { n: -n.days }) : n.days === 0 ? t('bToday') : t('whenIn', { n: n.days }));
}
/** A need's title without the days when a "when" column says them. */
export function useH3Title() {
  const { t } = useW(HW3);
  return (n: Need) => (n.kind === 'late' && n.who ? n.who : n.kind === 'bill' && n.who ? t('billFrom', { name: n.who }) : n.title);
}

/** The kind of each need, for grouping: VAT sits with the bills (both are money to pay). */
export type H3Kind = 'request' | 'late' | 'bill' | 'low';
export const KIND_OF: Record<NeedKind, H3Kind> = { request: 'request', late: 'late', bill: 'bill', vat: 'bill', low: 'low' };
export const KIND_ORDER: H3Kind[] = ['request', 'late', 'bill', 'low'];
export const KIND_NAME: Record<H3Kind, keyof typeof HW3> = { request: 'kRequest', late: 'kLate', bill: 'kBill', low: 'kLow' };
export const KIND_ICON: Record<H3Kind, IconName> = { request: 'check', late: 'alert', bill: 'file', low: 'box' };
/** Most urgent first: decisions, then late money (oldest first), then what falls due (soonest first), then stock. */
export const h3Urgency = (n: Need) => KIND_ORDER.indexOf(KIND_OF[n.kind]) * 1000 + n.days;

/** The counts of Home A (cuesOf in common.tsx) by key, plus the customers who pay late (the last step of a sale). */
export function countsOf(d: Data) {
  const all = new Map<Key, Cue>();
  for (const g of cuesOf(d)) for (const c of g.items) all.set(c.k, c);
  const get = (k: Key): Cue => all.get(k) ?? { k, n: 0, to: '/bx' };
  const late = Object.values(CUSTOMER_FACTS).filter((c) => c.overdueMinor > 0).length;
  return { get, late };
}
