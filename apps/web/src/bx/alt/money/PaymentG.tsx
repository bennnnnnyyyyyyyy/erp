import { useState } from 'react';
import { Icon } from '../../icons';
import { money } from '../../Shell';
import type { AltProps } from '../kit';
import { useCompanyName } from '../kit';
import { accName, accountOfCode, allPayments, cleared, daysAgo, docOf, partyDocs } from './facts';
import { Amt, Cleared, Kv, PCrumbs, useP } from './m2pshared';

// Payment, version G: Ben's pick F, pushed further. The receipt (or the payment slip for money out) stays the centre; under it, what
// the payment settles and what is still open with the same customer or supplier; beside it, the bank step done in place: the
// statement line this payment should match (sample: the bank sends no statement), with "Match" that says what it would do and saves
// nothing. Cash says it never goes to the bank. Crumbs start at Home.

export function PaymentG({ d, id, go }: AltProps) {
  const { t, ar, f } = useP();
  const company = useCompanyName();
  const [matched, setMatched] = useState(false);
  const p = allPayments(d).find((x) => x.id === id);
  if (!p) return <div className="bx-page"><p className="bx-empty">{t('notFound')}</p><button type="button" className="bx-btn" onClick={() => go('/bx/money/payments')}>{t('backToPayments')}</button></div>;
  const doc = docOf(d, p);
  const others = partyDocs(d, p).filter((x) => x.openMinor > 0 && x.id !== doc?.id);
  const acc = accName(accountOfCode(d, p.accountCode), p.accountCode, ar);
  const inbound = p.dir === 'in';
  const clearDays = p.method === 'cheque' ? 15 : 2;
  const clearOn = new Date(new Date(p.date).getTime() + clearDays * 86_400_000).toISOString();

  return (
    <div className="bx-page bx-wide xm2p-page">
      <header data-part="bxpayment.title">
        <PCrumbs go={go} items={[{ label: t('payments'), to: '/bx/money/payments' }, { label: p.number }]} />
        <div className="xm2p-head"><h1 className="bx-h1">{p.number} · {p.party}</h1>
          <div className="xm2p-acts" data-part="bxpayment.actions">
            <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t(inbound ? 'printReceipt' : 'printSlip')}</button>
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(p.docTo)}><Icon name="file" size={16} />{t('openDoc', { no: p.docNumber })}</button>
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(p.partyTo)}><Icon name="user" size={16} />{t(inbound ? 'openCustomer' : 'openSupplier')}</button>
          </div></div>
      </header>
      <div className="xm2p-grid">
        <div className="xm2p-main">
          <article className="bx-panel xm2p-receipt" data-part="bxpayment.general">
            <header className="xm2p-r-head"><b>{company}</b><span>{t(inbound ? 'receipt' : 'slip')} · {p.number} · {f.date(p.date)}</span></header>
            <div className="xm2p-r-amt"><span className="bx-kicker">{t(inbound ? 'amountReceived' : 'amountPaid')}</span><Amt minor={inbound ? p.amountMinor : -p.amountMinor} strong /></div>
            <dl className="xm2p-kvs">
              <Kv k={t(inbound ? 'from' : 'to')} v={p.party} />
              <Kv k={t('method')} v={t(p.method === 'bank' ? 'mBank' : p.method === 'cash' ? 'mCash' : 'mCheque')} />
              <Kv k={t('account')} v={`${p.accountCode} · ${acc}`} />
              <Kv k={t('date')} v={f.date(p.date)} />
            </dl>
          </article>
          <section className="bx-panel bx-pad" data-part="bxpayment.lines">
            <h2 className="bx-h3">{t('settles')}</h2>
            {doc ? (
              <table className="bx-table xm2p-table">
                <thead><tr><th scope="col">{t('document')}</th><th scope="col">{t('date')}</th><th scope="col" className="bx-num">{t('docTotal')}</th><th scope="col" className="bx-num">{t('thisPays')}</th><th scope="col" className="bx-num">{t('stillOpen')}</th></tr></thead>
                <tbody><tr><td><a href={doc.to} onClick={(e) => { e.preventDefault(); go(doc.to); }}>{doc.number}</a></td><td>{f.date(doc.date)}</td><td className="bx-num">{money(doc.totalMinor)}</td><td className="bx-num"><b>{money(p.amountMinor)}</b></td><td className="bx-num">{doc.openMinor ? money(doc.openMinor) : <span className="xm2p-ok">{t('paidInFull')}</span>}</td></tr></tbody>
              </table>
            ) : <p className="bx-muted bx-small">{t('noDoc')}</p>}
            {others.length ? <>
              <p className="bx-kicker xm2p-gap">{t(inbound ? 'theyStillOwe' : 'weStillOweThem')}</p>
              <ul className="xm2p-list">{others.map((x) => <li key={x.id}><a href={x.to} onClick={(e) => { e.preventDefault(); go(x.to); }}>{x.number}</a><span className={x.status === 'overdue' ? 'bx-bad' : 'bx-muted'}>{t(x.status === 'overdue' ? 'lateWord' : 'dueOn', { date: f.short(x.due) })}</span><span className="bx-num">{money(x.openMinor)}</span></li>)}</ul>
            </> : <p className="bx-small bx-muted xm2p-gap">{t('nothingElseOpen')}</p>}
          </section>
        </div>
        <aside className="bx-panel bx-pad xm2p-match" data-part="bxpayment.side">
          <h2 className="bx-h3">{t('bankStep')}</h2>
          {p.method === 'cash' ? <p className="bx-small">{t('cashSay')}</p> : <>
            <p className="bx-small"><Cleared p={p} /></p>
            <p className="bx-small">{cleared(p) ? t('statementLine', { date: f.date(clearOn), amount: money(p.amountMinor), ref: p.number }) : t('expectedOn', { date: f.date(clearOn), n: Math.max(0, clearDays - daysAgo(p.date)) })}</p>
            {cleared(p) ? (matched
              ? <p className="bx-note bx-note-info" role="status">{t('matchSample')}</p>
              : <button type="button" className="bx-btn bx-btn-yes" onClick={() => setMatched(true)}><Icon name="check" size={16} />{t('match')}</button>) : null}
          </>}
          <p className="bx-small bx-muted">{t('bankRule')}</p>
        </aside>
      </div>
      <p className="bx-small bx-muted">{t('sampleNote')}</p>
    </div>
  );
}
