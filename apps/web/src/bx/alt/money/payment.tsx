import { useState } from 'react';
import { Icon } from '../../icons';
import { money } from '../../Shell';
import { type AltProps, useCompanyName } from '../kit';
import { useT } from '../../words';
import { SAMPLE } from '../../data';
import { useLiveMoney } from '../../live/money';
import { MoneyNote } from '../../live/MoneyNote';
import { Head, type M, methodWord, NotFound, SampleNote, Signed, To, useM } from './common';
import { accName, accountOfCode, allPayments, cleared, DAY, type Doc, docOf, type Payment, partyDocs } from './facts';

// A payment, three new versions:
// D: NetSuite-style payment application: which invoices or bills it pays, what is applied and what is left.
// E: Business Central-style "find entries": every ledger line this payment made, by ledger.
// F: Zoho Books-style receipt: the paper receipt (or payment advice) and its timeline.

const S = 'bxpayment';
const crumbsOf = (m: M, p: Payment) => [{ label: m.t('payments'), to: '/bx/money/payments' }, { label: p.number }];
const docWord = (m: M, p: Payment) => m.t(p.dir === 'in' ? 'invoice' : 'bill');
const statusWord = (m: M, x: Doc) => m.t(x.status === 'paid' ? 'stPaid' : x.status === 'overdue' ? 'stOverdue' : x.openMinor < x.totalMinor ? 'stPartPaid' : 'stOpen');
const statusTone = (x: Doc) => (x.status === 'paid' ? 'ok' : x.status === 'overdue' ? 'bad' : 'info');
const clearsOn = (p: Payment) => new Date(new Date(p.date).getTime() + (p.method === 'cheque' ? 15 : 2) * DAY).toISOString();

function usePayment(d: AltProps['d'], id: string | undefined) {
  const p = allPayments(d).find((x) => x.id === id);
  if (!p) return null;
  const doc = docOf(d, p);
  const acc = accountOfCode(d, p.accountCode);
  const applied = doc ? Math.min(doc.totalMinor, p.amountMinor) : 0;
  return { p, doc, acc, applied, left: p.amountMinor - applied, isBank: p.accountCode !== '1101' };
}

// ---------- D: payment application ----------
export function PaymentD({ d, id, go }: AltProps) {
  const m = useM();
  const [show, setShow] = useState<'all' | 'applied'>('all');
  const x = usePayment(d, id);
  if (!x) return <NotFound m={m} go={go} to="/bx/money/payments" />;
  const { p, doc, acc, applied, left, isBank } = x;
  const docs = partyDocs(d, p);
  const rows = show === 'applied' ? docs.filter((k) => k.id === doc?.id) : docs;
  const open = docs.filter((k) => k.status !== 'paid');
  // What is still owed is the sum of the open documents shown beside it, so the two always agree.
  const owes = { balance: open.reduce((s, k) => s + k.openMinor, 0), late: open.filter((k) => k.status === 'overdue').reduce((s, k) => s + k.openMinor, 0) };
  return (
    <div className="bx-page bx-wide xy-page">
      <Head m={m} go={go} screen={S} crumbs={crumbsOf(m, p)} kicker={m.t(p.dir === 'in' ? 'customerPayment' : 'supplierPayment')} title={`${p.number} · ${p.party}`}
        actions={<>
          {doc ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => go(doc.to)}><Icon name="file" size={16} />{m.t('openDocN', { n: doc.number })}</button> : null}
          <button type="button" className="bx-btn" onClick={() => go(p.partyTo)}><Icon name="user" size={16} />{m.t(p.dir === 'in' ? 'openCustomer' : 'openSupplier')}</button>
        </>} />
      <p className={`bx-note ${left ? 'bx-note-bad' : 'bx-note-ok'} xy-next`} data-part={`${S}.next`}>
        <span aria-hidden="true">{left ? '!' : '✓'}</span>
        {left ? m.t('leftToApplyNote', { amt: money(left) }) : m.t('fullyAppliedNote', { doc: doc?.number ?? p.docNumber })}
        {isBank ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/reconcile')}>{m.t('matchBank')}</button> : null}
      </p>
      <div className="xy-rec">
        <div className="xy-rec-main">
          <section className="bx-panel xy-pad" data-part={`${S}.general`} aria-labelledby="xy-pd-gen">
            <h2 className="bx-h2" id="xy-pd-gen">{m.t('general')}</h2>
            <dl className="xy-dl">
              <div><dt>{m.t(p.dir === 'in' ? 'receivedFrom' : 'paidTo')}</dt><dd><To go={go} to={p.partyTo}>{p.party}</To></dd></div>
              <div><dt>{m.t('amount')}</dt><dd className="bx-num xy-big">{money(p.amountMinor)}</dd></div>
              <div><dt>{m.t('date')}</dt><dd>{m.f.date(p.date)}</dd></div>
              <div><dt>{m.t('method')}</dt><dd>{methodWord(m, p)}</dd></div>
              <div><dt>{m.t('account')}</dt><dd>{acc ? <To go={go} to={`/bx/money/bank/${acc.accountId}`}>{p.accountCode} · {accName(acc, p.accountCode, m.ar)}</To> : p.accountCode}</dd></div>
            </dl>
          </section>
          <section className="bx-panel" data-part={`${S}.lines`} aria-labelledby="xy-pd-apply">
            <header className="bx-panel-head">
              <h2 className="bx-h2" id="xy-pd-apply">{m.t(p.dir === 'in' ? 'applyInvoices' : 'applyBills')}</h2>
              <div className="bx-seg" role="group" aria-label={m.t('show')}>
                <button type="button" aria-pressed={show === 'all'} onClick={() => setShow('all')}>{m.t('allOfParty', { n: docs.length })}</button>
                <button type="button" aria-pressed={show === 'applied'} onClick={() => setShow('applied')}>{m.t('onlyApplied')}</button>
              </div>
            </header>
            <div className="bx-tablewrap">
              <table className="bx-table">
                <thead><tr><th scope="col">{docWord(m, p)}</th><th scope="col">{m.t('dueOn')}</th><th scope="col">{m.t('status')}</th><th scope="col" className="bx-num">{m.t('docTotal')}</th><th scope="col" className="bx-num">{m.t('stillOpen')}</th><th scope="col" className="bx-num">{m.t('paidByThis')}</th></tr></thead>
                <tbody>{rows.map((k) => {
                  const mine = k.id === doc?.id;
                  return (
                    <tr key={k.id} className={mine ? 'xy-picked' : undefined}>
                      <td className="xy-nowrap">{mine ? <span className="xy-tick"><Icon name="check" size={14} /><span className="bx-sr">{m.t('applied')}</span></span> : null}<To go={go} to={k.to}>{k.number}</To></td><td className="xy-nowrap">{m.f.date(k.due)}</td>
                      <td><span className={`bx-badge bx-badge-${statusTone(k)}`}>{statusWord(m, k)}</span></td>
                      <td className="bx-num">{money(k.totalMinor)}</td><td className="bx-num">{k.status === 'paid' ? '—' : money(k.openMinor)}</td><td className="bx-num">{mine ? <b>{money(applied)}</b> : '—'}</td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          </section>
          <section className="xy-totals" data-part={`${S}.totals`} aria-label={m.t('totals')}>
            <div><span>{m.t('amount')}</span><b className="bx-num">{money(p.amountMinor)}</b></div>
            <div><span>{m.t('applied')}</span><b className="bx-num">{money(applied)}</b></div>
            <div className={left ? 'xy-warnbox' : undefined}><span>{m.t('leftToApply')}</span><b className="bx-num">{money(left)}</b><small>{left ? m.t('notApplied') : m.t('fullyApplied')}</small></div>
          </section>
        </div>
        <aside className="xy-rec-side" data-part={`${S}.side`}>
          <section className="bx-panel xy-pad">
            <h2 className="bx-h3">{m.t(p.dir === 'in' ? 'customerOwes' : 'weOwe')}</h2>
            <p className="xy-big bx-num">{money(owes.balance)}</p>
            {owes.late ? <p className="bx-bad bx-small"><span aria-hidden="true">! </span>{m.t('lateAmt', { amt: money(owes.late) })}</p> : <p className="bx-muted bx-small">{m.t('nothingLate')}</p>}
          </section>
          <section className="bx-panel xy-pad">
            <h2 className="bx-h3">{m.t('stillOpenDocs', { n: open.length })}</h2>
            {open.length ? <ul className="xy-mini">{open.map((k) => <li key={k.id}><To go={go} to={k.to}>{k.number}</To><span className="bx-num">{money(k.openMinor)}</span></li>)}</ul> : <p className="bx-muted bx-small">{m.t('noOpenDocs')}</p>}
            <p className="bx-muted bx-small">{m.t('nextPaymentHint')}</p>
          </section>
        </aside>
      </div>
      <SampleNote m={m} />
    </div>
  );
}

// ---------- E: find entries ----------
type Ledger = 'gl' | 'party' | 'bank' | 'apply' | 'vat';
export function PaymentE({ d, id, go }: AltProps) {
  const m = useM();
  const [led, setLed] = useState<Ledger>('gl');
  const x = usePayment(d, id);
  if (!x) return <NotFound m={m} go={go} to="/bx/money/payments" />;
  const { p, doc, acc, applied, left, isBank } = x;
  const bankAcc = `${p.accountCode} · ${accName(acc, p.accountCode, m.ar)}`;
  const gl = p.dir === 'in'
    ? [{ code: p.accountCode, name: bankAcc, dr: p.amountMinor, cr: 0 }, { code: '1201', name: `1201 · ${accName(accountOfCode(d, '1201'), '1201', m.ar)}`, dr: 0, cr: p.amountMinor }]
    : [{ code: '2101', name: `2101 · ${accName(accountOfCode(d, '2101'), '2101', m.ar)}`, dr: p.amountMinor, cr: 0 }, { code: p.accountCode, name: bankAcc, dr: 0, cr: p.amountMinor }];
  const sign = p.dir === 'in' ? 1 : -1;
  const party = [
    ...(doc ? [{ k: 'doc', date: doc.date, type: docWord(m, p), no: doc.number, amt: sign * doc.totalMinor, rest: doc.totalMinor - applied }] : []),
    { k: 'pay', date: p.date, type: m.t('payment'), no: p.number, amt: -sign * p.amountMinor, rest: -sign * left },
  ];
  const onStatement = cleared(p);
  const tiles: { k: Ledger; label: string; n: number }[] = [
    { k: 'gl', label: m.t('ledgerGl'), n: gl.length },
    { k: 'party', label: m.t(p.dir === 'in' ? 'ledgerCustomer' : 'ledgerSupplier'), n: party.length },
    { k: 'bank', label: m.t(isBank ? 'ledgerBank' : 'ledgerCash'), n: 1 },
    { k: 'apply', label: m.t('ledgerApply'), n: doc ? 1 : 0 },
    { k: 'vat', label: m.t('ledgerVat'), n: 0 },
  ];
  return (
    <div className="bx-page bx-wide xy-page">
      <Head m={m} go={go} screen={S} crumbs={crumbsOf(m, p)} kicker={m.t('findEntries')} title={`${p.number} · ${p.party}`} sub={m.t('findEntriesSub')}
        actions={<>
          {doc ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => go(doc.to)}><Icon name="file" size={16} />{m.t('openDocN', { n: doc.number })}</button> : null}
          {isBank ? <button type="button" className="bx-btn" onClick={() => go('/bx/soon/reconcile')}><Icon name="check" size={16} />{m.t('matchBank')}</button> : null}
        </>} />
      <dl className="xy-strip xy-dlstrip" data-part={`${S}.general`}>
        <div><dt>{m.t('docNo')}</dt><dd>{p.number}</dd></div>
        <div><dt>{m.t('postingDate')}</dt><dd>{m.f.date(p.date)}</dd></div>
        <div><dt>{m.t('amount')}</dt><dd className="bx-num"><Signed m={m} minor={sign * p.amountMinor} /></dd></div>
        <div><dt>{m.t('method')}</dt><dd>{methodWord(m, p)}</dd></div>
        <div><dt>{m.t('forDoc')}</dt><dd>{doc ? <To go={go} to={doc.to}>{doc.number}</To> : p.docNumber}</dd></div>
      </dl>
      <p className="xy-next-line bx-small" data-part={`${S}.next`}>
        <span className={`bx-badge bx-badge-${onStatement ? 'ok' : 'warn'}`}>{m.t(isBank ? (onStatement ? 'onStatement' : 'notOnStatement') : 'inCashBox')}</span>
        <span className="bx-muted">{isBank ? (onStatement ? m.t('clearedHint') : m.t('waitHint', { date: m.f.date(clearsOn(p)) })) : m.t('cashHint')}</span>
      </p>
      <div className="xy-ledgers" role="tablist" aria-label={m.t('findEntries')} data-part={`${S}.side`}>
        {tiles.map((tl) => (
          <button key={tl.k} type="button" role="tab" aria-selected={led === tl.k} className="xy-ledger" onClick={() => setLed(tl.k)}>
            <b className="bx-num">{tl.n}</b><span>{tl.label}</span>
          </button>
        ))}
      </div>
      <section className="bx-panel bx-tablewrap" role="tabpanel" aria-label={tiles.find((tl) => tl.k === led)?.label} data-part={`${S}.lines`}>
        {led === 'gl' ? (
          <table className="bx-table">
            <thead><tr><th scope="col">{m.t('postingDate')}</th><th scope="col">{m.t('account')}</th><th scope="col">{m.t('description')}</th><th scope="col" className="bx-num">{m.t('debit')}</th><th scope="col" className="bx-num">{m.t('credit')}</th></tr></thead>
            <tbody>{gl.map((l) => <tr key={l.code}><td>{m.f.date(p.date)}</td><td>{l.name}</td><td className="bx-muted">{m.t(p.dir === 'in' ? 'descIn' : 'descOut', { n: p.party })}</td><td className="bx-num">{l.dr ? money(l.dr) : ''}</td><td className="bx-num">{l.cr ? money(l.cr) : ''}</td></tr>)}</tbody>
            <tfoot><tr><td colSpan={3}>{m.t('total')} <span className="bx-muted">· {m.t('balancedYes')}</span></td><td className="bx-num">{money(p.amountMinor)}</td><td className="bx-num">{money(p.amountMinor)}</td></tr></tfoot>
          </table>
        ) : led === 'party' ? (
          <table className="bx-table">
            <thead><tr><th scope="col">{m.t('date')}</th><th scope="col">{m.t('type')}</th><th scope="col">{m.t('docNo')}</th><th scope="col" className="bx-num">{m.t('amount')}</th><th scope="col" className="bx-num">{m.t('remaining')}</th><th scope="col">{m.t('open')}</th></tr></thead>
            <tbody>{party.map((l) => <tr key={l.k}><td>{m.f.date(l.date)}</td><td>{l.type}</td><td>{l.no}</td><td className="bx-num">{money(l.amt)}</td><td className="bx-num">{money(l.rest)}</td><td>{l.rest ? m.t('yes') : m.t('noClosed')}</td></tr>)}</tbody>
          </table>
        ) : led === 'bank' ? (
          <table className="bx-table">
            <thead><tr><th scope="col">{m.t('postingDate')}</th><th scope="col">{m.t('account')}</th><th scope="col">{m.t('description')}</th><th scope="col" className="bx-num">{m.t('amount')}</th><th scope="col">{m.t('statement')}</th></tr></thead>
            <tbody><tr><td>{m.f.date(p.date)}</td><td>{acc ? <To go={go} to={`/bx/money/bank/${acc.accountId}`}>{bankAcc}</To> : bankAcc}</td><td>{p.party} · {p.docNumber}</td><td className="bx-num"><Signed m={m} minor={sign * p.amountMinor} /></td><td>{isBank ? (onStatement ? <span className="xy-tick"><Icon name="check" size={14} />{m.t('onStatement')}</span> : m.t('notOnStatement')) : '—'}</td></tr></tbody>
          </table>
        ) : led === 'apply' ? (
          doc ? (
            <table className="bx-table">
              <thead><tr><th scope="col">{m.t('payment')}</th><th scope="col">{docWord(m, p)}</th><th scope="col">{m.t('date')}</th><th scope="col" className="bx-num">{m.t('applied')}</th></tr></thead>
              <tbody><tr><td>{p.number}</td><td><To go={go} to={doc.to}>{doc.number}</To></td><td>{m.f.date(p.date)}</td><td className="bx-num">{money(applied)}</td></tr></tbody>
            </table>
          ) : <p className="bx-muted xy-pad">{m.t('noneFound')}</p>
        ) : <p className="bx-muted xy-pad">{m.t('noVatOnPayment')}</p>}
      </section>
      <SampleNote m={m} />
    </div>
  );
}

// ---------- F: the receipt ----------
export function PaymentF({ d, id, go }: AltProps) {
  const m = useM();
  const { t: tt } = useT();
  const company = useCompanyName() || tt('sampleCompany');
  const live = useLiveMoney();
  const x = usePayment(d, id);
  if (!x) return !SAMPLE && live.state !== 'ready' ? <div className="bx-page"><MoneyNote /></div> : <NotFound m={m} go={go} to="/bx/money/payments" />;
  const { p, doc, acc, applied } = x;
  // The bank step uses the sample clearing rule (a cheque in 15 days, a transfer in 2): sample build only.
  const isBank = SAMPLE && x.isBank;
  const onStatement = cleared(p);
  const steps = [
    ...(doc ? [{ k: 'issued', at: doc.date, text: m.t(p.dir === 'in' ? 'tlInvoiced' : 'tlBilled', { n: doc.number }), done: true }, { k: 'due', at: doc.due, text: m.t('tlDue'), done: new Date(doc.due).getTime() <= Date.now() }] : []),
    { k: 'paid', at: p.date, text: m.t(p.dir === 'in' ? 'tlReceived' : 'tlPaid', { amt: money(p.amountMinor) }), done: true },
    ...(isBank ? [{ k: 'bank', at: clearsOn(p), text: m.t(onStatement ? 'tlOnStatement' : 'tlExpected'), done: onStatement }] : []),
  ].sort((a, b) => a.at.localeCompare(b.at));
  return (
    <div className="bx-page bx-wide xy-page">
      <Head m={m} go={go} screen={S} crumbs={crumbsOf(m, p)} kicker={m.t(p.dir === 'in' ? 'receipt' : 'advice')} title={`${p.number} · ${p.party}`}
        actions={<>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => window.print()}><Icon name="print" size={16} />{m.t('print')}</button>
          {doc ? <button type="button" className="bx-btn" onClick={() => go(doc.to)}><Icon name="file" size={16} />{m.t('openDocN', { n: doc.number })}</button> : null}
          {p.partyTo ? <button type="button" className="bx-btn" onClick={() => go(p.partyTo)}><Icon name="user" size={16} />{m.t(p.dir === 'in' ? 'openCustomer' : 'openSupplier')}</button> : null}
        </>} />
      <div className="xy-rec">
        <article className="xy-paper" data-part={`${S}.general`} aria-labelledby="xy-pf-title">
          <header className="xy-paper-head">
            <div><p className="xy-paper-co">{company}</p></div>
            <div className="xy-paper-no"><h2 className="bx-h2" id="xy-pf-title">{m.t(p.dir === 'in' ? 'receipt' : 'advice')}</h2><p className="bx-muted">{p.number} · {m.f.date(p.date)}</p></div>
          </header>
          <div className="xy-paper-amt">
            <span className="bx-muted">{m.t(p.dir === 'in' ? 'amountReceived' : 'amountPaid')}</span>
            <b className="bx-num">{money(p.amountMinor)}</b>
          </div>
          <dl className="xy-dl xy-dl-2">
            <div><dt>{m.t(p.dir === 'in' ? 'receivedFrom' : 'paidTo')}</dt><dd>{p.party}</dd></div>
            <div><dt>{m.t('method')}</dt><dd>{methodWord(m, p)}</dd></div>
            {p.accountCode ? <div><dt>{m.t('account')}</dt><dd>{p.accountCode} · {accName(acc, p.accountCode, m.ar)}</dd></div> : null}
            <div><dt>{m.t('date')}</dt><dd>{m.f.date(p.date)}</dd></div>
          </dl>
          <div className="bx-tablewrap" data-part={`${S}.lines`}>
            <table className="bx-table">
              <thead><tr><th scope="col">{docWord(m, p)}</th><th scope="col">{m.t('date')}</th><th scope="col" className="bx-num">{m.t('docTotal')}</th><th scope="col" className="bx-num">{m.t('paidNow')}</th></tr></thead>
              <tbody>{doc ? <tr><td>{doc.number}</td><td>{m.f.date(doc.date)}</td><td className="bx-num">{money(doc.totalMinor)}</td><td className="bx-num">{money(applied)}</td></tr> : <tr><td colSpan={4} className="bx-muted">{p.docNumber}</td></tr>}</tbody>
              <tfoot data-part={`${S}.totals`}><tr><td colSpan={3}>{m.t('total')}</td><td className="bx-num">{money(p.amountMinor)}</td></tr></tfoot>
            </table>
          </div>
          <p className="bx-muted bx-small xy-paper-foot">{m.t(p.dir === 'in' ? 'thanks' : 'adviceFoot')}</p>
        </article>
        <aside className="xy-rec-side" data-part={`${S}.side`}>
          <section className="bx-panel xy-pad" data-part={`${S}.next`}>
            <h2 className="bx-h3">{m.t('timeline')}</h2>
            <ol className="xy-tl">
              {steps.map((s) => (
                <li key={s.k} className={s.done ? 'done' : 'wait'}>
                  <span className="xy-tl-dot" aria-hidden="true">{s.done ? '✓' : '○'}</span>
                  <span><b>{s.text}</b><small className="bx-muted">{m.f.date(s.at)} · {s.done ? m.t('done') : m.t('waiting')}</small></span>
                </li>
              ))}
            </ol>
            {isBank && !onStatement ? <button type="button" className="bx-btn" onClick={() => go('/bx/soon/reconcile')}>{m.t('matchBank')}</button> : null}
          </section>
        </aside>
      </div>
      {SAMPLE ? <SampleNote m={m} /> : null}
    </div>
  );
}
