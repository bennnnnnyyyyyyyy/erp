import { Icon, type IconName } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { type AltProps, useW } from '../kit';
import { allInvoices, custName, daysTo, facts, invTotal, itemName, Lnk, partPaid, useSeller, useTn } from './shared';
import { Missing } from './Missing';
import { etaState, etaUuid, paidOn } from './facts';
import { SW } from './words';

// An invoice, version E: the amount first and a timeline (after Stripe's invoice page: behaviour only). The amount is the headline
// with its state beside it; a short line says who, when and from which order; a timeline shows each step the invoice went through
// (made, sent to the tax authority, due, paid or late) and what comes next; the lines and the payments follow; details on the side.
export function InvoiceE({ d, id, go }: AltProps) {
  const { t, ar } = useW(SW);
  const tn = useTn();
  const f = useFmt();
  const seller = useSeller();
  const i = allInvoices(d).find((x) => x.id === id);
  if (!i) return <Missing go={go} to="/bx/sales/invoices" list="invoices" />;
  const c = d.customers.find((x) => x.id === i.customerId);
  const n = daysTo(i.due);
  const total = invTotal(i);
  const eta = etaState(i);
  const pill = i.status === 'paid' ? { k: 'pPaid' as const, tone: 'ok' } : i.status === 'overdue' ? { k: 'pOverdue' as const, tone: 'bad' } : partPaid(i) ? { k: 'partPaid' as const, tone: 'warn' } : { k: 'pUnpaid' as const, tone: 'info' };
  const steps: { done: boolean; late?: boolean; icon: IconName; text: string; at?: string }[] = [
    { done: true, icon: 'file', text: i.order ? t('tlMade', { n: i.order.number }) : t('directInvoice'), at: i.date },
    { done: eta !== 'not_sent', icon: 'send', text: eta === 'valid' ? t('tlEtaValid') : eta === 'submitted' ? t('tlEtaSent') : t('tlEtaNotYet') },
    i.status === 'paid' ? { done: true, icon: 'wallet', text: t('tlPaidOn'), at: paidOn(i) }
      : i.status === 'overdue' ? { done: false, late: true, icon: 'alert', text: tn('tlLate', -n), at: i.due }
      : { done: false, icon: 'clock', text: tn('tlDue', n), at: i.due },
  ];

  return (
    <div className="bx-page xsl-page xsl-ci xsl-amt">
      <header data-part="bxinvoice.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('invoices'), to: '/bx/sales/invoices' }, { label: i.number }]} />
        <p className="bx-kicker">{t('invoiceWord')} · {i.number}</p>
        <div className="xsl-hero"><b className="xsl-hero-amt bx-num">{money(total)}</b><span className={`bx-badge bx-badge-${pill.tone} bx-badge-strong`}>{t(pill.k)}</span></div>
        <p className="bx-muted">{t('heroLine', { who: c?.name ?? '', date: f.date(i.due) })}</p>
      </header>
      <div className="xsl-hero-acts" data-part="bxinvoice.actions">
        {i.status !== 'paid' ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('receivePayment')}</button> : null}
        {i.status === 'overdue' ? <button type="button" className="bx-btn" onClick={() => go('/bx/soon/remind')}><Icon name="send" size={16} />{t('remind')}</button> : null}
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="download" size={16} />{t('downloadPdf')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/sendEmail')}><Icon name="send" size={16} />{t('sendByEmail')}</button>
      </div>
      <dl className="xsl-amt-sum" data-part="bxinvoice.general">
        <div><dt>{t('billTo')}</dt><dd><Lnk to={`/bx/sales/customers/${i.customerId}`} go={go}>{c?.name}</Lnk></dd></div>
        <div><dt>{t('invoiceDate')}</dt><dd>{f.date(i.date)}</dd></div>
        <div><dt>{t('dueOn')}</dt><dd>{f.date(i.due)}</dd></div>
        <div><dt>{t('fromOrder')}</dt><dd>{i.order ? <Lnk to={`/bx/sales/orders/${i.order.id}`} go={go}>{i.order.number}</Lnk> : t('directInvoice')}</dd></div>
      </dl>
      <div className="xsl-amt-grid">
        <div className="xsl-amt-main">
          <section className="xsl-amt-sec" data-part="bxinvoice.next" aria-label={t('timeline')}>
            <h2 className="bx-h2">{t('timeline')}</h2>
            <ol className="xsl-steps2">
              {steps.map((s, k) => (
                <li key={k} className={s.late ? 'late' : s.done ? 'done' : 'todo'}>
                  <span className="xsl-steps2-dot"><Icon name={s.icon} size={14} /></span>
                  <span>{s.text}<span className="bx-sr"> ({s.late ? t('pOverdue') : s.done ? t('doneWord') : t('toComeWord')})</span></span>
                  {s.at ? <span className="bx-muted bx-small">{f.date(s.at)}</span> : null}
                </li>
              ))}
            </ol>
          </section>
          <section className="xsl-amt-sec" data-part="bxinvoice.lines">
            <h2 className="bx-h2">{t('lineItems')}</h2>
            <div className="bx-tablewrap">
              <table className="bx-table">
                <thead><tr><th scope="col">{t('description')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col" className="bx-num">{t('unitPrice')}</th><th scope="col" className="bx-num">{t('amount')}</th></tr></thead>
                <tbody>{i.lines.map((l, k) => <tr key={k}><td>{itemName(d, l.itemId, ar)}</td><td className="bx-num">{l.qty}</td><td className="bx-num">{money(l.unitPriceMinor)}</td><td className="bx-num">{money(l.qty * l.unitPriceMinor)}</td></tr>)}</tbody>
              </table>
            </div>
            <dl className="bx-totals" data-part="bxinvoice.totals">
              <div><dt>{t('subtotal')}</dt><dd>{money(i.subMinor)}</dd></div>
              <div><dt>{t('vat14')}</dt><dd>{money(i.vatMinor)}</dd></div>
              <div><dt>{t('total')}</dt><dd>{money(total)}</dd></div>
              <div><dt>{t('paidWord')}</dt><dd>{money(i.paidMinor)}</dd></div>
              <div className="bx-totals-big"><dt>{t('amountDue')}</dt><dd>{money(i.openMinor)}</dd></div>
            </dl>
          </section>
          <section className="xsl-amt-sec">
            <h2 className="bx-h2">{t('paymentsWord')}</h2>
            {i.paidMinor > 0 ? (
              <ul className="xsl-mini"><li><span><Icon name="check" size={14} /> {t('bankTransfer')}</span><span className="bx-muted">{f.date(paidOn(i))}</span><b className="bx-num">{money(i.paidMinor)}</b></li></ul>
            ) : <p className="bx-muted">{t('noPaymentsYet')}</p>}
          </section>
        </div>
        <aside className="xsl-amt-side" data-part="bxinvoice.side">
          <h2 className="bx-h3">{t('details')}</h2>
          <dl className="xsl-dl xsl-dl-stack">
            <div><dt>{t('from')}</dt><dd>{seller}</dd></div>
            <div><dt>{t('customer')}</dt><dd>{custName(d, i.customerId)}</dd></div>
            <div><dt>{t('paymentTerms')}</dt><dd>{t('days30')}</dd></div>
            <div><dt>{t('eInvoice')}</dt><dd>{t(eta === 'valid' ? 'etaValid' : eta === 'submitted' ? 'etaSubmitted' : 'etaNotSent')}</dd></div>
            <div><dt>{t('etaId')}</dt><dd className="xsl-mono">{eta === 'not_sent' ? '—' : etaUuid(i)}</dd></div>
            <div><dt>{t('customerOwes')}</dt><dd className="bx-num">{whole(facts(i.customerId)?.balanceMinor ?? 0)}</dd></div>
          </dl>
          <p className="bx-small bx-muted">{t('sampleInvoices')}</p>
        </aside>
      </div>
    </div>
  );
}
