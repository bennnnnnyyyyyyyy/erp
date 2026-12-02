import { money } from '../../Shell';
import type { AltProps } from '../kit';
import { accName, accountOfCode, allPayments, docOf } from './facts';
import { Amt, PCrumbs, useP } from './m2pshared';

// Payment, version H: the books. What the payment does in plain words and as the entry it makes: money in raises the bank (or cash)
// and lowers what the customer owes us; money out lowers the bank and what we owe the supplier. Beside it, the effect on the
// customer's or supplier's balance (before and after this payment) and on the document it settles. Account names are the sample
// chart's; the entry is sample and says so.

export function PaymentH({ d, id, go }: AltProps) {
  const { t, ar, f } = useP();
  const p = allPayments(d).find((x) => x.id === id);
  if (!p) return <div className="bx-page"><p className="bx-empty">{t('notFound')}</p><button type="button" className="bx-btn" onClick={() => go('/bx/money/payments')}>{t('backToPayments')}</button></div>;
  const inbound = p.dir === 'in';
  const doc = docOf(d, p);
  const acc = `${p.accountCode} · ${accName(accountOfCode(d, p.accountCode), p.accountCode, ar)}`;
  const other = inbound ? t('accReceivable', { who: p.party }) : t('accPayable', { who: p.party });
  const lines = inbound ? [{ a: acc, dr: p.amountMinor, cr: 0 }, { a: other, dr: 0, cr: p.amountMinor }] : [{ a: other, dr: p.amountMinor, cr: 0 }, { a: acc, dr: 0, cr: p.amountMinor }];
  const before = (doc?.openMinor ?? 0) + p.amountMinor;

  return (
    <div className="bx-page bx-wide xm2p-page">
      <header data-part="bxpayment.title">
        <PCrumbs go={go} items={[{ label: t('payments'), to: '/bx/money/payments' }, { label: p.number }]} />
        <p className="bx-kicker">{t('booksKicker')}</p>
        <div className="xm2p-head"><h1 className="bx-h1">{p.number} · {p.party}</h1><Amt minor={inbound ? p.amountMinor : -p.amountMinor} strong /></div>
        <p className="xm2p-say" data-part="bxpayment.next">{t(inbound ? 'booksSayIn' : 'booksSayOut', { amount: money(p.amountMinor), acc, who: p.party, date: f.date(p.date) })}</p>
      </header>
      <div className="xm2p-two">
        <section className="bx-panel bx-pad" data-part="bxpayment.lines">
          <h2 className="bx-h3">{t('theEntry')}</h2>
          <table className="bx-table xm2p-table">
            <thead><tr><th scope="col">{t('account')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th></tr></thead>
            <tbody>{lines.map((l) => <tr key={l.a}><td>{l.a}</td><td className="bx-num">{l.dr ? money(l.dr) : ''}</td><td className="bx-num">{l.cr ? money(l.cr) : ''}</td></tr>)}</tbody>
            <tfoot><tr><td>{t('balanced')}</td><td className="bx-num">{money(p.amountMinor)}</td><td className="bx-num">{money(p.amountMinor)}</td></tr></tfoot>
          </table>
          <p className="bx-small bx-muted">{t('entryNote')}</p>
        </section>
        <section className="bx-panel bx-pad" data-part="bxpayment.side">
          <h2 className="bx-h3">{t('whatChanged')}</h2>
          {doc ? <div className="xm2p-flow">
            <div><span className="bx-kicker">{t('openBefore', { no: doc.number })}</span><b>{money(before)}</b></div>
            <span className="xm2p-op" aria-hidden="true">−</span>
            <div><span className="bx-kicker">{t('thisPays')}</span><b>{money(p.amountMinor)}</b></div>
            <span className="xm2p-op" aria-hidden="true">=</span>
            <div><span className="bx-kicker">{t('openAfter')}</span><b>{money(doc.openMinor)}</b></div>
          </div> : <p className="bx-muted bx-small">{t('noDoc')}</p>}
          <p className="bx-small">{doc && doc.openMinor === 0 ? t('docClosed', { no: doc.number }) : doc ? t('docStillOpen', { no: doc.number, amount: money(doc.openMinor) }) : null}</p>
          <p className="bx-small"><a href={p.partyTo} onClick={(e) => { e.preventDefault(); go(p.partyTo); }}>{t(inbound ? 'openCustomer' : 'openSupplier')}</a> · <a href={p.docTo} onClick={(e) => { e.preventDefault(); go(p.docTo); }}>{t('openDoc', { no: p.docNumber })}</a></p>
        </section>
      </div>
      <p className="bx-small bx-muted">{t('sampleNote')}</p>
    </div>
  );
}
