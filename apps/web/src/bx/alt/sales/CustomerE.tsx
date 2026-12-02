import { type ReactNode, useState } from 'react';
import { Icon, type IconName } from '../../icons';
import { Initial } from '../../kit/viz';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs, StatusBadge } from '../../ui';
import { type AltProps, useW } from '../kit';
import { AgeWords, allInvoices, partPaid, cityName, CreditWords, facts, invTotal, Lnk, personName, withVat } from './shared';
import { Missing } from './Missing';
import { CUSTOMER_SINCE, paidOn } from './facts';
import { SW } from './words';

// A customer, version E: one timeline (after the timeline of Dynamics 365 Sales and Odoo's chatter: behaviour only). Everything that
// happened with this customer in one list, newest first, grouped by month: orders, invoices, payments and your notes. Cut it by kind
// with the chips; write a note and pin it to the top (notes stay on this page). The customer's card stays on the side.
type Kind = 'order' | 'invoice' | 'payment' | 'note';
type Ev = { k: string; kind: Kind; at: string; title: string; sub?: string; amount?: number; to?: string; pinned?: boolean; badge?: ReactNode };
const ICON: Record<Kind, IconName> = { order: 'cart', invoice: 'file', payment: 'wallet', note: 'pin' };
const KIND_KEY: Record<Kind, keyof typeof SW> = { order: 'kOrders', invoice: 'kInvoices', payment: 'kPayments', note: 'kNotes' };

export function CustomerE({ d, id, go }: AltProps) {
  const { t, ar } = useW(SW);
  const f = useFmt();
  const [kinds, setKinds] = useState<Kind[]>(['order', 'invoice', 'payment', 'note']);
  const [draft, setDraft] = useState('');
  const [notes, setNotes] = useState<{ id: number; at: string; text: string; pinned: boolean }[]>([]);
  const c = d.customers.find((x) => x.id === id);
  if (!c) return <Missing go={go} to="/bx/sales/customers" list="customers" />;
  const x = facts(c.id);
  const inv = allInvoices(d).filter((i) => i.customerId === c.id);
  const orders = d.orders.filter((o) => o.customerId === c.id);
  const evs: Ev[] = [
    ...orders.map((o): Ev => ({ k: o.id, kind: 'order', at: o.createdAt, title: t('evOrder', { n: o.number }), sub: o.lines.length === 1 ? t('lineOne') : t('linesN', { n: o.lines.length }), amount: withVat(o), to: `/bx/sales/orders/${o.id}`, badge: <StatusBadge s={o.status} /> })),
    ...inv.map((i): Ev => ({ k: i.id, kind: 'invoice', at: i.date, title: t('evInvoice', { n: i.number }), sub: t('dueDate', { date: f.date(i.due) }), amount: invTotal(i), to: `/bx/sales/invoices/${i.id}`, badge: i.status === 'overdue' ? <span className="bx-badge bx-badge-bad">{t('pOverdue')}</span> : partPaid(i) ? <span className="bx-badge bx-badge-warn">{t('partPaid')}</span> : i.status === 'unpaid' ? <span className="bx-badge bx-badge-info">{t('pUnpaid')}</span> : null })),
    ...inv.filter((i) => i.paidMinor > 0).map((i): Ev => ({ k: `p${i.id}`, kind: 'payment', at: paidOn(i), title: t('evPayment', { n: i.number }), amount: i.paidMinor, to: `/bx/sales/invoices/${i.id}` })),
    ...notes.map((n): Ev => ({ k: `n${n.id}`, kind: 'note', at: n.at, title: n.text, pinned: n.pinned })),
  ].filter((e) => e.at <= new Date().toISOString() && kinds.includes(e.kind)).sort((a, b) => b.at.localeCompare(a.at));
  const pinned = evs.filter((e) => e.pinned);
  const rest = evs.filter((e) => !e.pinned);
  const byMonth = [...new Set(rest.map((e) => e.at.slice(0, 7)))];
  const add = () => { if (!draft.trim()) return; setNotes([...notes, { id: Date.now(), at: new Date().toISOString(), text: draft.trim(), pinned: false }]); setDraft(''); if (!kinds.includes('note')) setKinds([...kinds, 'note']); };
  const pin = (k: string) => setNotes(notes.map((n) => (`n${n.id}` === k ? { ...n, pinned: !n.pinned } : n)));

  const row = (e: Ev) => (
    <li key={e.k} className={`xsl-tl2 xsl-tl2-${e.kind}`}>
      <span className="xsl-tl2-ic"><Icon name={ICON[e.kind]} size={16} /><span className="bx-sr">{t(KIND_KEY[e.kind])}</span></span>
      <div className="xsl-tl2-body">
        <p className="xsl-tl2-title">{e.to ? <Lnk to={e.to} go={go}>{e.title}</Lnk> : e.title}{e.badge}</p>
        <p className="bx-muted bx-small">{f.date(e.at)}{e.sub ? ` · ${e.sub}` : ''}</p>
      </div>
      {e.amount !== undefined ? <b className="bx-num">{money(e.amount)}</b> : null}
      {e.kind === 'note' ? <button type="button" className="bx-btn bx-btn-ghost" aria-pressed={!!e.pinned} onClick={() => pin(e.k)}><Icon name="pin" size={14} />{e.pinned ? t('unpin') : t('pin')}</button> : null}
    </li>
  );

  return (
    <div className="bx-page bx-wide xsl-page xsl-ci">
      <header data-part="bxcustomer.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('customers'), to: '/bx/sales/customers' }, { label: c.name }]} />
        <div className="xsl-title"><h1 className="bx-h1">{c.name}</h1>{x?.overdueMinor ? <span className="bx-badge bx-badge-bad">{t('tagLate', { n: x.daysLate })}</span> : <span className="bx-badge bx-badge-ok">{t('stOnTime')}</span>}</div>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxcustomer.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders/new')}><Icon name="plus" size={16} />{t('newOrder')}</button>
        <a className="bx-btn bx-btn-ghost" href={`tel:${c.phone.replace(/\s/g, '')}`}><Icon name="phone" size={16} />{t('call')}</a>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/remind')}><Icon name="send" size={16} />{t('remind')}</button>
      </div>
      <div className="xsl-tlgrid">
        <aside className="bx-panel xsl-pad xsl-profile" data-part="bxcustomer.side">
          <div className="xsl-profile-top"><Initial name={c.name} /><div><b>{c.name}</b><span className="xsl-sub">{t('customerSince', { y: CUSTOMER_SINCE[c.id] ?? '—' })}</span></div></div>
          <dl className="xsl-dl xsl-dl-stack" data-part="bxcustomer.general">
            <div><dt>{t('contact')}</dt><dd>{c.contact}</dd></div>
            <div><dt>{t('phone')}</dt><dd><bdi>{c.phone}</bdi></dd></div>
            <div><dt>{t('city')}</dt><dd>{cityName(c.city, ar)}</dd></div>
            <div><dt>{t('salesperson')}</dt><dd>{personName(x?.salesperson, ar)}</dd></div>
          </dl>
          <dl className="xsl-dl xsl-dl-stack xsl-mt" data-part="bxcustomer.totals">
            <div><dt>{t('balance')}</dt><dd><b className="bx-num">{whole(x?.balanceMinor ?? 0)}</b><AgeWords id={c.id} wide /></dd></div>
            <div><dt>{t('creditLimit')} <span className="bx-muted">{t('sampleWord')}</span></dt><dd><CreditWords id={c.id} /></dd></div>
          </dl>
          <p className="bx-small bx-muted">{t('creditSampleNote')}</p>
        </aside>
        <div className="xsl-tlmain">
          <section className="bx-panel xsl-pad xsl-composer" data-part="bxcustomer.next">
            <label htmlFor="xsl-ce-note" className="bx-h3">{t('addNote')}</label>
            <textarea id="xsl-ce-note" rows={2} maxLength={500} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t('notePlaceholderCust')} />
            <div className="xsl-note-acts"><span className="bx-small bx-muted">{t('notesStayHere')}</span><button type="button" className="bx-btn bx-btn-primary" disabled={!draft.trim()} onClick={add}>{t('saveNote')}</button></div>
          </section>
          <div className="xsl-kindrow" role="group" aria-label={t('show')}>
            {(['order', 'invoice', 'payment', 'note'] as const).map((k) => (
              <button key={k} type="button" className="bx-chip" aria-pressed={kinds.includes(k)} onClick={() => setKinds(kinds.includes(k) ? kinds.filter((y) => y !== k) : [...kinds, k])}>
                <Icon name={ICON[k]} size={14} />{t(KIND_KEY[k])}
              </button>
            ))}
          </div>
          <section data-part="bxcustomer.lines" aria-label={t('timeline')}>
            {pinned.length ? <><h2 className="bx-h3"><Icon name="pin" size={14} /> {t('pinnedWord')}</h2><ol className="xsl-tl2-list">{pinned.map(row)}</ol></> : null}
            {byMonth.map((m) => (
              <div key={m}>
                <h2 className="bx-h3 xsl-month">{new Date(`${m}-15T12:00:00Z`).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</h2>
                <ol className="xsl-tl2-list">{rest.filter((e) => e.at.startsWith(m)).map(row)}</ol>
              </div>
            ))}
            {!evs.length ? <p className="bx-empty">{t('nothingToShow')}</p> : null}
          </section>
        </div>
      </div>
    </div>
  );
}
