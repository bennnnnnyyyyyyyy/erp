import { Icon } from '../../icons';
import { money } from '../../Shell';
import { Crumbs } from '../../ui';
import { itemOf } from '../../data';
import type { AltProps } from '../kit';
import { billGross, bills, Missing, supName, To } from './lib';
import { BStBadge, BSteps, bSt, useB } from './p2bshared';

// Supplier bill, version I: the bill as a document, calm, and what it does to the books. On the left the bill as the supplier sent it
// (lines, totals, terms). On the right, in plain words, the entries it makes: the goods go into stock, the VAT is kept to claim back,
// and we owe the supplier the total; each payment then takes money from the bank and lowers what we owe. Account names are the usual
// Egyptian chart's (sample); the real posting comes with the accounting engine.

export function BillI({ d, id, go }: AltProps) {
  const { t, f } = useB();
  const b = bills(d).find((x) => x.id === id);
  if (!b) return <Missing go={go} back="/bx/buy/bills" label={t('backToBills')} />;
  const st = bSt(b);
  const entry = [
    { acc: t('accStock'), dr: b.subMinor, cr: 0 },
    { acc: t('accVatIn'), dr: b.vatMinor, cr: 0 },
    { acc: t('accPayable', { s: supName(d, b.supplierId) }), dr: 0, cr: billGross(b) },
  ];
  const pay = b.paidMinor > 0 ? [{ acc: t('accPayable', { s: supName(d, b.supplierId) }), dr: b.paidMinor, cr: 0 }, { acc: t('accBank'), dr: 0, cr: b.paidMinor }] : [];

  return (
    <div className="bx-page bx-wide xp2b-page">
      <header data-part="bxbill.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('bills'), to: '/bx/buy/bills' }, { label: b.number }]} />
        <div className="xp2b-rtitle"><h1 className="bx-h1">{b.number}</h1><BStBadge b={b} />
          <div className="xp2b-acts" data-part="bxbill.actions">
            {st !== 'paid' ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('payThis')}</button> : null}
            <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
          </div>
        </div>
      </header>
      <div className="bx-panel xp2b-stepwrap" data-part="bxbill.next"><BSteps b={b} /></div>
      <div className="xp2b-docgrid">
        <article className="xp2b-paper" data-part="bxbill.general" aria-label={t('paperLabel')}>
          <header className="xp2b-p-head">
            <div><p className="xp2b-p-co">{supName(d, b.supplierId)}</p><p className="xp2b-p-mute">{t('supplierSays')}</p></div>
            <div className="xp2b-p-title"><h2>{t('taxInvoiceIn')}</h2><p className="xp2b-p-no">{b.number}</p></div>
          </header>
          <dl className="xp2b-p-meta">
            <div><dt>{t('billDate')}</dt><dd>{f.date(b.date)}</dd></div>
            <div><dt>{t('dueOn')}</dt><dd>{f.date(b.due)}</dd></div>
            <div><dt>{t('fromPo')}</dt><dd><To go={go} to={`/bx/buy/orders/${b.po.id}`}>{b.po.number}</To></dd></div>
          </dl>
          <table className="xp2b-p-lines" data-part="bxbill.lines">
            <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="xp2b-n">{t('qty')}</th><th scope="col" className="xp2b-n">{t('unitCost')}</th><th scope="col" className="xp2b-n">{t('lineTotal')}</th></tr></thead>
            <tbody>{b.po.lines.map((l, i) => { const it = itemOf(d, l.itemId); return <tr key={`${l.itemId}${i}`}><td>{it?.name}<small className="xp2b-sub">{it?.sku}</small></td><td className="xp2b-n">{l.qty} {it?.uom}</td><td className="xp2b-n">{money(l.unitCostMinor)}</td><td className="xp2b-n">{money(l.qty * l.unitCostMinor)}</td></tr>; })}</tbody>
          </table>
          <dl className="xp2b-p-tot" data-part="bxbill.totals">
            <div><dt>{t('beforeVat')}</dt><dd>{money(b.subMinor)}</dd></div>
            <div><dt>{t('vat14')}</dt><dd>{money(b.vatMinor)}</dd></div>
            <div className="xp2b-big"><dt>{t('totalWithVat')}</dt><dd>{money(billGross(b))}</dd></div>
          </dl>
        </article>
        <aside className="bx-panel bx-pad xp2b-books" data-part="bxbill.side">
          <h2 className="bx-h3">{t('inTheBooks')}</h2>
          <p className="bx-small">{t('booksSay', { stock: money(b.subMinor), vat: money(b.vatMinor), total: money(billGross(b)) })}</p>
          <table className="bx-table xp2b-je">
            <caption className="bx-kicker">{t('whenBilled', { date: f.short(b.date) })}</caption>
            <thead><tr><th scope="col">{t('account')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th></tr></thead>
            <tbody>{entry.map((e) => <tr key={e.acc}><td>{e.acc}</td><td className="bx-num">{e.dr ? money(e.dr) : ''}</td><td className="bx-num">{e.cr ? money(e.cr) : ''}</td></tr>)}</tbody>
          </table>
          {pay.length ? (
            <table className="bx-table xp2b-je">
              <caption className="bx-kicker">{t('whenPaid', { date: b.paidAt ? f.short(b.paidAt) : '—' })}</caption>
              <tbody>{pay.map((e) => <tr key={e.acc + e.dr}><td>{e.acc}</td><td className="bx-num">{e.dr ? money(e.dr) : ''}</td><td className="bx-num">{e.cr ? money(e.cr) : ''}</td></tr>)}</tbody>
            </table>
          ) : <p className="bx-small bx-muted">{t('noPayments')}</p>}
          <p className="bx-small bx-muted">{t('booksNote')}</p>
        </aside>
      </div>
      <p className="bx-small bx-muted">{t('sampleBill')}</p>
    </div>
  );
}
