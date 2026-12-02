import { Icon } from '../../icons';
import { money } from '../../Shell';
import { Crumbs } from '../../ui';
import { itemOf } from '../../data';
import type { AltProps } from '../kit';
import { allInvoices, invTotal, Lnk, useSeller } from './shared';
import { paidOn } from './facts';
import { Missing } from './Missing';
import { custOf, InvSteps, stOf, useI2 } from './i2shared';
import { I2W } from './wordsI2';

// Invoice, version I: the paper, calm. The page is the invoice as the customer gets it, on one sheet, in English and Arabic side by
// side (an Egyptian customer may read either). Above it only the steps across the page and three buttons. The sheet prints alone
// (the app's frame is hidden when printing). A stamp says where the payment stands. No side panels, no repeated figures.
const both = (k: keyof typeof I2W) => `${I2W[k][0]} / ${I2W[k][1]}`;

export function InvoiceI({ d, id, go }: AltProps) {
  const { t } = useI2();
  const seller = useSeller();
  const list = allInvoices(d);
  const i = list.find((x) => x.id === id);
  if (!i) return <Missing go={go} to="/bx/sales/invoices" list="invoices" />;
  const c = custOf(d, i.customerId);
  const st = stOf(i);
  const dEn = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  return (
    <div className="bx-page bx-wide xs-i2-page xs-i2-paperpage">
      <header data-part="bxinvoice.title" className="xs-i2-noprint">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('invoices'), to: '/bx/sales/invoices' }, { label: i.number }]} />
        <div className="xs-i2-rtitle">
          <h1 className="bx-h1">{i.number}</h1>
          <div className="xs-i2-paperacts" role="toolbar" aria-label={t('actions')} data-part="bxinvoice.actions">
            {st !== 'paid' ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('recordPayment')}</button> : null}
            <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/sendEmail')}><Icon name="send" size={16} />{t('email')}</button>
          </div>
        </div>
        <div className="bx-panel xs-i2-paperstep" data-part="bxinvoice.next"><InvSteps i={i} /></div>
      </header>
      <article className="xs-i2-paper" dir="ltr" aria-label={t('paperLabel')} data-part="bxinvoice.general">
        <header className="xs-i2-p-head">
          <div><p className="xs-i2-p-co">{seller}</p><p className="xs-i2-p-mute">{both('sellerSub')}</p></div>
          <div className="xs-i2-p-title"><h2>{both('taxInvoice')}</h2><p className="xs-i2-p-no">{i.number}</p></div>
        </header>
        <div className="xs-i2-p-meta">
          <div>
            <p className="xs-i2-p-k">{both('billTo')}</p>
            <p className="xs-i2-p-v"><b>{c?.name ?? '—'}</b></p>
            <p className="xs-i2-p-mute">{c?.city}{c?.phone ? <> · <bdi>{c.phone}</bdi></> : null}</p>
          </div>
          <dl>
            <div><dt>{both('invoiceDate')}</dt><dd>{dEn(i.date)}</dd></div>
            <div><dt>{both('dueOn')}</dt><dd>{dEn(i.due)}</dd></div>
            <div><dt>{both('fromOrder')}</dt><dd>{i.order ? <Lnk to={`/bx/sales/orders/${i.order.id}`} go={go}>{i.order.number}</Lnk> : both('directInvoice')}</dd></div>
          </dl>
        </div>
        <table className="xs-i2-p-lines" data-part="bxinvoice.lines">
          <thead><tr><th scope="col">{both('code')}</th><th scope="col">{both('item')}</th><th scope="col" className="n">{both('qty')}</th><th scope="col" className="n">{both('unitPrice')}</th><th scope="col" className="n">{both('lineTotal')}</th></tr></thead>
          <tbody>{i.lines.map((l, n) => { const it = itemOf(d, l.itemId); return <tr key={`${l.itemId}${n}`}><td>{it?.sku}</td><td>{it?.name}<br /><span dir="rtl" lang="ar" className="xs-i2-p-mute">{it?.nameAr}</span></td><td className="n">{l.qty} {it?.uom}</td><td className="n">{money(l.unitPriceMinor)}</td><td className="n">{money(l.qty * l.unitPriceMinor)}</td></tr>; })}</tbody>
        </table>
        <div className="xs-i2-p-foot" data-part="bxinvoice.totals">
          <div className={`xs-i2-stamp ${st}`} aria-label={t('stampLabel')}>
            <b>{both(st === 'paid' ? 'stPaid' : st === 'overdue' ? 'stLate' : st === 'part' ? 'stPart' : 'stUnpaid')}</b>
            <small>{st === 'paid' ? dEn(paidOn(i)) : `${both('leftToPay')}: ${money(i.openMinor)}`}</small>
          </div>
          <dl className="xs-i2-p-tot">
            <div><dt>{both('beforeVat')}</dt><dd>{money(i.subMinor)}</dd></div>
            <div><dt>{both('vat14')}</dt><dd>{money(i.vatMinor)}</dd></div>
            <div className="big"><dt>{both('totalWithVat')}</dt><dd>{money(invTotal(i))}</dd></div>
            {i.paidMinor > 0 ? <div><dt>{both('paidSoFar')}</dt><dd>{money(i.paidMinor)}</dd></div> : null}
          </dl>
        </div>
        <p className="xs-i2-p-mute xs-i2-p-terms">{both('termsLine')}</p>
      </article>
      <p className="bx-small bx-muted xs-i2-noprint">{t(i.order ? 'sampleInvoice' : 'sampleDirect')} {t('paperBoth')}</p>
    </div>
  );
}
