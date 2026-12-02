import { Icon } from '../../icons';
import { money, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { CUSTOMER_FACTS, PEOPLE } from '../../data';
import type { AltProps } from '../kit';
import { allInvoices, chev, daysTo, invTotal, type Invoice, itemName, Lnk, SortTh, useSort } from './shared';
import { paidOn } from './facts';
import { Missing } from './Missing';
import { custName, custOf, customerLate, InvSteps, Kv, lateDays, PaidBar, StBadge, stOf, useI2, whName } from './i2shared';

// Invoice, version H: Ben's pick D, with the critique's fixes. One status (the title and the side used to disagree). The first thing
// under the title is the money: what is left to pay, by when, how much is paid, in words and as one bar. The steps run across the
// page. The payments are listed (when, how much). VAT is said once, in the totals. The sample note moves to the foot of the page.
// The lines table sorts.
type LCol = 'item' | 'qty' | 'price' | 'total';

export function InvoiceH({ d, id, go }: AltProps) {
  const { t, ar, f } = useI2();
  const ch = chev(ar);
  const { s: sort, by, press } = useSort<LCol>('total');
  const list = allInvoices(d);
  const i = list.find((x) => x.id === id);
  if (!i) return <Missing go={go} to="/bx/sales/invoices" list="invoices" />;
  const at = list.indexOf(i);
  const prev = list[at - 1];
  const nextInv = list[at + 1];
  const c = custOf(d, i.customerId);
  const st = stOf(i);
  const n = daysTo(i.due);
  const others = list.filter((x: Invoice) => x.customerId === i.customerId && x.id !== i.id && x.openMinor > 0).slice(0, 4);
  const lines = by(i.lines.map((l, k) => ({ ...l, k })), (l, k) => (k === 'item' ? itemName(d, l.itemId, ar) : k === 'qty' ? l.qty : k === 'price' ? l.unitPriceMinor : l.qty * l.unitPriceMinor));
  const th = (col: LCol, label: Parameters<typeof t>[0], o: { num?: boolean; text?: boolean } = {}) => <SortTh col={col} s={sort} press={press} label={t(label)} num={o.num} text={o.text} />;
  const head = st === 'paid' ? t('heroPaid', { date: f.date(paidOn(i)) })
    : st === 'overdue' ? t('heroLate', { amount: money(i.openMinor), days: lateDays(i) })
      : t('heroOpen', { amount: money(i.openMinor), date: f.date(i.due), n });
  const seller = CUSTOMER_FACTS[i.customerId]?.salesperson ?? PEOPLE[i.order?.createdBy ?? '']?.name ?? '—';

  return (
    <div className="bx-page bx-wide xs-i2-page">
      <header data-part="bxinvoice.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('invoices'), to: '/bx/sales/invoices' }, { label: i.number }]} />
        <div className="xs-i2-rtitle"><h1 className="bx-h1">{i.number} · {custName(d, i.customerId)}</h1><StBadge i={i} /></div>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxinvoice.actions">
        {st !== 'paid' ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('recordPayment')}</button> : null}
        {st === 'overdue' ? <button type="button" className="bx-btn" onClick={() => go('/bx/soon/remind')}><Icon name="send" size={16} />{t('remindShort')}</button> : null}
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
        <span className="bx-cmd-gap" />
        <button type="button" className="bx-btn bx-btn-ghost" disabled={!prev} onClick={() => prev && go(`/bx/sales/invoices/${prev.id}`)} aria-label={t('newer')}><Icon name={ch.start} size={16} /></button>
        <span className="bx-small bx-muted">{t('nOfM', { n: at + 1, m: list.length })}</span>
        <button type="button" className="bx-btn bx-btn-ghost" disabled={!nextInv} onClick={() => nextInv && go(`/bx/sales/invoices/${nextInv.id}`)} aria-label={t('older')}><Icon name={ch.end} size={16} /></button>
      </div>
      <section className={`bx-panel xs-i2-hero ${st}`} data-part="bxinvoice.next">
        <div className="xs-i2-hero-main">
          <p className="xs-i2-hero-say">{st === 'overdue' ? <Icon name="alert" size={18} /> : st === 'paid' ? <Icon name="check" size={18} /> : null}{head}</p>
          <PaidBar i={i} />
          <p className="bx-small bx-muted">{t('heroSub', { paid: money(i.paidMinor), total: money(invTotal(i)) })}</p>
        </div>
        <InvSteps i={i} />
      </section>
      <div className="xs-i2-rgrid">
        <div className="xs-i2-rmain">
          <section className="bx-panel bx-pad" data-part="bxinvoice.general">
            <h2 className="bx-h3">{t('details')}</h2>
            <dl className="xs-i2-kvs">
              <Kv k={t('billTo')} v={c ? <Lnk to={`/bx/sales/customers/${c.id}`} go={go}>{c.name}</Lnk> : '—'} />
              <Kv k={t('invoiceDate')} v={f.date(i.date)} />
              <Kv k={t('dueOn')} v={f.date(i.due)} bad={st === 'overdue'} />
              <Kv k={t('fromOrder')} v={i.order ? <Lnk to={`/bx/sales/orders/${i.order.id}`} go={go}>{i.order.number}</Lnk> : t('directInvoice')} />
              <Kv k={t('salesperson')} v={seller} />
              <Kv k={t('warehouse')} v={whName(d, i, ar) ?? '—'} />
            </dl>
          </section>
          <section className="bx-panel" data-part="bxinvoice.lines">
            <div className="bx-tablewrap">
              <table className="bx-table xs-i2-table">
                <thead><tr>{th('item', 'item', { text: true })}{th('qty', 'qty', { num: true })}{th('price', 'unitPrice', { num: true })}{th('total', 'lineTotal', { num: true })}</tr></thead>
                <tbody>{lines.map((l) => <tr key={l.k}><td>{itemName(d, l.itemId, ar)}</td><td className="bx-num">{l.qty}</td><td className="bx-num">{money(l.unitPriceMinor)}</td><td className="bx-num">{money(l.qty * l.unitPriceMinor)}</td></tr>)}</tbody>
              </table>
            </div>
            <dl className="xs-i2-totals" data-part="bxinvoice.totals">
              <Kv k={t('beforeVat')} v={money(i.subMinor)} />
              <Kv k={t('vat14')} v={money(i.vatMinor)} />
              <Kv k={<b>{t('totalWithVat')}</b>} v={<b>{money(invTotal(i))}</b>} />
              <Kv k={t('paidSoFar')} v={money(i.paidMinor)} />
              <Kv k={<b>{t('leftToPay')}</b>} v={<b>{money(i.openMinor)}</b>} bad={st === 'overdue'} />
            </dl>
          </section>
        </div>
        <aside className="xs-i2-rside" data-part="bxinvoice.side">
          <section className="bx-panel bx-pad">
            <h2 className="bx-h3">{t('payments')}</h2>
            {i.paidMinor > 0
              ? <ul className="xs-i2-x-list"><li><span>{f.date(paidOn(i))}</span><span className="bx-num">{money(i.paidMinor)}</span></li></ul>
              : <p className="bx-muted bx-small">{t('noPayments')}</p>}
          </section>
          <section className="bx-panel bx-pad">
            <h2 className="bx-h3">{t('customer')}</h2>
            <dl className="xs-i2-kvs one">
              <Kv k={t('owesInAll')} v={whole(CUSTOMER_FACTS[i.customerId]?.balanceMinor ?? 0)} />
              <Kv k={t('lateInAll')} v={customerLate(i.customerId) ? whole(customerLate(i.customerId)) : t('nothingLate')} bad={customerLate(i.customerId) > 0} />
              <Kv k={t('paymentTerms')} v={t('days30')} />
            </dl>
            {others.length ? <>
              <p className="bx-kicker xs-i2-gap">{t('otherOpen')}</p>
              <ul className="xs-i2-x-list">{others.map((o) => <li key={o.id}><Lnk to={`/bx/sales/invoices/${o.id}`} go={go}>{o.number}</Lnk><span className="bx-num">{money(o.openMinor)}</span></li>)}</ul>
            </> : null}
          </section>
        </aside>
      </div>
      <p className="bx-small bx-muted">{t(i.order ? 'sampleInvoice' : 'sampleDirect')}</p>
    </div>
  );
}
