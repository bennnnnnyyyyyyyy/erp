import { useState, type ReactNode } from 'react';
import type { SalesOrder, SOStatus } from '../../lib/demoTrade';
import { formatDate, formatDateTime } from '../../lib/format';
import { tr, trf } from '../../lib/i18n';
import { Link, navigate } from '../../lib/router';
import { Pill } from '../trade/common';
import { ORDER, type Party, STATUS, fpart, money } from './SalesNew';

// The record page (shown on a customer), versions D, E and F (Ben, 30 Nov 2026: "3 more options on everything"). The same customer and
// orders as A–C (CustomerNew in SalesNew.tsx passes them in); only the layout differs.
//   D  Contact card: who they are and big Call / WhatsApp / Email buttons, then their orders as a feed.
//   E  Customer at a glance: figures, orders per month as bars, orders by status, then the details.
//   F  List beside the record: every customer on the start side, the open one beside it, to move through them quickly.

type Org = Parameters<typeof formatDateTime>[1];
type Props = {
  version: 'D' | 'E' | 'F';
  c: Party;
  list: Party[];
  mine: SalesOrder[];
  openCount: number;
  totalOrdered: number;
  currency: string;
  last: SalesOrder | undefined;
  terms: string;
  title: string;
  details: ReactNode;
  orderRows: (rows: SalesOrder[]) => ReactNode;
  newOrder: ReactNode;
  org: Org;
};

const Back = () => <Link to="/sales/customers" className="back-link" {...fpart('record', 'back')}>← {tr('Customers')}</Link>;
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const digits = (phone: string) => phone.replace(/[^\d+]/g, '');

export function SalesRecordMore(p: Props) {
  if (p.version === 'D') return <ContactCard {...p} />;
  if (p.version === 'E') return <Glance {...p} />;
  return <ListBeside {...p} />;
}

function ContactCard({ c, mine, title, details, newOrder, org, totalOrdered, currency }: Props) {
  return (
    <section className="page pk sr-card-page">
      <Back />
      <div className="sr-card" {...fpart('record', 'title')}>
        <span className="sr-avatar" aria-hidden="true">{initials(c.name)}</span>
        <div className="sr-card-text">
          <h1>{title}</h1>
          <p className="pk-muted">{[c.contact, c.city].filter(Boolean).join(' · ')}</p>
          <p className="pk-muted">{trf('{total} ordered in {n} orders', { total: money(totalOrdered, currency), n: mine.length })}</p>
        </div>
        <div className="sr-contact" {...fpart('record', 'contact')}>
          {c.phone ? <a className="sr-cbtn" href={`tel:${digits(c.phone)}`}>{tr('Call')}</a> : null}
          {c.phone ? <a className="sr-cbtn" href={`https://wa.me/${digits(c.phone).replace('+', '')}`} target="_blank" rel="noopener noreferrer">WhatsApp</a> : null}
          {c.email ? <a className="sr-cbtn" href={`mailto:${c.email}`}>{tr('Email')}</a> : null}
          {newOrder}
        </div>
      </div>
      <h2 className="pk-h2">{tr('Orders')}</h2>
      <ul className="sr-feed" {...fpart('record', 'orders')}>
        {mine.map((o) => (
          <li key={o.id}>
            <Pill status={o.status} label={tr(STATUS[o.status])} />
            <Link to={`/sales/orders/${o.id}`}><code>{o.number}</code> · {money(o.totalMinor, o.currency)}</Link>
            <span className="pk-muted">{formatDateTime(o.createdAt, org)}</span>
          </li>
        ))}
        {mine.length === 0 ? <li className="pk-empty">{tr('No orders from this customer yet.')}</li> : null}
      </ul>
      <details className="pk-fold" {...fpart('record', 'details')}><summary>{tr('Details')}</summary>{details}</details>
    </section>
  );
}

function Glance({ mine, openCount, totalOrdered, currency, last, terms, title, details, newOrder, org }: Props) {
  const months: { key: string; label: string; sum: number }[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    months.push({ key, label: new Intl.DateTimeFormat(document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-GB', { month: 'short' }).format(d), sum: 0 });
  }
  for (const o of mine) {
    if (o.status === 'cancelled') continue;
    const m = months.find((x) => o.createdAt.startsWith(x.key));
    if (m) m.sum += o.totalMinor;
  }
  const max = Math.max(1, ...months.map((m) => m.sum));
  const byStatus = ORDER.map((s: SOStatus) => ({ s, n: mine.filter((o) => o.status === s).length })).filter((x) => x.n > 0);
  return (
    <section className="page pk pk-wide">
      <Back />
      <div className="pk-head" {...fpart('record', 'title')}><div><p className="pk-kind">{tr('Customer')}</p><h1>{title}</h1></div>{newOrder}</div>
      <div className="pk-strip" {...fpart('record', 'stats')}>
        <div><span>{tr('Total ordered')}</span><strong>{money(totalOrdered, currency)}</strong></div>
        <div><span>{tr('Open orders')}</span><strong>{openCount}</strong></div>
        <div><span>{tr('Payment terms')}</span><strong>{terms}</strong></div>
        <div><span>{tr('Last order')}</span><strong>{last ? formatDateTime(last.createdAt, org) : '—'}</strong></div>
      </div>
      <div className="sr-glance">
        <section {...fpart('record', 'chart')}>
          <h2 className="pk-h2">{tr('Ordered per month')}</h2>
          <div className="sr-bars">
            {months.map((m) => (
              <div key={m.key} className="sr-bar" title={money(m.sum, currency)}>
                <span className="sr-bar-v">{m.sum ? money(m.sum, currency) : ''}</span>
                <i style={{ blockSize: `${Math.max(2, (m.sum / max) * 100)}%` }} />
                <span className="sr-bar-l">{m.label}</span>
              </div>
            ))}
          </div>
        </section>
        <section {...fpart('record', 'status')}>
          <h2 className="pk-h2">{tr('Orders by status')}</h2>
          <ul className="sr-status">{byStatus.map((x) => <li key={x.s}><Pill status={x.s} label={tr(STATUS[x.s])} /><strong>{x.n}</strong></li>)}</ul>
          {byStatus.length === 0 ? <p className="pk-empty">{tr('No orders from this customer yet.')}</p> : null}
        </section>
      </div>
      <h2 className="pk-h2">{tr('Details')}</h2>
      <div {...fpart('record', 'details')}>{details}</div>
    </section>
  );
}

function ListBeside({ c, list, mine, title, orderRows, newOrder, openCount, totalOrdered, currency, last, terms, org }: Props) {
  // Ben (1 Dec 2026): "F is good but clean it up". The name once (no Name field under it), one line of contact facts, three figures,
  // the everyday details; the rest folded; the orders with a clear heading; neutral avatars (red only for bad things).
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const shown = list.filter((x) => !q.trim() || `${x.name} ${x.code ?? ''} ${x.city ?? ''}`.toLocaleLowerCase().includes(q.trim().toLocaleLowerCase()));
  const sub = [c.city, c.contact, c.phone].filter(Boolean).join(' · ');
  const fact = (label: string, v: string | null | undefined, ltr = false) => (v ? <div><dt>{label}</dt><dd>{ltr ? <bdi dir="ltr">{v}</bdi> : v}</dd></div> : null);
  const rest = [c.address, c.taxNumber, c.commercialRegistry, c.notes].some(Boolean);
  return (
    <section className="page pk pk-wide sr-f">
      <div className="sr-split">
        <nav className="sr-list" aria-label={tr('Customers')} {...fpart('record', 'list')}>
          <input type="search" className="pk-search" placeholder={tr('Find a customer')} aria-label={tr('Find a customer')} value={q} onChange={(e) => setQ(e.target.value)} />
          <p className="sr-list-n">{trf('{n} customers', { n: shown.length })}</p>
          <ul>
            {shown.map((x) => (
              <li key={x.id}>
                <button type="button" className={x.id === c.id ? 'sr-li active' : 'sr-li'} aria-current={x.id === c.id ? 'page' : undefined} onClick={() => navigate(`/sales/customers/${x.id}`)}>
                  <span className="sr-avatar sr-avatar-s" aria-hidden="true">{initials(x.name)}</span>
                  <span><b>{x.name}</b><small>{x.city}</small></span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="sr-main">
          <div className="pk-head" {...fpart('record', 'title')}>
            <div><p className="pk-kind">{tr('Customer')}</p><h1>{title}</h1>{sub ? <p className="pk-muted"><bdi>{sub}</bdi></p> : null}</div>
            {newOrder}
          </div>
          <dl className="pk-strip sr-figs" {...fpart('record', 'stats')}>
            <div><dt>{tr('Open orders')}</dt><dd>{openCount}</dd></div>
            <div><dt>{tr('Total ordered')}</dt><dd className="pk-num">{money(totalOrdered, currency)}</dd></div>
            <div><dt>{tr('Last order')}</dt><dd>{last ? formatDate(last.createdAt, org) : '—'}</dd></div>
          </dl>
          <div {...fpart('record', 'details')}>
            <dl className="pk-grid sr-facts">
              {fact(tr('Payment terms'), terms)}
              {fact(tr('Email'), c.email, true)}
              {fact(tr('Phone'), c.phone, true)}
              {fact(tr('Contact'), c.contact)}
            </dl>
            {rest ? (
              <details className="pk-fold">
                <summary>{tr('More details')}</summary>
                <dl className="pk-grid sr-facts">
                  {fact(tr('Address'), c.address)}
                  {fact(tr('Tax registration no.'), c.taxNumber, true)}
                  {fact(tr('Commercial registry'), c.commercialRegistry)}
                  {fact(tr('Notes'), c.notes)}
                </dl>
              </details>
            ) : null}
          </div>
          <h2 className="pk-h2">{trf('Orders ({n})', { n: mine.length })}</h2>
          <div {...fpart('record', 'orders')}>
            {mine.length ? orderRows(all ? mine : mine.slice(0, 8)) : <p className="pk-empty">{tr('No orders yet.')}</p>}
            {mine.length > 8 && !all ? <p className="pk-count"><button type="button" className="pk-more" onClick={() => setAll(true)}>{tr('Show all')}</button></p> : null}
          </div>
        </div>
      </div>
    </section>
  );
}
