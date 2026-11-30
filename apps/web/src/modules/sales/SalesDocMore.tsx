import { useState, type ReactNode } from 'react';
import type { SalesOrder } from '../../lib/demoTrade';
import { formatDateTime } from '../../lib/format';
import { tr } from '../../lib/i18n';
import { Link } from '../../lib/router';
import { Pill } from '../trade/common';
import { type Party, STATUS, STEPS, fpart, money } from './SalesNew';

// The document page (shown on a sales order), versions D, E and F (Ben, 30 Nov 2026: "3 more options on everything"). The same order,
// actions, lines, shipments and history as A–C (SalesOrderNew in SalesNew.tsx passes them in); only the layout differs.
//   D  Timeline: the order as what happened, step by step; the next step and its buttons sit at the current point.
//   E  Tabs: a fixed header (number, customer, total, status, the main action), then Overview / Lines / Delivery and history.
//   F  Stacked: one section under another, the buttons always in a bar at the bottom of the screen.

type Org = Parameters<typeof formatDateTime>[1];
type Props = {
  version: 'D' | 'E' | 'F';
  o: SalesOrder;
  c: Party | undefined;
  warehouse: string;
  org: Org;
  actions: ReactNode;
  nextStep: string;
  lines: ReactNode;
  message: ReactNode;
  tail: ReactNode;
  totalLabel: string;
  at: number;
};

// Built when rendered, never when the file loads: this file and SalesNew.tsx import each other.
const Back = () => <Link to="/sales" className="back-link" {...fpart('doc', 'back')}>← {tr('Sales orders')}</Link>;

export function SalesDocMore(p: Props) {
  if (p.version === 'D') return <Timeline {...p} />;
  if (p.version === 'E') return <Tabs {...p} />;
  return <Stacked {...p} />;
}

function Timeline({ o, c, warehouse, org, actions, nextStep, lines, message, tail, totalLabel, at }: Props) {
  const cancelled = o.status === 'cancelled';
  return (
    <section className="page pk">
      <Back />
      <div className="pk-head" {...fpart('doc', 'title')}><div><p className="pk-kind">{tr('Sales order')}</p><h1><code>{o.number}</code> · {c?.name}</h1></div><Pill status={o.status} label={tr(STATUS[o.status])} /></div>
      <ol className="sd-time" {...fpart('doc', 'progress')}>
        {STEPS.map((s, i) => {
          const done = !cancelled && (i < at || o.status === 'delivered');
          const now = !cancelled && i === at && o.status !== 'delivered';
          return (
            <li key={s.label} className={done ? 'done' : now ? 'now' : ''}>
              <span className="sd-dot" aria-hidden="true">{done ? '✓' : ''}</span>
              <div className="sd-body">
                <strong>{tr(s.label)}</strong>
                {i === 0 ? <span className="pk-muted">{formatDateTime(o.createdAt, org)} · {warehouse}</span> : null}
                {now ? (
                  <div className="sd-now" {...fpart('doc', 'next')}>
                    <p>{nextStep}</p>
                    <div className="sd-acts" {...fpart('doc', 'actions')}>{actions}</div>
                    {message}
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
        {cancelled ? <li className="now"><span className="sd-dot" aria-hidden="true">✕</span><div className="sd-body"><strong>{tr(STATUS.cancelled)}</strong><p>{nextStep}</p></div></li> : null}
      </ol>
      {o.status === 'delivered' ? <div className="sd-acts">{actions}</div> : null}
      <details className="pk-fold sd-lines">
        <summary>{tr('Lines')} · {totalLabel}: <strong>{money(o.totalMinor, o.currency)}</strong></summary>
        {lines}
      </details>
      {tail}
    </section>
  );
}

function Tabs({ o, c, warehouse, org, actions, nextStep, lines, message, tail, totalLabel }: Props) {
  const [tab, setTab] = useState<'overview' | 'lines' | 'delivery'>('overview');
  return (
    <section className="page pk pk-wide">
      <Back />
      <header className="sd-head" {...fpart('doc', 'title')}>
        <div className="sd-head-main"><code>{o.number}</code><b>{c?.name}</b><Pill status={o.status} label={tr(STATUS[o.status])} /></div>
        <div className="sd-head-total"><span>{totalLabel}</span><strong>{money(o.totalMinor, o.currency)}</strong></div>
        <div className="sd-acts" {...fpart('doc', 'actions')}>{actions}</div>
      </header>
      {message}
      <div className="pk-tabs" role="tablist" aria-label={tr('Sales order')} {...fpart('doc', 'tabs')}>
        {([['overview', 'Overview'], ['lines', 'Lines'], ['delivery', 'Delivery and history']] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'pk-tab active' : 'pk-tab'} onClick={() => setTab(k)}>{tr(l)}</button>
        ))}
      </div>
      {tab === 'overview' ? (
        <div className="sd-over">
          <dl className="pk-grid" {...fpart('doc', 'general')}>
            <div><dt>{tr('Customer')}</dt><dd>{c?.name}</dd></div>
            <div><dt>{tr('Ships from')}</dt><dd>{warehouse}</dd></div>
            <div><dt>{tr('Ordered')}</dt><dd>{formatDateTime(o.createdAt, org)}</dd></div>
            <div><dt>{tr('Lines')}</dt><dd>{o.lines.length}</dd></div>
            {c?.phone ? <div><dt>{tr('Phone')}</dt><dd dir="ltr">{c.phone}</dd></div> : null}
            {c?.city ? <div><dt>{tr('City')}</dt><dd>{c.city}</dd></div> : null}
          </dl>
          <div className="pk-next" {...fpart('doc', 'next')}><div><p className="pk-label">{tr('Next step')}</p><p className="pk-next-text">{nextStep}</p></div></div>
        </div>
      ) : tab === 'lines' ? lines : tail}
    </section>
  );
}

function Stacked({ o, c, warehouse, org, actions, nextStep, lines, message, tail, totalLabel }: Props) {
  return (
    <section className="page pk sd-stack">
      <Back />
      <div className="sd-card sd-card-top" {...fpart('doc', 'title')}>
        <p className="pk-kind">{tr('Sales order')} · <code>{o.number}</code></p>
        <h1>{c?.name}</h1>
        <p className="sd-big">{money(o.totalMinor, o.currency)} <span className="pk-muted">{totalLabel}</span></p>
        <Pill status={o.status} label={tr(STATUS[o.status])} />
      </div>
      <div className="sd-card" {...fpart('doc', 'next')}><p className="pk-label">{tr('Next step')}</p><p>{nextStep}</p>{message}</div>
      <div className="sd-card" {...fpart('doc', 'general')}>
        <dl className="pk-dl">
          <div><dt>{tr('Ships from')}</dt><dd>{warehouse}</dd></div>
          <div><dt>{tr('Ordered')}</dt><dd>{formatDateTime(o.createdAt, org)}</dd></div>
          {c?.phone ? <div><dt>{tr('Phone')}</dt><dd dir="ltr">{c.phone}</dd></div> : null}
        </dl>
      </div>
      <div className="sd-card">{lines}</div>
      <div className="sd-card">{tail}</div>
      <div className="sd-bottom" {...fpart('doc', 'actions')}>{actions}</div>
    </section>
  );
}
