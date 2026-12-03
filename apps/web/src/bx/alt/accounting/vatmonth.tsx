import type { VatMonth, VatSummary } from '@erp/shared';
import { type ReactNode, useState } from 'react';
import { type Data, errText } from '../../data';
import { Icon } from '../../icons';
import { type Go, money, useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { accName, Badge, carry, closeVatMonth, confirmClose, daysTo, Head, Missing, monthLong, type Tr, useA, useVatMonth, useVatSummary, VSTEP, vatStep, type WKey } from './shared';

// A VAT month (bxvatmonth), three new versions:
// D: The month laid out in the order of the Egyptian monthly VAT return (form 10): sales, purchases, then the tax and what to pay.
//    Dynamics 365's Egypt VAT declaration prints the same form (seen in our teardown).
// E: Dynamics 365's Egypt "sales VAT book" and "purchase VAT book": every document of the month, and a check against the ledger.
// F: Odoo's tax closing as a checklist: month ended, documents match, closing entry, approval, payment; with the closing entry shown.

const trail = (t: Tr, label: string) => [{ label: t('accounting'), to: '/bx/acc/entries' }, { label: t('vatMonths'), to: '/bx/acc/vat' }, { label }];
function useMonth(d: Data, id: string | undefined, reload: () => void) {
  const month = id ?? '';
  const { v, err } = useVatMonth(d, month);
  const { s, err: sErr } = useVatSummary(month);
  const { t } = useA();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const close = async (label: string) => {
    if (!confirmClose(t('closeAsk', { month: label }))) return;
    setBusy(true); setMsg(null);
    try { await closeVatMonth(month); setMsg({ ok: true, text: t('closedMsg', { month: label }) }); reload(); } catch (x) { setMsg({ ok: false, text: t('failed', { why: errText(x) }) }); } finally { setBusy(false); }
  };
  const c = carry(d.vatMonths).get(month) ?? (v ? { creditIn: 0, toPay: Math.max(0, v.ledgerDueMinor), creditOut: Math.max(0, -v.ledgerDueMinor) } : null);
  return { v, err, s, sErr, busy, msg, close, c };
}
function Waiting({ go, err }: { go: Go; err: string | null }) {
  const { t } = useA();
  return err ? <Missing go={go} back="/bx/acc/vat" backLabel={t('backToVat')} text={t('vatMissing')} /> : <div className="bx-page"><p className="bx-muted">{t('loading')}</p></div>;
}
const Msg = ({ msg }: { msg: { ok: boolean; text: string } | null }) => (msg ? <p className={`bx-note ${msg.ok ? 'bx-note-ok' : 'bx-note-bad'}`} role="status">{msg.ok ? '✓ ' : '✗ '}{msg.text}</p> : null);
const WARN: Record<VatSummary['warnings'][number], WKey> = { not_registered: 'wNotRegistered', before_vat_from: 'wBeforeVat', partial_deduction: 'wPartial', other_currency: 'wOtherCur', excludes_supplier_credit_notes: 'wSupplierNotes' };
const SALE_KIND: Record<string, WKey> = { taxable: 'skTaxable', zero_rated: 'skZero', exempt: 'skExempt' };
const BUY_KIND: Record<string, WKey> = { local: 'bkLocal', capital: 'bkCapital', import: 'bkImport' };
const DOC: Record<string, WKey> = { customer_invoice: 'dCustInv', sales_note: 'dSalesNote', supplier_invoice: 'dSuppInv', expense: 'dExpense' };
function Actions({ v, busy, close, go, ar, part }: { v: VatMonth; busy: boolean; close: (l: string) => Promise<void>; go: Go; ar: boolean; part: string }) {
  const { t } = useA();
  const s = vatStep(v);
  return (
    <div className="xa-acts" data-part={part}>
      {s === 'file' && !v.period ? <button type="button" className="bx-btn bx-btn-primary" disabled={busy} onClick={() => void close(monthLong(v.month, ar))}>{t('closeMonth')}</button> : null}
      {s === 'pay' ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('pay')}</button> : null}
      <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
    </div>
  );
}

// ------------------------------------------------------------------ D: laid out like the monthly return
export function VatMonthD({ d, id, go, reload }: AltProps) {
  const { t, ar } = useA();
  const f = useFmt();
  const { v, err, s, sErr, busy, msg, close, c } = useMonth(d, id, reload);
  if (!v || !c) return <Waiting go={go} err={err} />;
  const st = vatStep(v);
  let n = 0;
  const no = () => ++n;
  const sale = (k: string) => s?.sales.filter((x) => x.kind === k) ?? [];
  const buy = (k: string) => s?.purchases.find((x) => x.kind === k);
  const out = s?.outputTaxMinor ?? v.ledgerOutputMinor;
  const inp = s?.inputTaxMinor ?? v.ledgerInputMinor;
  const due = out - inp;
  return (
    <div className="bx-page xa-page">
      <Head part="bxvatmonth.title" go={go} trail={trail(t, monthLong(v.month, ar))} kicker={t('vatReturnFor')} title={monthLong(v.month, ar)}>
        <Actions v={v} busy={busy} close={close} go={go} ar={ar} part="bxvatmonth.actions" />
      </Head>
      <p className="xa-chips" data-part="bxvatmonth.next"><Badge tone={VSTEP[st][1]}>{t(VSTEP[st][0])}</Badge><span className="bx-small">{st === 'open' ? t('closesOn', { date: f.date(v.end) }) : t('returnByDate', { date: f.date(v.returnDueOn) })}</span></p>
      <Msg msg={msg} />
      {s?.warnings.length ? <ul className="bx-note bx-note-info xa-warns" data-part="bxvatmonth.side">{s.warnings.map((w) => <li key={w}>! {t(WARN[w])}</li>)}</ul> : null}
      <article className="bx-panel xa-paper xa-form10">
        <header className="xa-paper-head">
          <div><p className="bx-kicker">{t('form10')}</p><h2 className="bx-h2">{t('taxPeriod')}: {f.date(`${v.month}-01`)} – {f.date(v.end)}</h2></div>
          <p className="bx-small bx-muted">{t('currency')}: {v.currency}</p>
        </header>
        {!s ? <p className="bx-muted xa-pad">{sErr ? t('failed', { why: sErr }) : t('loading')}</p> : (
          <div data-part="bxvatmonth.lines">
            <h3 className="xa-form-sec">{t('partSales')}</h3>
            <table className="bx-table xa-dense">
              <thead><tr><th scope="col" className="xa-lno">{t('lineNo')}</th><th scope="col">{t('description')}</th><th scope="col" className="bx-num">{t('valueNet')}</th><th scope="col" className="bx-num">{t('taxWord')}</th></tr></thead>
              <tbody>
                {(['taxable', 'zero_rated', 'exempt'] as const).map((k) => { const rs = sale(k); const show = rs.length ? rs : [null]; return show.map((r, j) => (
                  <tr key={`${k}${j}`}><td className="xa-lno">{no()}</td><td>{t(SALE_KIND[k]!)}{r && k === 'taxable' ? ` ${r.rate}%` : ''}{r && (r.notesNetMinor || r.notesTaxMinor) ? <span className="bx-small bx-muted"> · {t('afterNotes')}</span> : null}</td><td className="bx-num">{whole(r?.netMinor ?? 0)}</td><td className="bx-num">{k === 'taxable' ? whole(r?.taxMinor ?? 0) : '—'}</td></tr>
                )); })}
              </tbody>
            </table>
            <h3 className="xa-form-sec">{t('partBuys')}</h3>
            <table className="bx-table xa-dense">
              <thead><tr><th scope="col" className="xa-lno">{t('lineNo')}</th><th scope="col">{t('description')}</th><th scope="col" className="bx-num">{t('valueNet')}</th><th scope="col" className="bx-num">{t('deductible')}</th><th scope="col" className="bx-num">{t('notDeductible')}</th></tr></thead>
              <tbody>
                {(['local', 'import', 'capital'] as const).map((k) => { const r = buy(k); return <tr key={k}><td className="xa-lno">{no()}</td><td>{t(BUY_KIND[k]!)}</td><td className="bx-num">{whole(r?.netMinor ?? 0)}</td><td className="bx-num">{whole(r?.deductibleTaxMinor ?? 0)}</td><td className="bx-num">{whole(r?.nonDeductibleTaxMinor ?? 0)}</td></tr>; })}
              </tbody>
            </table>
          </div>
        )}
        <h3 className="xa-form-sec">{t('partTax')}</h3>
        <table className="bx-table xa-dense" data-part="bxvatmonth.totals">
          <tbody>
            <tr><td className="xa-lno">{no()}</td><td>{t('taxOnSales')}</td><td className="bx-num">{whole(out)}</td></tr>
            <tr><td className="xa-lno">{no()}</td><td>{t('taxOnBuysDed')}</td><td className="bx-num">− {whole(inp)}</td></tr>
            <tr><td className="xa-lno">{no()}</td><td>{due >= 0 ? t('taxForMonth') : t('creditForMonth')}</td><td className="bx-num">{whole(Math.abs(due))}</td></tr>
            <tr><td className="xa-lno">{no()}</td><td>{t('creditEarlier')}</td><td className="bx-num">− {whole(c.creditIn)}</td></tr>
            <tr className="xa-form-final"><td className="xa-lno">{no()}</td><td><b>{c.toPay > 0 ? t('netToPay') : t('creditCarried')}</b></td><td className="bx-num"><b>{whole(c.toPay > 0 ? c.toPay : c.creditOut)}</b></td></tr>
          </tbody>
        </table>
        {v.differenceMinor ? <p className="bx-note bx-note-bad">✗ {t('diffWarn', { amount: whole(v.differenceMinor) })}</p> : null}
        <p className="bx-small bx-muted xa-pad" data-part="bxvatmonth.general">{t('form10Note')}</p>
      </article>
    </div>
  );
}

// ------------------------------------------------------------------ E: the sales and purchase VAT books
export function VatMonthE({ d, id, go, reload }: AltProps) {
  const { t, ar } = useA();
  const f = useFmt();
  const { v, err, s, sErr, busy, msg, close } = useMonth(d, id, reload);
  const [side, setSide] = useState<'sales' | 'purchases'>('sales');
  const [q, setQ] = useState('');
  if (!v) return <Waiting go={go} err={err} />;
  const docs = (s?.documents ?? []).filter((x) => x.side === side && (!q || x.number.toLowerCase().includes(q.trim().toLowerCase())));
  const all = (s?.documents ?? []).filter((x) => x.side === side);
  const net = docs.reduce((n, x) => n + x.netMinor, 0);
  const tax = docs.reduce((n, x) => n + x.taxMinor, 0);
  const bookOut = (s?.documents ?? []).filter((x) => x.side === 'sales').reduce((n, x) => n + x.taxMinor, 0);
  const bookIn = (s?.documents ?? []).filter((x) => x.side === 'purchases').reduce((n, x) => n + x.taxMinor, 0);
  const check = (label: string, book: number, ledger: number): ReactNode => (
    <div><dt>{label}</dt><dd><span className="bx-num">{whole(book)}</span> / <span className="bx-num">{whole(ledger)}</span> <b className={book === ledger ? 'bx-good' : 'xa-bad'}>{book === ledger ? `✓ ${t('matches')}` : `✗ ${whole(book - ledger)}`}</b></dd></div>
  );
  const st = vatStep(v);
  return (
    <div className="bx-page bx-wide xa-page">
      <Head part="bxvatmonth.title" go={go} trail={trail(t, monthLong(v.month, ar))} kicker={t('vatBooks')} title={monthLong(v.month, ar)}>
        <Actions v={v} busy={busy} close={close} go={go} ar={ar} part="bxvatmonth.actions" />
      </Head>
      <Msg msg={msg} />
      <div className="xa-split">
        <div>
          <div className="bx-tabs" role="tablist" aria-label={t('vatBooks')} data-part="bxvatmonth.general">
            {(['sales', 'purchases'] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={side === k} onClick={() => setSide(k)}>
                {t(k === 'sales' ? 'salesBook' : 'purchaseBook')}<span className="bx-tab-n">{(s?.documents ?? []).filter((x) => x.side === k).length}</span>
              </button>
            ))}
          </div>
          <div className="xa-filterbar">
            <input className="xa-input" type="search" aria-label={t('searchDocs')} placeholder={t('searchDocs')} value={q} onChange={(e) => setQ(e.target.value)} />
            <span className="bx-small bx-muted">{t('nOfM', { n: docs.length, m: all.length })}</span>
          </div>
          <div className="bx-panel bx-tablewrap" role="tabpanel" data-part="bxvatmonth.lines">
            <table className="bx-table xa-dense">
              <thead><tr><th scope="col">{t('date')}</th><th scope="col">{t('docNo')}</th><th scope="col">{t('docType')}</th><th scope="col">{t('vatKind')}</th><th scope="col" className="bx-num">{t('rate')}</th><th scope="col" className="bx-num">{t('valueNet')}</th><th scope="col" className="bx-num">{t('taxWord')}</th></tr></thead>
              <tbody>
                {docs.map((x) => (
                  <tr key={`${x.type}${x.id}${x.number}`}>
                    <td className="bx-muted">{f.date(x.date)}</td><td>{x.number}</td><td>{t(DOC[x.type] ?? 'dExpense')}</td>
                    <td>{t((side === 'sales' ? SALE_KIND[x.kind] : BUY_KIND[x.kind]) ?? 'skTaxable')}</td><td className="bx-num">{x.rate}%</td>
                    <td className="bx-num">{money(x.netMinor)}</td><td className="bx-num">{money(x.taxMinor)}</td>
                  </tr>
                ))}
                {!docs.length ? <tr><td colSpan={7} className="bx-muted">{!s ? (sErr ? t('failed', { why: sErr }) : t('loading')) : t('noDocs')}</td></tr> : null}
              </tbody>
              <tfoot data-part="bxvatmonth.totals"><tr><td colSpan={5}>{t('bookTotal')}</td><td className="bx-num">{money(net)}</td><td className="bx-num">{money(tax)}</td></tr></tfoot>
            </table>
          </div>
        </div>
        <aside className="bx-panel xa-side" data-part="bxvatmonth.side" aria-labelledby="xa-chk-h">
          <h2 className="bx-h2" id="xa-chk-h">{t('booksVsLedger')}</h2>
          <p className="bx-small bx-muted">{t('booksVsLead')}</p>
          <dl className="xa-stat">
            {check(t('vatOnSales'), bookOut, v.ledgerOutputMinor)}
            {check(t('vatOnBuys'), bookIn, v.ledgerInputMinor)}
          </dl>
          <p data-part="bxvatmonth.next"><Badge tone={VSTEP[st][1]}>{t(VSTEP[st][0])}</Badge></p>
          <p className="bx-small">{st === 'open' ? t('closesOn', { date: f.date(v.end) }) : t('returnByDate', { date: f.date(v.returnDueOn) })}</p>
        </aside>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ F: the closing checklist
type Check = { k: WKey; state: 'done' | 'todo' | 'bad' | 'wait'; text: string; act?: ReactNode };
const JS: Record<string, WKey> = { draft: 'jsDraft', posted: 'jsPosted', rejected: 'jsRejected', cancelled: 'jsCancelled' };
export function VatMonthF({ d, id, go, reload }: AltProps) {
  const { t, ar } = useA();
  const f = useFmt();
  const { v, err, busy, msg, close, c } = useMonth(d, id, reload);
  if (!v || !c) return <Waiting go={go} err={err} />;
  const p = v.period;
  const none = vatStep(v) === 'none';
  const days = daysTo(v.returnDueOn);
  const checks: Check[] = [
    { k: 'ckEnded', state: v.ended ? 'done' : 'wait', text: v.ended ? t('endedOn', { date: f.date(v.end) }) : t('closesOn', { date: f.date(v.end) }) },
    { k: 'ckMatch', state: v.differenceMinor === null ? 'wait' : v.differenceMinor === 0 ? 'done' : 'bad', text: v.differenceMinor === null ? t('cannotCheck') : v.differenceMinor === 0 ? t('docsMatch') : t('diffWarn', { amount: whole(v.differenceMinor) }), act: v.differenceMinor ? <button type="button" className="bx-btn" onClick={() => go('/bx/acc/entries')}>{t('seeEntries')}</button> : undefined },
    { k: 'ckEntry', state: p || none ? 'done' : v.ended ? 'todo' : 'wait', text: p ? t('entryMade', { status: t(JS[p.journalStatus] ?? 'jsDraft') }) : none ? t('vNone') : t('entryNotYet'), act: !p && v.ended && !none ? <button type="button" className="bx-btn bx-btn-primary" disabled={busy} onClick={() => void close(monthLong(v.month, ar))}>{t('closeMonth')}</button> : undefined },
    { k: 'ckApproved', state: p?.journalStatus === 'posted' ? 'done' : p?.journalStatus === 'rejected' ? 'bad' : p ? 'todo' : 'wait', text: p?.journalStatus === 'posted' ? t('approvedPosted') : p ? t('waitingDecision') : t('afterEntry'), act: p && p.journalStatus === 'draft' ? <button type="button" className="bx-btn" onClick={() => go('/bx/acc/entries')}>{t('toApprovals')}</button> : undefined },
    { k: 'ckPaid', state: p?.journalStatus === 'posted' && p.leftMinor === 0 ? 'done' : p?.journalStatus === 'posted' ? (days < 0 ? 'bad' : 'todo') : 'wait', text: p?.journalStatus === 'posted' ? (p.leftMinor === 0 ? t('paidAll', { amount: whole(p.paidMinor) }) : t('leftBy', { amount: whole(p.leftMinor), date: f.date(v.returnDueOn) })) : t('returnByDate', { date: f.date(v.returnDueOn) }), act: p?.journalStatus === 'posted' && p.leftMinor > 0 ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('pay')}</button> : undefined },
  ];
  const done = checks.filter((x) => x.state === 'done').length;
  const code = (cd: string) => { const a = d.tbAll.find((r) => r.code === cd); return a ? `${a.code} · ${accName(a, ar)}` : cd; };
  const due = v.ledgerDueMinor;
  const sym = { done: '✓', todo: '→', bad: '✗', wait: '○' } as const;
  return (
    <div className="bx-page xa-page">
      <Head part="bxvatmonth.title" go={go} trail={trail(t, monthLong(v.month, ar))} kicker={t('taxClosing')} title={monthLong(v.month, ar)} />
      <div className="xa-progress" data-part="bxvatmonth.next">
        <span className="xa-progress-track" aria-hidden="true"><span style={{ inlineSize: `${(done / checks.length) * 100}%` }} /></span>
        <b>{t('stepsDone', { n: done, of: checks.length })}</b>
      </div>
      <Msg msg={msg} />
      <div className="xa-split">
        <ol className="xa-checklist" data-part="bxvatmonth.lines">
          {checks.map((x, i) => (
            <li key={x.k} className={`bx-panel xa-ck xa-ck-${x.state}`}>
              <span className="xa-ck-mark" aria-hidden="true">{sym[x.state]}</span>
              <div className="xa-ck-body">
                <h2 className="bx-h3">{i + 1}. {t(x.k)} <span className="bx-sr">({t(x.state === 'done' ? 'stDone' : x.state === 'bad' ? 'stProblem' : x.state === 'todo' ? 'stToDo' : 'stWaiting')})</span></h2>
                <p className="bx-small">{x.text}</p>
              </div>
              {x.act ? <div className="xa-ck-act" data-part={i === 2 ? 'bxvatmonth.actions' : undefined}>{x.act}</div> : null}
            </li>
          ))}
        </ol>
        <aside className="bx-panel xa-side" data-part="bxvatmonth.side" aria-labelledby="xa-ce-h">
          <h2 className="bx-h2" id="xa-ce-h">{t('closingEntry')}</h2>
          <p className="bx-small bx-muted">{t('closingLead')}</p>
          <table className="bx-table xa-dense" data-part="bxvatmonth.totals">
            <thead><tr><th scope="col">{t('account')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th></tr></thead>
            <tbody>
              <tr><td>{code('2201')}</td><td className="bx-num">{whole(v.ledgerOutputMinor)}</td><td /></tr>
              <tr><td>{code('1401')}</td><td /><td className="bx-num">{whole(v.ledgerInputMinor)}</td></tr>
              <tr><td>{code('2202')}</td><td className="bx-num">{due < 0 ? whole(-due) : ''}</td><td className="bx-num">{due >= 0 ? whole(due) : ''}</td></tr>
            </tbody>
          </table>
          <dl className="xa-stat" data-part="bxvatmonth.general">
            <div><dt>{t('creditEarlier')}</dt><dd className="bx-num">{whole(c.creditIn)}</dd></div>
            <div><dt>{c.toPay > 0 ? t('netToPay') : t('creditCarried')}</dt><dd className="bx-num"><b>{whole(c.toPay > 0 ? c.toPay : c.creditOut)}</b></dd></div>
          </dl>
        </aside>
      </div>
    </div>
  );
}
