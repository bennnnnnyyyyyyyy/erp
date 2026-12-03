import { SAMPLE } from './data';
import { useEffect } from 'react';
import { orderMoney, SOON_OLD } from './live/actions';
import type { ReactNode } from 'react';
import { type Data, type Order, PEOPLE, type Status, vatOf } from './data';
import { Icon } from './icons';
import { liveSoonPage } from './live/pages';
import { type Key, useT } from './words';

// Small shared pieces of the new ERP screens (bx).

export const STATUS_KEY: Record<Status, Key> = { open: 'st_open', stock_requested: 'st_stock_requested', approved: 'st_approved', delivered: 'st_delivered', cancelled: 'st_cancelled' };
const TONE: Record<Status, string> = { open: 'info', stock_requested: 'warn', approved: 'ok', delivered: 'done', cancelled: 'off' };

export function StatusBadge({ s, strong = false }: { s: Status; strong?: boolean }) {
  const { t } = useT();
  return <span className={`bx-badge bx-badge-${TONE[s]}${strong ? ' bx-badge-strong' : ''}`}>{t(STATUS_KEY[s])}</span>;
}

/** The order's total with VAT (the sample API's total is before VAT). */
/** An order's total with VAT: the company's own VAT rules on real data (prices with VAT, not registered: nothing added; bx/live/actions
 *  orderMoney), 14% on top in the sample build. */
export const withVat = (o: Order) => orderMoney(o).gross;

/** What happened to an order, newest last, from its own state (the sample build keeps no event log for orders). */
export function orderHistory(o: Order, ar: boolean, t: ReturnType<typeof useT>['t']) {
  const who = PEOPLE[o.createdBy];
  const out: { at: string; text: string }[] = [{ at: o.createdAt, text: t('created', { who: who ? (ar ? who.nameAr : who.name) : o.createdBy }) }];
  if (o.status === 'cancelled') out.push({ at: o.createdAt, text: t('cancelledH') });
  if (o.requestNumber && o.status !== 'cancelled') out.push({ at: o.createdAt, text: t('requested', { n: o.requestNumber }) });
  if (o.status === 'approved' || o.status === 'delivered') out.push({ at: o.createdAt, text: t('approvedH') });
  if (o.status === 'delivered') out.push({ at: o.createdAt, text: t('deliveredH') });
  return out;
}

/** The steps of a sales order and where this one stands. */
export const STEPS: { k: Key; done: (s: Status) => boolean; now: (s: Status) => boolean }[] = [
  { k: 'stepOrder', done: (s) => s !== 'open' && s !== 'cancelled', now: (s) => s === 'open' },
  { k: 'stepApproval', done: (s) => s === 'approved' || s === 'delivered', now: (s) => s === 'stock_requested' },
  { k: 'stepShip', done: (s) => s === 'delivered', now: (s) => s === 'approved' },
  { k: 'stepInvoice', done: () => false, now: (s) => s === 'delivered' },
];

export function StepBar({ s }: { s: Status }) {
  const { t } = useT();
  return (
    <ol className={`bx-steps${s === 'cancelled' ? ' bx-steps-off' : ''}`}>
      {STEPS.map((x, i) => (
        <li key={x.k} className={x.done(s) ? 'done' : x.now(s) ? 'now' : undefined} aria-current={x.now(s) ? 'step' : undefined}>
          <span className="bx-step-dot">{x.done(s) ? <Icon name="check" size={14} /> : i + 1}</span><span>{t(x.k)}</span>
        </li>
      ))}
    </ol>
  );
}

/** A page that is not built yet in the new design: says so plainly, and offers the way back. Never a dead click, never an old page. */
export function ComingNext({ page, go }: { page: Key; go: (to: string) => void }) {
  const { t } = useT();
  // On real data, Recent, Pinned and Quotes have a page of their own (bx/live/pages.tsx); the sample build keeps this one.
  const live = liveSoonPage(page, go);
  // On real data a "coming next" address that has a real page goes there (bx/live/actions SOON_OLD), so nothing is a dead end.
  const real = SAMPLE ? null : SOON_OLD[page as string] ?? null;
  useEffect(() => { if (real) go(real); }, [real, go]);
  if (live) return live;
  return (
    <div className="bx-page">
      <div className="bx-soon">
        <span className="bx-soon-ic"><Icon name="file" size={28} /></span>
        <h1 className="bx-h1">{t('soonTitle', { page: t(page) })}</h1>
        <p className="bx-lead">{t('soonBody')}</p>
        <p className="bx-soon-acts">
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx')}><Icon name="home" size={16} />{t('goHome')}</button>
          <button type="button" className="bx-btn" onClick={() => go('/bx/sales/orders')}>{t('goOrders')}</button>
        </p>
      </div>
    </div>
  );
}

/** Real data: says "Loading…" while the older pages of the long lists are still being read (data.ts, bx/live/paging.ts); nothing
 *  otherwise, and never in the sample build. */
export function MoreNote({ d }: { d: Data | null | undefined }) {
  const { t } = useT();
  return d?.loadingMore ? <span className="bx-small bx-muted" role="status">{t('loading')}</span> : null;
}

export function Crumbs({ items, go }: { items: { label: string; to?: string }[]; go: (to: string) => void }) {
  const { ar } = useT();
  return (
    <nav className="bx-crumbs" aria-label="breadcrumb">
      {items.map((x, i) => (
        <span key={x.label}>
          {i ? <Icon name={ar ? 'chevStart' : 'chevEnd'} size={12} /> : null}
          {x.to ? <a href={x.to} onClick={(e) => { e.preventDefault(); go(x.to!); }}>{x.label}</a> : <span aria-current="page">{x.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="bx-field"><dt>{label}</dt><dd>{children}</dd></div>
);

export const customerName = (d: Data, id: string) => d.customers.find((c) => c.id === id)?.name ?? id;
