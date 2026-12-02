import { itemOf } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt } from '../../Shell';
import { Crumbs } from '../../ui';
import { type AltProps, useW } from '../kit';
import { allInvoices, invTotal, Lnk, useSeller } from './shared';
import { Missing } from './Missing';
import { BUYER_TAX_ID, EGS_CODE, type EtaState, etaState, etaUuid, SELLER_TAX_ID } from './facts';
import { SW } from './words';

// An invoice, version F: the tax document (after the Egyptian e-invoice layout that Dynamics 365's Egypt localisation and Odoo's
// Egypt e-invoicing produce: behaviour only). Seller and buyer with their tax registration numbers; the document facts (type,
// version, internal id, date); each line with its item code, unit, net amount and its tax (T1, VAT 14%); a tax summary; and where the
// document stands at the tax authority: made, sent, valid. All tax ids and codes here are made-up samples.
const ETA_STEPS: EtaState[] = ['not_sent', 'submitted', 'valid'];
const ETA_STEP_KEY: Record<EtaState, keyof typeof SW> = { not_sent: 'etaStepMade', submitted: 'etaStepSent', valid: 'etaStepValid' };

export function InvoiceF({ d, id, go }: AltProps) {
  const { t, ar } = useW(SW);
  const f = useFmt();
  const seller = useSeller();
  const i = allInvoices(d).find((x) => x.id === id);
  if (!i) return <Missing go={go} to="/bx/sales/invoices" list="invoices" />;
  const c = d.customers.find((x) => x.id === i.customerId);
  const eta = etaState(i);
  const at = ETA_STEPS.indexOf(eta);
  const lines = i.order.lines.map((l) => { const net = l.qty * l.unitPriceMinor; const tax = Math.round(net * 0.14); return { ...l, it: itemOf(d, l.itemId), net, tax }; });
  const taxSum = lines.reduce((s, l) => s + l.tax, 0);

  return (
    <div className="bx-page bx-wide xsl-page xsl-eta">
      <header data-part="bxinvoice.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('invoices'), to: '/bx/sales/invoices' }, { label: i.number }]} />
        <div className="xsl-title"><h1 className="bx-h1">{t('taxInvoice')} {i.number}</h1><span className={`bx-badge bx-badge-${eta === 'valid' ? 'ok' : eta === 'submitted' ? 'info' : 'warn'}`}>{t(eta === 'valid' ? 'etaValid' : eta === 'submitted' ? 'etaSubmitted' : 'etaNotSent')}</span></div>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxinvoice.actions">
        {eta === 'not_sent' ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/eInvoice')}><Icon name="send" size={16} />{t('sendToEta')}</button> : null}
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(`/bx/sales/orders/${i.order.id}`)}><Icon name="file" size={16} />{t('openOrder', { n: i.order.number })}</button>
      </div>
      <ol className="xsl-eta-steps" aria-label={t('etaState')} data-part="bxinvoice.next">
        {ETA_STEPS.map((s, k) => <li key={s} className={k < at ? 'done' : k === at ? 'now' : undefined} aria-current={k === at ? 'step' : undefined}><span className="xsl-eta-dot">{k <= at ? <Icon name="check" size={12} /> : k + 1}</span>{t(ETA_STEP_KEY[s])}</li>)}
      </ol>
      <div className="xsl-eta-grid">
        <article className="bx-panel xsl-eta-doc">
          <div className="xsl-eta-parties" data-part="bxinvoice.general">
            <section>
              <h2 className="bx-kicker">{t('seller')}</h2>
              <p><b>{seller}</b></p>
              <dl className="xsl-dl"><div><dt>{t('taxRegNo')}</dt><dd className="xsl-mono">{SELLER_TAX_ID}</dd></div><div><dt>{t('taxpayerType')}</dt><dd>{t('typeBusiness')}</dd></div><div><dt>{t('branch')}</dt><dd>0</dd></div></dl>
            </section>
            <section>
              <h2 className="bx-kicker">{t('buyer')}</h2>
              <p><Lnk to={`/bx/sales/customers/${i.customerId}`} go={go}><b>{c?.name}</b></Lnk></p>
              <dl className="xsl-dl"><div><dt>{t('taxRegNo')}</dt><dd className="xsl-mono">{BUYER_TAX_ID[i.customerId] ?? '—'}</dd></div><div><dt>{t('taxpayerType')}</dt><dd>{t('typeBusiness')}</dd></div><div><dt>{t('address')}</dt><dd>{c?.address || '—'}</dd></div></dl>
            </section>
            <section>
              <h2 className="bx-kicker">{t('document')}</h2>
              <dl className="xsl-dl"><div><dt>{t('docType')}</dt><dd>{t('docTypeInvoice')}</dd></div><div><dt>{t('docVersion')}</dt><dd>1.0</dd></div><div><dt>{t('internalId')}</dt><dd className="xsl-mono">{i.number}</dd></div><div><dt>{t('issuedOn')}</dt><dd>{f.date(i.date)}</dd></div></dl>
            </section>
          </div>
          <div className="bx-tablewrap" data-part="bxinvoice.lines">
            <table className="bx-table xsl-eta-lines">
              <thead><tr><th scope="col">{t('itemCode')}</th><th scope="col">{t('description')}</th><th scope="col">{t('unitWord')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col" className="bx-num">{t('unitPrice')}</th><th scope="col" className="bx-num">{t('netAmount')}</th><th scope="col">{t('taxType')}</th><th scope="col" className="bx-num">{t('taxAmount')}</th><th scope="col" className="bx-num">{t('lineTotal')}</th></tr></thead>
              <tbody>{lines.map((l, k) => (
                <tr key={k}>
                  <td className="xsl-mono">{EGS_CODE[l.itemId] ?? '—'}</td>
                  <td>{ar ? l.it?.nameAr : l.it?.name}</td>
                  <td>{l.it?.uom}</td>
                  <td className="bx-num">{l.qty}</td>
                  <td className="bx-num">{money(l.unitPriceMinor)}</td>
                  <td className="bx-num">{money(l.net)}</td>
                  <td><span className="xsl-taxpill">T1 · 14%</span></td>
                  <td className="bx-num">{money(l.tax)}</td>
                  <td className="bx-num">{money(l.net + l.tax)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="xsl-eta-foot" data-part="bxinvoice.totals">
            <table className="bx-table xsl-eta-taxes">
              <caption className="xsl-cap">{t('taxSummary')}</caption>
              <thead><tr><th scope="col">{t('taxType')}</th><th scope="col">{t('rateWord')}</th><th scope="col" className="bx-num">{t('netAmount')}</th><th scope="col" className="bx-num">{t('taxAmount')}</th></tr></thead>
              <tbody><tr><td>{t('t1Vat')}</td><td>14%</td><td className="bx-num">{money(i.subMinor)}</td><td className="bx-num">{money(taxSum)}</td></tr></tbody>
            </table>
            <dl className="bx-totals">
              <div><dt>{t('totalSales')}</dt><dd>{money(i.subMinor)}</dd></div>
              <div><dt>{t('totalDiscount')}</dt><dd>{money(0)}</dd></div>
              <div><dt>{t('totalTax')}</dt><dd>{money(taxSum)}</dd></div>
              <div className="bx-totals-big"><dt>{t('totalAmount')}</dt><dd>{money(i.subMinor + taxSum)}</dd></div>
            </dl>
          </div>
          {taxSum !== i.vatMinor ? <p className="bx-small bx-muted xsl-pad-h">{t('roundingNote', { a: money(invTotal(i)) })}</p> : null}
        </article>
        <aside className="xsl-eta-side" data-part="bxinvoice.side">
          <section className="bx-panel xsl-pad">
            <h2 className="bx-h3">{t('atTaxAuthority')}</h2>
            <dl className="xsl-dl xsl-dl-stack">
              <div><dt>{t('etaState')}</dt><dd>{t(eta === 'valid' ? 'etaValid' : eta === 'submitted' ? 'etaSubmitted' : 'etaNotSent')}</dd></div>
              <div><dt>{t('etaId')}</dt><dd className="xsl-mono">{eta === 'not_sent' ? '—' : etaUuid(i)}</dd></div>
              <div><dt>{t('signedWith')}</dt><dd>{eta === 'not_sent' ? t('notYet') : t('companySeal')}</dd></div>
            </dl>
            <p className="bx-small bx-muted">{t(eta === 'valid' ? 'etaValidAbout' : eta === 'submitted' ? 'etaSentAbout' : 'etaNotSentAbout')}</p>
          </section>
          <p className="bx-note bx-note-info"><Icon name="alert" size={14} /> {t('etaSampleNote')}</p>
        </aside>
      </div>
    </div>
  );
}
