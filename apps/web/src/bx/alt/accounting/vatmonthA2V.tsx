import type { VatMonth } from '@erp/shared';
import { type ReactNode, useState } from 'react';
import { type Data, errText } from '../../data';
import { Icon } from '../../icons';
import { type Go, money, useFmt, whole } from '../../Shell';
import { useW } from '../kit';
import type { AltProps } from '../kit';
import { SortTh, useSort } from '../sales/shared';
import { accName, carry, closeVatMonth, daysTo, Head, Missing, monthLong, useVatMonth, useVatSummary } from './shared';
import { W as AW } from './words';
import { A2VW } from './wordsA2V';
import './a2v.css';

// A VAT month, round 2 (the lead's versions G, H, I), from Ben's pick F (the closing checklist with the closing entry beside it).
// G: F fixed: a wider closing entry; Pay says from which account and by when; each step opens in place to show what is behind it.
// H: the month in words: what changed against last month and the same month last year, then the steps in one line.
// I: drill down: every invoice and bill behind the month's VAT, sortable, with totals that match the closing entry.

const W = { ...AW, ...A2VW };
const useV = () => useW(W);
type K = keyof typeof W;
const BANK = '1102';
const trail = (t: (k: K) => string, label: string) => [{ label: t('accounting'), to: '/bx/acc/entries' }, { label: t('vatMonths'), to: '/bx/acc/vat' }, { label }];

function useMonth(d: Data, id: string | undefined, reload: () => void) {
  const month = id ?? '';
  const { v, err } = useVatMonth(d, month);
  const { s, err: sErr } = useVatSummary(month);
  const { t } = useV();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const close = async (label: string) => {
    setBusy(true); setMsg(null);
    try { await closeVatMonth(month); setMsg({ ok: true, text: t('closedMsg', { month: label }) }); reload(); } catch (x) { setMsg({ ok: false, text: t('failed', { why: errText(x) }) }); } finally { setBusy(false); }
  };
  const c = carry(d.vatMonths).get(month) ?? (v ? { creditIn: 0, toPay: Math.max(0, v.ledgerDueMinor), creditOut: Math.max(0, -v.ledgerDueMinor) } : null);
  return { v, err, s, sErr, busy, msg, close, c };
}
function Waiting({ go, err }: { go: Go; err: string | null }) {
  const { t } = useV();
  return err ? <Missing go={go} back="/bx/acc/vat" backLabel={t('backToVat')} text={t('vatMissing')} /> : <div className="bx-page"><p className="bx-muted">{t('loading')}</p></div>;
}
const Msg = ({ msg }: { msg: { ok: boolean; text: string } | null }) => (msg ? <p className={`bx-note ${msg.ok ? 'bx-note-ok' : 'bx-note-bad'}`} role="status">{msg.ok ? '✓ ' : '✗ '}{msg.text}</p> : null);
const DOC: Record<string, K> = { customer_invoice: 'dCustInv', sales_note: 'dSalesNote', supplier_invoice: 'dSuppInv', expense: 'dExpense' };
const JS: Record<string, K> = { draft: 'jsDraft', posted: 'jsPosted', rejected: 'jsRejected', cancelled: 'jsCancelled' };
const sym = { done: '✓', todo: '→', bad: '✗', wait: '○' } as const;
type Check = { k: K; state: keyof typeof sym; text: string; act?: ReactNode; more?: ReactNode };

/** The five closing steps of a month (F's list), with what each one hides. */
type V = ReturnType<typeof useV>;
function checksOf(d: Data, v: VatMonth, m: ReturnType<typeof useMonth>, go: Go, { t, ar }: V, f: ReturnType<typeof useFmt>): Check[] {
  const p = v.period;
  const days = daysTo(v.returnDueOn);
  const bank = d.tbAll.find((r) => r.code === BANK);
  const out = (m.s?.documents ?? []).filter((x) => x.side === 'sales').reduce((n, x) => n + x.taxMinor, 0);
  const inn = (m.s?.documents ?? []).filter((x) => x.side === 'purchases').reduce((n, x) => n + x.taxMinor, 0);
  return [
    { k: 'ckEnded', state: v.ended ? 'done' : 'wait', text: v.ended ? t('endedOn', { date: f.date(v.end) }) : t('closesOn', { date: f.date(v.end) }) },
    { k: 'ckMatch', state: v.differenceMinor === null ? 'wait' : v.differenceMinor === 0 ? 'done' : 'bad', text: v.differenceMinor === null ? t('cannotCheck') : v.differenceMinor === 0 ? t('docsMatch') : t('diffWarn', { amount: whole(v.differenceMinor) }),
      more: m.s ? <dl className="xa2m-kv"><div><dt>{t('onSales')}</dt><dd>{whole(out)} / {whole(v.ledgerOutputMinor)}</dd></div><div><dt>{t('onBuys')}</dt><dd>{whole(inn)} / {whole(v.ledgerInputMinor)}</dd></div><div><dt /><dd className="bx-small bx-muted">{t('booksVsLead')}</dd></div></dl> : null },
    { k: 'ckEntry', state: p ? 'done' : v.ended ? 'todo' : 'wait', text: p ? t('entryMade', { status: t(JS[p.journalStatus] ?? 'jsDraft') }) : t('entryNotYet'), act: !p && v.ended ? <button type="button" className="bx-btn bx-btn-primary" disabled={m.busy} onClick={() => void m.close(monthLong(v.month, ar))}>{t('closeMonth')}</button> : undefined },
    { k: 'ckApproved', state: p?.journalStatus === 'posted' ? 'done' : p?.journalStatus === 'rejected' ? 'bad' : p ? 'todo' : 'wait', text: p?.journalStatus === 'posted' ? t('approvedPosted') : p ? t('waitingDecision') : t('afterEntry') },
    { k: 'ckPaid', state: p?.journalStatus === 'posted' && p.leftMinor === 0 ? 'done' : p?.journalStatus === 'posted' ? (days < 0 ? 'bad' : 'todo') : 'wait',
      text: p?.journalStatus === 'posted' ? (p.leftMinor === 0 ? t('paidAll', { amount: whole(p.paidMinor) }) : t('payFrom', { amount: whole(p.leftMinor), acc: bank ? `${bank.code} · ${accName(bank, ar)}` : BANK, date: f.date(v.returnDueOn) })) : t('returnByDate', { date: f.date(v.returnDueOn) }),
      act: p?.journalStatus === 'posted' && p.leftMinor > 0 ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('payAmt', { amount: whole(p.leftMinor) })}</button> : undefined },
  ];
}

function ClosingEntry({ d, v, c }: { d: Data; v: VatMonth; c: { creditIn: number; toPay: number; creditOut: number } }) {
  const { t, ar } = useV();
  const code = (cd: string) => { const a = d.tbAll.find((r) => r.code === cd); return a ? `${a.code} · ${accName(a, ar)}` : cd; };
  const due = v.ledgerDueMinor;
  return (
    <>
      <table className="bx-table xa2m-entry" data-part="bxvatmonth.totals">
        <thead><tr><th scope="col">{t('account')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th></tr></thead>
        <tbody>
          <tr><td>{code('2201')}</td><td className="bx-num">{whole(v.ledgerOutputMinor)}</td><td /></tr>
          <tr><td>{code('1401')}</td><td /><td className="bx-num">{whole(v.ledgerInputMinor)}</td></tr>
          <tr><td>{code('2202')}</td><td className="bx-num">{due < 0 ? whole(-due) : ''}</td><td className="bx-num">{due >= 0 ? whole(due) : ''}</td></tr>
        </tbody>
      </table>
      <dl className="xa2m-kv" data-part="bxvatmonth.general">
        <div><dt>{t('creditEarlier')}</dt><dd>{whole(c.creditIn)}</dd></div>
        <div><dt>{c.toPay > 0 ? t('netToPay') : t('creditCarried')}</dt><dd><b>{whole(c.toPay > 0 ? c.toPay : c.creditOut)}</b></dd></div>
      </dl>
    </>
  );
}

// ------------------------------------------------------------------ G: F fixed, steps open in place
export function VatMonthG({ d, id, go, reload }: AltProps) {
  const { t, ar } = useV();
  const m = useMonth(d, id, reload);
  const [open, setOpen] = useState<string | null>(null);
  const f = useFmt();
  const words = useV();
  const { v, c } = m;
  if (!v || !c) return <Waiting go={go} err={m.err} />;
  const checks = checksOf(d, v, m, go, words, f);
  const done = checks.filter((x) => x.state === 'done').length;
  return (
    <div className="bx-page bx-wide xa-page xa2v-page">
      <Head part="bxvatmonth.title" go={go} trail={trail(t, monthLong(v.month, ar))} kicker={t('taxClosing')} title={monthLong(v.month, ar)} />
      <div className="xa-progress" data-part="bxvatmonth.next">
        <span className="xa-progress-track" aria-hidden="true"><span style={{ inlineSize: `${(done / checks.length) * 100}%` }} /></span>
        <b>{t('stepsDone', { n: done, of: checks.length })}</b>
      </div>
      <Msg msg={m.msg} />
      <div className="xa2m-split">
        <ol className="xa-checklist" data-part="bxvatmonth.lines">
          {checks.map((x, i) => (
            <li key={x.k} className={`bx-panel xa-ck xa-ck-${x.state}`}>
              <span className="xa-ck-mark" aria-hidden="true">{sym[x.state]}</span>
              <div className="xa-ck-body">
                <h2 className="bx-h3">{i + 1}. {t(x.k)}</h2>
                <p className="bx-small">{x.text}</p>
                {x.more ? <button type="button" className="xa2m-more" aria-expanded={open === x.k} onClick={() => setOpen(open === x.k ? null : x.k)}>{open === x.k ? t('hideDetails') : t('showDetails')}</button> : null}
                {x.more && open === x.k ? x.more : null}
              </div>
              {x.act ? <div className="xa-ck-act" data-part={i === 2 ? 'bxvatmonth.actions' : undefined}>{x.act}</div> : null}
            </li>
          ))}
        </ol>
        <aside className="bx-panel bx-pad" data-part="bxvatmonth.side">
          <h2 className="bx-h3">{t('closingEntry')}</h2>
          <p className="bx-small bx-muted">{t('closingLead')}</p>
          <ClosingEntry d={d} v={v} c={c} />
        </aside>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ H: the month in words
export function VatMonthH({ d, id, go, reload }: AltProps) {
  const { t, ar } = useV();
  const f = useFmt();
  const m = useMonth(d, id, reload);
  const { v, c } = m;
  if (!v || !c) return <Waiting go={go} err={m.err} />;
  const prevKey = (() => { const [y, mo] = v.month.split('-').map(Number); const dt = new Date(Date.UTC(y!, mo! - 2, 15)); return dt.toISOString().slice(0, 7); })();
  const prev = d.vatMonths.find((x) => x.month === prevKey) ?? null;
  const ch = (now: number, was: number | undefined) => (was === undefined || was === 0 ? null : Math.round(((now - was) / Math.abs(was)) * 100));
  const line = (label: string, now: number, was: number | undefined) => {
    const p = ch(now, was);
    return <li><b>{label}: {whole(now)}</b> <span className="bx-muted">{p === null ? t('noCompare') : p === 0 ? t('sameAsLast') : p > 0 ? t('upOnLast', { p }) : t('downOnLast', { p: -p })}</span></li>;
  };
  const p = v.period;
  const stepWord = !v.ended ? t('vOpen') : !p || p.journalStatus !== 'posted' ? t('vFile') : p.leftMinor > 0 ? t('vPay') : t('vPaid');
  return (
    <div className="bx-page bx-wide xa-page xa2v-page">
      <Head part="bxvatmonth.title" go={go} trail={trail(t, monthLong(v.month, ar))} kicker={t('monthInWords')} title={monthLong(v.month, ar)} />
      <section className="bx-panel xa2v-lead" data-part="bxvatmonth.next">
        <p className="xa2v-lead-say">{v.ledgerDueMinor < 0 ? t('hCreditSay', { amt: whole(-v.ledgerDueMinor) }) : t('hDueSay', { amt: whole(c.toPay), date: f.date(v.returnDueOn), when: daysTo(v.returnDueOn) >= 0 ? t('inDays', { n: daysTo(v.returnDueOn) }) : t('daysLate', { n: -daysTo(v.returnDueOn) }) })}</p>
        <p className="bx-small">{t('nowStep', { step: stepWord })}</p>
      </section>
      <Msg msg={m.msg} />
      <div className="xa2v-two">
        <section className="bx-panel bx-pad" data-part="bxvatmonth.lines">
          <h2 className="bx-h3">{t('againstLast', { month: prev ? monthLong(prev.month, ar) : '—' })}</h2>
          <ul className="xa2m-words">
            {line(t('onSales'), v.ledgerOutputMinor, prev?.ledgerOutputMinor)}
            {line(t('onBuys'), v.ledgerInputMinor, prev?.ledgerInputMinor)}
            {line(t('net'), v.ledgerDueMinor, prev?.ledgerDueMinor)}
          </ul>
          <p className="bx-small">{c.creditIn ? t('creditUsedSay', { amt: whole(Math.min(c.creditIn, Math.max(0, v.ledgerDueMinor))) }) : t('noCreditSay')}</p>
          <div className="xa-acts" data-part="bxvatmonth.actions">
            {v.ended && !p ? <button type="button" className="bx-btn bx-btn-primary" disabled={m.busy} onClick={() => void m.close(monthLong(v.month, ar))}>{t('closeMonth')}</button> : null}
            {p?.journalStatus === 'posted' && p.leftMinor > 0 ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('payAmt', { amount: whole(p.leftMinor) })}</button> : null}
            <button type="button" className="bx-btn" onClick={() => go(`/bx/acc/vat/${v.month}`)}>{t('seeMonth')}</button>
          </div>
        </section>
        <aside className="bx-panel bx-pad" data-part="bxvatmonth.side">
          <h2 className="bx-h3">{t('closingEntry')}</h2>
          <ClosingEntry d={d} v={v} c={c} />
        </aside>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ I: the documents behind the VAT
type DCol = 'date' | 'no' | 'net' | 'tax';
export function VatMonthI({ d, id, go, reload }: AltProps) {
  const { t, ar } = useV();
  const f = useFmt();
  const m = useMonth(d, id, reload);
  const [side, setSide] = useState<'sales' | 'purchases'>('sales');
  const { s, by, press } = useSort<DCol>('date');
  const { v, c } = m;
  if (!v || !c) return <Waiting go={go} err={m.err} />;
  const docs = by((m.s?.documents ?? []).filter((x) => x.side === side), (x, k) => (k === 'no' ? x.number : k === 'net' ? x.netMinor : k === 'tax' ? x.taxMinor : x.date));
  const net = docs.reduce((n, x) => n + x.netMinor, 0), tax = docs.reduce((n, x) => n + x.taxMinor, 0);
  const ledger = side === 'sales' ? v.ledgerOutputMinor : v.ledgerInputMinor;
  const to = (x: { type: string; id: string }) => (x.type === 'customer_invoice' ? `/bx/sales/invoices/${x.id}` : x.type === 'supplier_invoice' ? `/bx/buy/bills/${x.id}` : null);
  return (
    <div className="bx-page bx-wide xa-page xa2v-page">
      <Head part="bxvatmonth.title" go={go} trail={trail(t, monthLong(v.month, ar))} kicker={t('behindVat')} title={monthLong(v.month, ar)} />
      <p className="xa2v-say" data-part="bxvatmonth.next">{t('iDocsSay', { out: whole(v.ledgerOutputMinor), in: whole(v.ledgerInputMinor), net: whole(v.ledgerDueMinor) })}</p>
      <Msg msg={m.msg} />
      <div className="xa2v-bar" data-part="bxvatmonth.general">
        <div className="bx-seg" role="group" aria-label={t('vatBooks')}>
          {(['sales', 'purchases'] as const).map((k) => <button key={k} type="button" aria-pressed={side === k} onClick={() => setSide(k)}>{t(k === 'sales' ? 'salesBook' : 'purchaseBook')} ({(m.s?.documents ?? []).filter((x) => x.side === k).length})</button>)}
        </div>
        <span className={tax === ledger ? 'bx-good bx-small' : 'xa-bad bx-small'}>{tax === ledger ? `✓ ${t('matchesEntry', { amt: whole(ledger) })}` : `✗ ${t('differsEntry', { amt: whole(tax - ledger) })}`}</span>
      </div>
      <div className="bx-panel bx-tablewrap" data-part="bxvatmonth.lines">
        <table className="bx-table xa2v-table">
          <thead><tr>
            <SortTh col="date" s={s} press={press} label={t('date')} />
            <SortTh col="no" s={s} press={press} label={t('docNo')} text />
            <th scope="col">{t('docType')}</th>
            <SortTh col="net" s={s} press={press} label={t('valueNet')} num />
            <SortTh col="tax" s={s} press={press} label={t('taxWord')} num />
          </tr></thead>
          <tbody>
            {docs.map((x) => { const href = to(x); return (
              <tr key={`${x.type}${x.id}${x.number}`}>
                <td>{f.date(x.date)}</td>
                <td>{href ? <a className="xa-link" href={href} onClick={(e) => { e.preventDefault(); go(href); }}>{x.number}</a> : x.number}</td>
                <td className="bx-muted">{t(DOC[x.type] ?? 'dExpense')}</td>
                <td className="bx-num">{money(x.netMinor)}</td><td className="bx-num">{money(x.taxMinor)}</td>
              </tr>
            ); })}
            {!docs.length ? <tr><td colSpan={5} className="bx-muted">{!m.s ? (m.sErr ? t('failed', { why: m.sErr }) : t('loading')) : t('noDocs')}</td></tr> : null}
          </tbody>
          <tfoot data-part="bxvatmonth.totals"><tr><td colSpan={3}>{t('bookTotal')}</td><td className="bx-num">{money(net)}</td><td className="bx-num">{money(tax)}</td></tr></tfoot>
        </table>
      </div>
      <aside className="bx-panel bx-pad" data-part="bxvatmonth.side">
        <h2 className="bx-h3">{t('closingEntry')}</h2>
        <ClosingEntry d={d} v={v} c={c} />
      </aside>
    </div>
  );
}
