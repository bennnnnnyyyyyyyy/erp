import { useState } from 'react';
import { Icon } from '../../icons';
import { Bars, Meter } from '../../kit/viz';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { type AltProps, useW } from '../kit';
import { allInvoices, daysTo, facts, invTotal, Lnk } from './shared';
import { Missing } from './Missing';
import { paidOn } from './facts';
import { SW } from './words';

// A customer, version D: money first (after Xero's contact page: behaviour only). Two big figures (what they owe, and how much of it
// is late) with a button to chase it; a chart of the last six months, invoiced against paid; then the invoices as one activity list
// you can cut to outstanding, late or paid. The contact details and the money rules sit on the side.
type Cut = 'all' | 'open' | 'late' | 'paid';

export function CustomerD({ d, id, go }: AltProps) {
  const { t } = useW(SW);
  const f = useFmt();
  const [cut, setCut] = useState<Cut>('all');
  const c = d.customers.find((x) => x.id === id);
  if (!c) return <Missing go={go} to="/bx/sales/customers" list="customers" />;
  const x = facts(c.id);
  const inv = allInvoices(d).filter((i) => i.customerId === c.id);
  const months = Array.from({ length: 6 }, (_, k) => { const m = new Date(); m.setDate(1); m.setMonth(m.getMonth() - (5 - k)); return m.toISOString().slice(0, 7); });
  const shown = inv.filter((i) => cut === 'all' || (cut === 'open' && i.status !== 'paid') || (cut === 'late' && i.status === 'overdue') || (cut === 'paid' && i.status === 'paid'));
  const outstanding = x?.balanceMinor ?? 0;
  const late = x?.overdueMinor ?? 0;
  const orders = d.orders.filter((o) => o.customerId === c.id);

  return (
    <div className="bx-page bx-wide xsl-page">
      <header data-part="bxcustomer.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('customers'), to: '/bx/sales/customers' }, { label: c.name }]} />
        <div className="xsl-title"><h1 className="bx-h1">{c.name}</h1>{late ? <span className="bx-badge bx-badge-bad">{t('tagLate', { n: x?.daysLate ?? 0 })}</span> : <span className="bx-badge bx-badge-ok">{t('tagOnTime')}</span>}</div>
        <p className="bx-muted">{c.contact} · <bdi>{c.phone}</bdi> · {c.city}</p>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxcustomer.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders/new')}><Icon name="plus" size={16} />{t('newOrder')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/statement')}><Icon name="send" size={16} />{t('sendStatement')}</button>
        <a className="bx-btn bx-btn-ghost" href={`tel:${c.phone.replace(/\s/g, '')}`}><Icon name="phone" size={16} />{t('call')}</a>
      </div>
      <div className="xsl-xero-grid">
        <div className="xsl-xero-main">
          <section className="xsl-xero-money" data-part="bxcustomer.next">
            <div className="bx-panel xsl-pad">
              <span className="bx-kpi-label">{t('outstanding')}</span>
              <b className="xsl-big bx-num">{whole(outstanding)}</b>
              <small className="bx-muted">{t('openInvoicesN', { n: inv.filter((i) => i.status !== 'paid').length })}</small>
            </div>
            <div className={`bx-panel xsl-pad${late ? ' xsl-xero-late' : ''}`}>
              <span className="bx-kpi-label">{t('overdueWord')}</span>
              <b className={`xsl-big bx-num${late ? ' bx-bad' : ''}`}>{whole(late)}</b>
              {late ? <button type="button" className="bx-btn" onClick={() => go('/bx/soon/remind')}><Icon name="send" size={14} />{t('chaseNow')}</button> : <small className="bx-muted">{t('nothingLate')}</small>}
            </div>
          </section>
          <section className="bx-panel xsl-pad" data-part="bxcustomer.totals" aria-label={t('sixMonthsMoney')}>
            <h2 className="bx-h3">{t('sixMonthsMoney')}</h2>
            <Bars labels={months.map((m) => f.month(m))} height={130} series={[
              { name: t('invoiced'), values: months.map((m) => inv.filter((i) => i.date.startsWith(m)).reduce((s, i) => s + invTotal(i), 0)), tone: 'a' },
              { name: t('paidWord'), values: months.map((m) => inv.filter((i) => i.status === 'paid' && paidOn(i).startsWith(m)).reduce((s, i) => s + invTotal(i), 0)), tone: 'c' },
            ]} />
          </section>
          <section className="bx-panel" data-part="bxcustomer.lines">
            <header className="bx-panel-head">
              <h2 className="bx-h2">{t('activity')}</h2>
              <div className="bx-seg" role="group" aria-label={t('show')}>
                {(['all', 'open', 'late', 'paid'] as const).map((k) => <button key={k} type="button" aria-pressed={cut === k} onClick={() => setCut(k)}>{t(k === 'all' ? 'cutAll' : k === 'open' ? 'cutOpen' : k === 'late' ? 'cutLate' : 'cutPaid')}</button>)}
              </div>
            </header>
            <div className="bx-tablewrap">
              <table className="bx-table bx-table-rows">
                <thead><tr><th scope="col">{t('invoiceDate')}</th><th scope="col">{t('number')}</th><th scope="col">{t('dueOn')}</th><th scope="col">{t('status')}</th><th scope="col" className="bx-num">{t('amount')}</th></tr></thead>
                <tbody>{shown.map((i) => {
                  const n = daysTo(i.due);
                  return (
                    <tr key={i.id} onClick={() => go(`/bx/sales/invoices/${i.id}`)}>
                      <td>{f.date(i.date)}</td>
                      <td><Lnk to={`/bx/sales/invoices/${i.id}`} go={go}>{i.number}</Lnk></td>
                      <td>{f.date(i.due)}</td>
                      <td>{i.status === 'paid' ? <span className="bx-badge bx-badge-ok">{t('pPaid')}</span> : i.status === 'overdue' ? <span className="bx-badge bx-badge-bad">{t('lateDays', { n: -n })}</span> : <span className="bx-badge bx-badge-info">{n < 0 ? t('pUnpaid') : t('dueInDays', { n })}</span>}</td>
                      <td className="bx-num">{money(invTotal(i))}</td>
                    </tr>
                  );
                })}</tbody>
              </table>
              {!shown.length ? <p className="bx-empty">{t('noInvoicesHere')}</p> : null}
            </div>
          </section>
        </div>
        <aside className="xsl-xero-side" data-part="bxcustomer.side">
          <section className="bx-panel xsl-pad" data-part="bxcustomer.general">
            <h2 className="bx-h3">{t('contactDetails')}</h2>
            <dl className="xsl-dl xsl-dl-stack">
              <div><dt>{t('contact')}</dt><dd>{c.contact}</dd></div>
              <div><dt>{t('phone')}</dt><dd><a href={`tel:${c.phone.replace(/\s/g, '')}`}><bdi>{c.phone}</bdi></a></dd></div>
              <div><dt>{t('address')}</dt><dd>{c.address || '—'}</dd></div>
              <div><dt>{t('salesperson')}</dt><dd>{x?.salesperson ?? '—'}</dd></div>
            </dl>
          </section>
          <section className="bx-panel xsl-pad">
            <h2 className="bx-h3">{t('moneyRules')}</h2>
            <dl className="xsl-dl xsl-dl-stack">
              <div><dt>{t('paymentTerms')}</dt><dd>{t('days30')}</dd></div>
              <div><dt>{t('creditLimit')}</dt><dd className="bx-num">{whole(x?.limitMinor ?? 0)}</dd></div>
              <div><dt>{t('creditUsed')}</dt><dd><Meter used={outstanding} of={x?.limitMinor ?? 0} label={t('creditUsed')} /></dd></div>
            </dl>
          </section>
          <section className="bx-panel xsl-pad">
            <h2 className="bx-h3">{t('recentOrders')}</h2>
            <ul className="xsl-mini">{orders.slice(0, 4).map((o) => <li key={o.id}><Lnk to={`/bx/sales/orders/${o.id}`} go={go}>{o.number}</Lnk><span className="bx-muted">{f.short(o.createdAt)}</span></li>)}</ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
