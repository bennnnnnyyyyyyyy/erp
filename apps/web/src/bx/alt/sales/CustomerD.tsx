import { useState } from 'react';
import { type Customer, SAMPLE } from '../../data';
import { useLiveSales } from '../../live/sales';
import { Icon } from '../../icons';
import { Bars } from '../../kit/viz';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { type AltProps, useW } from '../kit';
import { AgeKey, AgeWords, allInvoices, partPaid, cityName, CreditWords, daysTo, facts, invTotal, Lnk, personName, SortTh, useSort, withVat, useTn } from './shared';
import { Missing } from './Missing';
import { paidOn } from './facts';
import { SW } from './words';

// A customer, version D: money first (after Xero's contact page: behaviour only). Two big figures (what they owe, and how much of it
// is late) with a button to chase it; a chart of the last six months, invoiced against paid; then the invoices as one activity list
// you can cut to outstanding, late or paid. The contact details and the money rules sit on the side.
type Cut = 'all' | 'open' | 'late' | 'paid';
type Col = 'date' | 'number' | 'due' | 'status' | 'amount';
const STATUS_RANK = { overdue: 3, unpaid: 2, paid: 1 } as const;

export function CustomerD({ d, id, go }: AltProps) {
  // Real data: draws again when the invoices and open items come (bx/live/sales.ts).
  useLiveSales();
  const { t, ar } = useW(SW);
  const tn = useTn();
  const f = useFmt();
  const [cut, setCut] = useState<Cut>('all');
  const { s: sort, by, press } = useSort<Col>('date');
  const c = d.customers.find((x) => x.id === id);
  if (!c) return <Missing go={go} to="/bx/sales/customers" list="customers" />;
  const x = facts(c.id);
  const inv = allInvoices(d).filter((i) => i.customerId === c.id);
  const months = Array.from({ length: 6 }, (_, k) => { const m = new Date(); m.setDate(1); m.setMonth(m.getMonth() - (5 - k)); return m.toISOString().slice(0, 7); });
  const shown0 = inv.filter((i) => cut === 'all' || (cut === 'open' && i.status !== 'paid') || (cut === 'late' && i.status === 'overdue') || (cut === 'paid' && i.status === 'paid'));
  const shown = by(shown0, (i, k) => (k === 'date' ? i.date : k === 'number' ? i.number : k === 'due' ? i.due : k === 'status' ? STATUS_RANK[i.status] : invTotal(i)));
  const outstanding = x?.balanceMinor ?? 0;
  const invoicedM = months.map((m) => inv.filter((i) => i.date.startsWith(m)).reduce((s, i) => s + invTotal(i), 0));
  const paidM = months.map((m) => inv.filter((i) => i.paidMinor > 0 && paidOn(i).startsWith(m)).reduce((s, i) => s + i.paidMinor, 0));
  const th = (col: Col, label: keyof typeof SW, o: { num?: boolean; text?: boolean } = {}) => <SortTh col={col} s={sort} press={press} label={t(label)} num={o.num} text={o.text} />;
  const late = x?.overdueMinor ?? 0;
  const orders = d.orders.filter((o) => o.customerId === c.id);
  // Real data: the customer's own payment terms (null = the company default, which this page does not know).
  const termsWords = (cu: Customer) => { const n = (cu as Customer & { paymentTermsDays?: number | null }).paymentTermsDays; return typeof n === 'number' ? tn('daysN', n) : t('termsDefault'); };

  return (
    <div className="bx-page bx-wide xsl-page xsl-ci">
      <header data-part="bxcustomer.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('customers'), to: '/bx/sales/customers' }, { label: c.name }]} />
        <div className="xsl-title"><h1 className="bx-h1">{c.name}</h1>{late ? <span className="bx-badge bx-badge-bad">{t('tagLate', { n: x?.daysLate ?? 0 })}</span> : <span className="bx-badge bx-badge-ok">{t('tagOnTime')}</span>}</div>
        {/* Only the parts the customer has (no empty part between dots). */}
        <p className="bx-muted">{[c.contact ? <span key="c">{c.contact}</span> : null, c.phone ? <bdi key="p">{c.phone}</bdi> : null, c.city ? <span key="t">{cityName(c.city, ar)}</span> : null].filter(Boolean).flatMap((x, k) => (k ? [' · ', x] : [x]))}</p>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxcustomer.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders/new')}><Icon name="plus" size={16} />{t('newOrder')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/statement')}><Icon name="send" size={16} />{t('sendStatement')}</button>
        <a className="bx-btn bx-btn-ghost" href={`tel:${c.phone.replace(/\s/g, '')}`}><Icon name="phone" size={16} />{t('call')}</a>
      </div>
      <div className="xsl-cm-grid">
        <div className="xsl-cm-main">
          <section className="xsl-cm-money" data-part="bxcustomer.next">
            <div className="bx-panel xsl-pad">
              <span className="bx-kpi-label">{t('outstanding')}</span>
              <b className="xsl-big bx-num">{whole(outstanding)}</b>
              <small className="bx-muted">{tn('openInvoicesN', inv.filter((i) => i.status !== 'paid').length)}</small>
            </div>
            <div className={`bx-panel xsl-pad${late ? ' xsl-cm-late' : ''}`}>
              <span className="bx-kpi-label">{t('overdueWord')}</span>
              <b className={`xsl-big bx-num${late ? ' bx-bad' : ''}`}>{whole(late)}</b>
              <AgeWords id={c.id} wide />
              {late ? <button type="button" className="bx-btn" onClick={() => go('/bx/soon/remind')}><Icon name="send" size={14} />{t('chaseNow')}</button> : null}
            </div>
          </section>
          <section className="bx-panel xsl-pad" data-part="bxcustomer.totals" aria-label={t('sixMonthsMoney')}>
            <h2 className="bx-h3">{t('sixMonthsMoney')}</h2>
            <p className="xsl-says">{t('sixMonthsSays', { inv: whole(invoicedM.reduce((s, v) => s + v, 0)), paid: whole(paidM.reduce((s, v) => s + v, 0)) })}</p>
            <Bars labels={months.map((m) => f.month(m))} height={130} series={[
              { name: t('invoiced'), values: invoicedM, tone: 'a' },
              { name: t('paidWord'), values: paidM, tone: 'c' },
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
                <thead><tr>{th('date', 'invoiceDate')}{th('number', 'number', { text: true })}{th('due', 'dueOn')}{th('status', 'status')}{th('amount', 'amount', { num: true })}</tr></thead>
                <tbody>{shown.map((i) => {
                  const n = daysTo(i.due);
                  return (
                    <tr key={i.id} onClick={() => go(`/bx/sales/invoices/${i.id}`)}>
                      <td className="xsl-nowrap">{f.date(i.date)}</td>
                      <td><Lnk to={`/bx/sales/invoices/${i.id}`} go={go}>{i.number}</Lnk></td>
                      <td className="xsl-nowrap">{f.date(i.due)}</td>
                      <td>{i.status === 'paid' ? <span className="bx-badge bx-badge-ok">{t('pPaid')}</span> : i.status === 'overdue' ? <span className="bx-badge bx-badge-bad">{tn('lateDays', -n)}</span> : partPaid(i) ? <span className="bx-badge bx-badge-warn">{t('partPaid')}</span> : <span className="bx-badge bx-badge-info">{n < 0 ? t('pUnpaid') : t('dueInDays', { n })}</span>}</td>
                      <td className="bx-num">{money(invTotal(i))}{partPaid(i) ? <small className="xsl-sub">{t('leftToPay')} {money(i.openMinor)}</small> : null}</td>
                    </tr>
                  );
                })}</tbody>
              </table>
              {!shown.length ? <p className="bx-empty">{t('noInvoicesHere')}</p> : null}
            </div>
          </section>
          <AgeKey />
        </div>
        <aside className="xsl-cm-side" data-part="bxcustomer.side">
          <section className="bx-panel xsl-pad" data-part="bxcustomer.general">
            <h2 className="bx-h3">{t('contactDetails')}</h2>
            <dl className="xsl-dl xsl-dl-stack">
              <div><dt>{t('contact')}</dt><dd>{c.contact}</dd></div>
              <div><dt>{t('phone')}</dt><dd><a href={`tel:${c.phone.replace(/\s/g, '')}`}><bdi>{c.phone}</bdi></a></dd></div>
              <div><dt>{t('address')}</dt><dd>{c.address || '—'}</dd></div>
              {SAMPLE ? <div><dt>{t('salesperson')}</dt><dd>{personName(x?.salesperson, ar)}</dd></div> : null}
            </dl>
          </section>
          <section className="bx-panel xsl-pad">
            <h2 className="bx-h3">{t('moneyRules')}</h2>
            <dl className="xsl-dl xsl-dl-stack">
              <div><dt>{t('paymentTerms')}</dt><dd>{SAMPLE ? t('days30') : termsWords(c)}</dd></div>
              {SAMPLE ? <>
                <div><dt>{t('creditLimit')} <span className="bx-muted">{t('sampleWord')}</span></dt><dd className="bx-num">{whole(x?.limitMinor ?? 0)}</dd></div>
                <div><dt>{t('creditUsed')}</dt><dd><CreditWords id={c.id} /></dd></div>
              </> : null}
            </dl>
            {SAMPLE ? <p className="bx-small bx-muted">{t('creditSampleNote')}</p> : null}
          </section>
          <section className="bx-panel xsl-pad">
            <h2 className="bx-h3">{t('recentOrders')}</h2>
            <ul className="xsl-mini">{orders.slice(0, 4).map((o) => <li key={o.id}><Lnk to={`/bx/sales/orders/${o.id}`} go={go}>{o.number}</Lnk><span className="bx-muted">{f.short(o.createdAt)}</span><b className="bx-num">{whole(withVat(o))}</b></li>)}</ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
