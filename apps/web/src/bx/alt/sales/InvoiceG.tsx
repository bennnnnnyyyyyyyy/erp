import { DateInput } from '../../../components/DateInput';
import { useState } from 'react';
import { Icon } from '../../icons';
import { money, useFmt } from '../../Shell';
import { Crumbs } from '../../ui';
import { type AltProps, useW } from '../kit';
import { allInvoices, daysTo, invTotal, itemName, Lnk, useSeller, useTn } from './shared';
import { Missing } from './Missing';
import { paidOn } from './facts';
import { SW } from './words';

// An invoice, version G: the invoice with the payment beside it (after Zoho Books' and QuickBooks' "Record payment" next to the
// invoice, and Dynamics 365's "preview posting" before posting: behaviour only). The left is the invoice as paper; the right is a
// payment form (amount, date, how, reference) that checks as you type, says what will be left, and shows the entry it will make in
// the books before you save. Saving keeps the payment on this page (the sample build has no payment call for these invoices yet).
type Method = 'bank' | 'cash' | 'cheque';
type Pay = { at: string; amount: number; method: Method; ref: string };
const METHOD_KEY: Record<Method, keyof typeof SW> = { bank: 'mBank', cash: 'mCash', cheque: 'mCheque' };
const ACCOUNT_KEY: Record<Method, keyof typeof SW> = { bank: 'accBank', cash: 'accCash', cheque: 'accCheques' };

export function InvoiceG({ d, id, go }: AltProps) {
  const { t, ar } = useW(SW);
  const tn = useTn();
  const f = useFmt();
  const seller = useSeller();
  const i = allInvoices(d).find((x) => x.id === id);
  const today = new Date().toISOString().slice(0, 10);
  const [pays, setPays] = useState<Pay[]>(() => (i && i.paidMinor > 0 ? [{ at: paidOn(i), amount: i.paidMinor, method: 'bank', ref: '' }] : []));
  const left0 = i ? invTotal(i) - pays.reduce((s, p) => s + p.amount, 0) : 0;
  const [amt, setAmt] = useState(() => (left0 / 100).toFixed(2));
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState<Method>('bank');
  const [ref, setRef] = useState('');
  const [done, setDone] = useState('');
  if (!i) return <Missing go={go} to="/bx/sales/invoices" list="invoices" />;
  const c = d.customers.find((x) => x.id === i.customerId);
  const total = invTotal(i);
  const paidSum = pays.reduce((s, p) => s + p.amount, 0);
  const left = total - paidSum;
  const minor = /^\d{1,9}(\.\d{0,2})?$/.test(amt) ? Math.round(Number(amt) * 100) : NaN;
  const err = Number.isNaN(minor) ? t('errAmount') : minor <= 0 ? t('errAmountZero') : minor > left ? t('errAmountOver', { amount: money(left) }) : !date ? t('errNeeded') : date > today ? t('errFuture') : method === 'cheque' && !ref.trim() ? t('errChequeNo') : '';
  const n = daysTo(i.due);
  const save = () => {
    if (err) return;
    setPays([...pays, { at: new Date(`${date}T12:00:00`).toISOString(), amount: minor, method, ref: ref.trim() }]);
    setDone(t('payKept', { amount: money(minor) }));
    const rest = left - minor; setAmt((rest / 100).toFixed(2)); setRef('');
  };

  return (
    <div className="bx-page bx-wide xsl-page xsl-ci">
      <header data-part="bxinvoice.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('invoices'), to: '/bx/sales/invoices' }, { label: i.number }]} />
        <div className="xsl-title">
          <h1 className="bx-h1">{i.number}</h1>
          {left <= 0 ? <span className="bx-badge bx-badge-ok">{t('pPaid')}</span> : paidSum ? <span className="bx-badge bx-badge-warn">{t('partPaid')}</span> : i.status === 'overdue' ? <span className="bx-badge bx-badge-bad">{tn('lateDays', -n)}</span> : <span className="bx-badge bx-badge-info">{tn('dueInDays', Math.max(0, n))}</span>}
        </div>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxinvoice.actions">
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/sendEmail')}><Icon name="send" size={16} />{t('sendByEmail')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(`/bx/sales/customers/${i.customerId}`)}><Icon name="user" size={16} />{c?.name}</button>
      </div>
      {done ? <p className="bx-note bx-note-ok" role="status">{done}</p> : null}
      <div className="xsl-payg">
        <article className="bx-panel xsl-paper2">
          <header className="xsl-paper2-head" data-part="bxinvoice.general">
            <div><p className="bx-kicker">{t('from')}</p><p><b>{seller}</b></p></div>
            <div><p className="bx-kicker">{t('billTo')}</p><p><b>{c?.name}</b></p><p className="bx-muted bx-small">{c?.address}</p></div>
            <div><p className="bx-kicker">{t('invoiceDate')}</p><p>{f.date(i.date)}</p><p className="bx-kicker xsl-mt">{t('dueOn')}</p><p>{f.date(i.due)}</p></div>
          </header>
          <div className="bx-tablewrap" data-part="bxinvoice.lines">
            <table className="bx-table">
              <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col" className="bx-num">{t('unitPrice')}</th><th scope="col" className="bx-num">{t('lineTotal')}</th></tr></thead>
              <tbody>{i.lines.map((l, k) => <tr key={k}><td>{itemName(d, l.itemId, ar)}</td><td className="bx-num">{l.qty}</td><td className="bx-num">{money(l.unitPriceMinor)}</td><td className="bx-num">{money(l.qty * l.unitPriceMinor)}</td></tr>)}</tbody>
            </table>
          </div>
          <dl className="bx-totals" data-part="bxinvoice.totals">
            <div><dt>{t('subtotal')}</dt><dd>{money(i.subMinor)}</dd></div>
            <div><dt>{t('vat14')}</dt><dd>{money(i.vatMinor)}</dd></div>
            <div><dt>{t('total')}</dt><dd>{money(total)}</dd></div>
            {pays.map((p, k) => <div key={k}><dt>{t('paymentOn', { date: f.short(p.at), how: t(METHOD_KEY[p.method]) })}</dt><dd>− {money(p.amount)}</dd></div>)}
            <div className="bx-totals-big"><dt>{t('leftToPay')}</dt><dd>{money(left)}</dd></div>
          </dl>
          <p className="bx-small bx-muted xsl-pad-h">{i.order ? <>{t('fromOrderLine')} <Lnk to={`/bx/sales/orders/${i.order.id}`} go={go}>{i.order.number}</Lnk></> : t('directInvoice')}</p>
        </article>
        <aside className="xsl-payside" data-part="bxinvoice.side">
          {left > 0 ? (
            <form className="bx-panel xsl-pad xsl-payform" data-part="bxinvoice.next" onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
              <h2 className="bx-h2"><Icon name="wallet" size={16} />{t('receivePayment')}</h2>
              <label className="bx-f"><span>{t('amountEgp')}</span><input inputMode="decimal" value={amt} maxLength={12} aria-invalid={!!err && err !== t('errNeeded')} onChange={(e) => { setDone(''); setAmt(e.target.value.replace(/[^\d.]/g, '')); }} /></label>
              <div className="xsl-quick"><button type="button" className="bx-link" onClick={() => setAmt((left / 100).toFixed(2))}>{t('payAll', { amount: money(left) })}</button><button type="button" className="bx-link" onClick={() => setAmt((Math.round(left / 2) / 100).toFixed(2))}>{t('payHalf')}</button></div>
              <label className="bx-f"><span>{t('paidOnL')}</span><DateInput value={date} max={today} onChange={(e) => setDate(e.target.value)} /></label>
              <fieldset className="xsl-radios"><legend>{t('howPaid')}</legend>{(['bank', 'cash', 'cheque'] as const).map((m) => <label key={m}><input type="radio" name="xsl-method" checked={method === m} onChange={() => setMethod(m)} />{t(METHOD_KEY[m])}</label>)}</fieldset>
              <label className="bx-f"><span>{method === 'cheque' ? t('chequeNo') : t('referenceOpt')}</span><input value={ref} maxLength={30} onChange={(e) => setRef(e.target.value)} /></label>
              {err ? <p className="bx-small bx-bad" role="alert"><Icon name="alert" size={12} /> {err}</p> : <p className="bx-small">{minor === left ? t('willBePaid') : t('willBeLeft', { amount: money(left - minor) })}</p>}
              <section className="xsl-posting" aria-label={t('postingPreview')}>
                <h3 className="bx-h3">{t('postingPreview')}</h3>
                <table className="bx-table xsl-posting-t">
                  <thead><tr><th scope="col">{t('account')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th></tr></thead>
                  <tbody>
                    <tr><td>{t(ACCOUNT_KEY[method])}</td><td className="bx-num">{err ? '—' : money(minor)}</td><td /></tr>
                    <tr><td>{t('accCustomers')}<span className="xsl-sub">{c?.name}</span></td><td /><td className="bx-num">{err ? '—' : money(minor)}</td></tr>
                  </tbody>
                </table>
              </section>
              <button type="submit" className="bx-btn bx-btn-yes" disabled={!!err}><Icon name="check" size={16} />{t('savePayment')}</button>
              <p className="bx-small bx-muted">{t('payStaysHere')}</p>
            </form>
          ) : (
            <section className="bx-panel xsl-pad" data-part="bxinvoice.next">
              <h2 className="bx-h2"><Icon name="check" size={16} />{t('fullyPaid')}</h2>
              <ul className="xsl-mini">{pays.map((p, k) => <li key={k}><span>{t(METHOD_KEY[p.method])}{p.ref ? ` · ${p.ref}` : ''}</span><span className="bx-muted">{f.date(p.at)}</span><b className="bx-num">{money(p.amount)}</b></li>)}</ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
