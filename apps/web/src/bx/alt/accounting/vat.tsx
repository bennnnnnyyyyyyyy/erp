import type { VatMonth } from '@erp/shared';
import { useState } from 'react';
import { errText } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { Badge, carry, closeVatMonth, confirmClose, daysTo, Head, monthLong, monthShort, type Tr, useA, VSTEP, vatStep, type VatStep } from './shared';

// VAT months (bxvat), three new versions:
// D: Dynamics 365 "sales tax settlement periods": one row per month with its steps (open, closed, paid) and the next action.
// E: Zoho Books / QuickBooks tax page: the next return and its deadline first, then the year as a calendar of months.
// F: A year register (as Egyptian accountants keep on paper or Excel; SAP's tax reports are alike): months across, figures down,
//    with the credit carried from month to month.

const trail = (t: Tr) => [{ label: t('accounting'), to: '/bx/acc/entries' }, { label: t('vatMonths') }];
const dueText = (minor: number, t: Tr) => (minor > 0 ? whole(minor) : minor < 0 ? `${whole(-minor)} ${t('creditWord')}` : whole(0));
function useClose(reload: () => void) {
  const { t } = useA();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const close = async (m: string, label: string) => {
    if (!confirmClose(t('closeAsk', { month: label }))) return;
    setBusy(m); setMsg(null);
    try { await closeVatMonth(m); setMsg({ ok: true, text: t('closedMsg', { month: label }) }); reload(); } catch (x) { setMsg({ ok: false, text: t('failed', { why: errText(x) }) }); } finally { setBusy(null); }
  };
  return { busy, msg, close };
}
const Msg = ({ msg }: { msg: { ok: boolean; text: string } | null }) => (msg ? <p className={`bx-note ${msg.ok ? 'bx-note-ok' : 'bx-note-bad'}`} role="status">{msg.ok ? '✓ ' : '✗ '}{msg.text}</p> : null);
const Empty = () => { const { t } = useA(); return <p className="bx-note bx-note-info">{t('noVatMonths')}</p>; };
/** When the return is due, in words: "in 5 days", "today", "3 days late". */
function deadline(v: VatMonth, t: Tr) {
  const n = daysTo(v.returnDueOn);
  return n > 1 ? t('inDays', { n }) : n === 1 ? t('tomorrow') : n === 0 ? t('todayWord') : t('daysLate', { n: -n });
}

// ------------------------------------------------------------------ D: settlement periods with steps
const STEPS: { k: 'stepOpen' | 'stepClosed' | 'stepPaid'; done: (s: VatStep) => boolean }[] = [
  { k: 'stepOpen', done: (s) => s !== 'open' }, { k: 'stepClosed', done: (s) => s === 'pay' || s === 'paid' }, { k: 'stepPaid', done: (s) => s === 'paid' },
];
export function VatD({ d, go, reload }: AltProps) {
  const { t, ar } = useA();
  const f = useFmt();
  const [show, setShow] = useState<'all' | 'act' | 'done'>('all');
  const { busy, msg, close } = useClose(reload);
  const c = carry(d.vatMonths);
  const rows = d.vatMonths.filter((v) => { const s = vatStep(v); return show === 'all' || (show === 'act' ? s === 'file' || s === 'pay' : s === 'paid'); });
  const sum = (g: (v: VatMonth) => number) => d.vatMonths.reduce((n, v) => n + g(v), 0);
  const act = (v: VatMonth) => {
    const s = vatStep(v);
    if (s === 'file') return <button type="button" className="bx-btn bx-btn-primary" disabled={busy === v.month} onClick={() => void close(v.month, monthLong(v.month, ar))}>{t('closeMonth')}</button>;
    if (s === 'pay') return <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('pay')}</button>;
    return <button type="button" className="bx-btn" onClick={() => go(`/bx/acc/vat/${v.month}`)}>{t('open')}</button>;
  };
  return (
    <div className="bx-page bx-wide xa-page">
      <Head part="bxvat.title" go={go} trail={trail(t)} kicker={t('accounting')} title={t('vatPeriods')}>
        <div className="xa-acts" data-part="bxvat.actions">
          <button type="button" className="bx-btn" onClick={() => go('/bx/soon/vatReport')}><Icon name="file" size={16} />{t('vatReport')}</button>
        </div>
      </Head>
      <div className="xa-kpis" data-part="bxvat.band">
        <div><span>{t('vatOnSalesYear')}</span><b className="bx-num">{whole(sum((v) => v.ledgerOutputMinor))}</b></div>
        <div><span>{t('vatOnBuysYear')}</span><b className="bx-num">{whole(sum((v) => v.ledgerInputMinor))}</b></div>
        <div><span>{t('paidYear')}</span><b className="bx-num">{whole(sum((v) => v.period?.paidMinor ?? 0))}</b></div>
        <div><span>{t('leftToPay')}</span><b className={`bx-num${sum((v) => v.period?.leftMinor ?? 0) ? ' xa-bad' : ''}`}>{whole(sum((v) => v.period?.leftMinor ?? 0))}</b></div>
      </div>
      <Msg msg={msg} />
      <div className="xa-row-between">
        <p className="bx-small bx-muted">{t('vatDLead')}</p>
        <div className="bx-seg" role="group" aria-label={t('show')} data-part="bxvat.filters">
          {(['all', 'act', 'done'] as const).map((k) => <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)}>{t(k === 'all' ? 'all' : k === 'act' ? 'needsAction' : 'doneWord')}</button>)}
        </div>
      </div>
      {!d.vatMonths.length ? <Empty /> : (
        <div className="bx-panel bx-tablewrap" data-part="bxvat.table">
          <table className="bx-table xa-dense">
            <thead><tr><th scope="col">{t('month')}</th><th scope="col" className="bx-num">{t('vatOnSales')}</th><th scope="col" className="bx-num">{t('vatOnBuys')}</th><th scope="col" className="bx-num">{t('toPayOrCredit')}</th><th scope="col">{t('steps')}</th><th scope="col">{t('returnBy')}</th><th scope="col"><span className="bx-sr">{t('nextAction')}</span></th></tr></thead>
            <tbody>
              {rows.map((v) => { const s = vatStep(v); const late = s !== 'paid' && s !== 'open' && s !== 'none' && daysTo(v.returnDueOn) < 0; return (
                <tr key={v.month}>
                  <td><a className="xa-link" href={`/bx/acc/vat/${v.month}`} onClick={(x) => { x.preventDefault(); go(`/bx/acc/vat/${v.month}`); }}>{monthLong(v.month, ar)}</a></td>
                  <td className="bx-num">{whole(v.ledgerOutputMinor)}</td><td className="bx-num">{whole(v.ledgerInputMinor)}</td>
                  <td className="bx-num">{v.ledgerDueMinor < 0 ? dueText(v.ledgerDueMinor, t) : whole(c.get(v.month)?.toPay ?? v.ledgerDueMinor)}</td>
                  <td>
                    <ol className="xa-steps" aria-label={t(VSTEP[s][0])}>
                      {STEPS.map((x) => <li key={x.k} className={x.done(s) ? 'done' : ''}><span aria-hidden="true">{x.done(s) ? '✓' : '○'}</span>{t(x.k)}</li>)}
                    </ol>
                  </td>
                  <td>{s === 'open' ? <span className="bx-muted">{t('afterMonthEnds')}</span> : s === 'none' ? <span className="bx-muted">{t('vNone')}</span> : <>{f.date(v.returnDueOn)}{s !== 'paid' ? <span className={`bx-small${late ? ' xa-bad' : ' bx-muted'}`}> · {deadline(v, t)}</span> : null}</>}</td>
                  <td className="xa-cell-act">{act(v)}</td>
                </tr>
              ); })}
              {!rows.length ? <tr><td colSpan={7} className="bx-muted">{t('nothingFound')}</td></tr> : null}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ E: the next deadline, then the year as a calendar
export function VatE({ d, go, reload }: AltProps) {
  const { t, ar } = useA();
  const f = useFmt();
  const { busy, msg, close } = useClose(reload);
  const c = carry(d.vatMonths);
  const asc = [...d.vatMonths].sort((a, b) => a.month.localeCompare(b.month));
  const next = asc.find((v) => vatStep(v) === 'file' || vatStep(v) === 'pay') ?? asc.find((v) => vatStep(v) === 'open') ?? null;
  const yr = new Date().getFullYear();
  const cal = Array.from({ length: 12 }, (_, k) => `${yr}-${String(k + 1).padStart(2, '0')}`);
  const ns = next ? vatStep(next) : null;
  const days = next ? daysTo(next.returnDueOn) : 0;
  return (
    <div className="bx-page xa-page">
      <Head part="bxvat.title" go={go} trail={trail(t)} kicker={t('accounting')} title={t('vatTitle')} />
      <Msg msg={msg} />
      <div className="xa-split xa-split-even">
        <section className={`bx-panel xa-next${ns === 'pay' || (ns === 'file' && days < 0) ? ' xa-next-bad' : ''}`} data-part="bxvat.band" aria-labelledby="xa-next-h">
          <p className="bx-kicker" id="xa-next-h">{ns === 'open' ? t('monthRunning') : t('nextReturn')}</p>
          {next && ns ? (
            <>
              <h2 className="xa-next-month">{monthLong(next.month, ar)}</h2>
              <p className="xa-next-amt bx-num">{next.ledgerDueMinor < 0 ? dueText(next.ledgerDueMinor, t) : whole(c.get(next.month)?.toPay ?? next.ledgerDueMinor)}</p>
              <p><Badge tone={VSTEP[ns][1]}>{t(VSTEP[ns][0])}</Badge> <span className="bx-small">{ns === 'open' ? t('closesOn', { date: f.date(next.end) }) : t('dueOnWhen', { date: f.date(next.returnDueOn), when: deadline(next, t) })}</span></p>
              <p className="xa-acts" data-part="bxvat.actions">
                {ns === 'file' ? <button type="button" className="bx-btn bx-btn-primary" disabled={busy === next.month} onClick={() => void close(next.month, monthLong(next.month, ar))}>{t('closeMonth')}</button> : null}
                {ns === 'pay' ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('pay')}</button> : null}
                <button type="button" className="bx-btn" onClick={() => go(`/bx/acc/vat/${next.month}`)}>{t('seeMonth')}</button>
              </p>
            </>
          ) : <Empty />}
        </section>
        <aside className="bx-panel xa-side" data-part="bxvat.side" aria-labelledby="xa-how-h">
          <h2 className="bx-h2" id="xa-how-h">{t('howVat')}</h2>
          <ul className="xa-bullets"><li>{t('how1')}</li><li>{t('how2')}</li><li>{t('how3')}</li><li>{t('how4')}</li></ul>
        </aside>
      </div>
      <h2 className="bx-h2 xa-mt">{t('yearCalendar', { year: yr })}</h2>
      <div className="xa-cal" data-part="bxvat.table">
        {cal.map((m) => {
          const v = d.vatMonths.find((x) => x.month === m);
          if (!v) return <div key={m} className="xa-cal-tile xa-cal-future"><b>{monthShort(m, ar)}</b><span className="bx-small bx-muted">{t('notStarted')}</span></div>;
          const s = vatStep(v);
          return (
            <button key={m} type="button" className={`xa-cal-tile xa-cal-${s}`} onClick={() => go(`/bx/acc/vat/${m}`)}>
              <b>{monthShort(m, ar)}</b>
              <Badge tone={VSTEP[s][1]}>{t(VSTEP[s][0])}</Badge>
              <span className="bx-num bx-small">{v.ledgerDueMinor < 0 ? dueText(v.ledgerDueMinor, t) : whole(c.get(m)?.toPay ?? v.ledgerDueMinor)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ F: the year register
type RowK = 'rOut' | 'rIn' | 'rDue' | 'rCreditIn' | 'rToPay' | 'rPaid' | 'rLeft';
export function VatF({ d, go }: AltProps) {
  const { t, ar } = useA();
  const c = carry(d.vatMonths);
  const asc = [...d.vatMonths].sort((a, b) => a.month.localeCompare(b.month));
  const [hl, setHl] = useState<string | null>(null);
  const val = (k: RowK, v: VatMonth): number => {
    const x = c.get(v.month)!;
    switch (k) {
      case 'rOut': return v.ledgerOutputMinor;
      case 'rIn': return v.ledgerInputMinor;
      case 'rDue': return v.ledgerDueMinor;
      case 'rCreditIn': return x.creditIn;
      case 'rToPay': return x.toPay;
      case 'rPaid': return v.period?.paidMinor ?? 0;
      case 'rLeft': return vatStep(v) === 'open' ? 0 : v.period ? v.period.leftMinor : x.toPay;
    }
  };
  const rowsK: RowK[] = ['rOut', 'rIn', 'rDue', 'rCreditIn', 'rToPay', 'rPaid', 'rLeft'];
  const yearSum = (k: RowK) => (k === 'rCreditIn' ? null : asc.reduce((n, v) => n + val(k, v), 0));
  const latest = asc[asc.length - 1];
  return (
    <div className="bx-page bx-wide xa-page">
      <Head part="bxvat.title" go={go} trail={trail(t)} kicker={t('accounting')} title={t('vatRegister', { year: new Date().getFullYear() })}>
        <div className="xa-acts" data-part="bxvat.actions">
          <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
        </div>
      </Head>
      <p className="bx-muted xa-lead">{t('vatFLead')}</p>
      {latest && latest.creditStreak > 0 ? <p className="bx-note bx-note-info" data-part="bxvat.band">{t('creditStreak', { n: latest.creditStreak })}{latest.refundAvailable ? ` ${t('refundOk')}` : ''}</p> : null}
      {!asc.length ? <Empty /> : (
        <div className="bx-panel bx-tablewrap" data-part="bxvat.table">
          <table className="bx-table xa-dense xa-matrix">
            <thead><tr>
              <th scope="col" className="xa-sticky">{t('figure')}</th>
              {asc.map((v) => { const s = vatStep(v); return (
                <th key={v.month} scope="col" className={`bx-num${hl === v.month ? ' xa-hl' : ''}`}>
                  <button type="button" className="xa-sortbtn" onMouseEnter={() => setHl(v.month)} onMouseLeave={() => setHl(null)} onFocus={() => setHl(v.month)} onBlur={() => setHl(null)} onClick={() => go(`/bx/acc/vat/${v.month}`)}>{monthShort(v.month, ar)}</button>
                  <small className={`xa-mstate xa-mstate-${s}`}>{s === 'paid' || s === 'none' ? '✓ ' : s === 'pay' ? '! ' : s === 'file' ? '• ' : '○ '}{t(VSTEP[s][0])}</small>
                </th>
              ); })}
              <th scope="col" className="bx-num">{t('yearTotal')}</th>
            </tr></thead>
            <tbody>
              {rowsK.map((k) => { const y = yearSum(k); return (
                <tr key={k} className={k === 'rToPay' || k === 'rLeft' ? 'xa-matrix-key' : undefined}>
                  <th scope="row" className="xa-sticky">{t(k)}</th>
                  {asc.map((v) => { const n = val(k, v); return <td key={v.month} className={`bx-num${hl === v.month ? ' xa-hl' : ''}${k === 'rLeft' && n > 0 ? ' xa-bad' : ''}`}>{k === 'rDue' ? dueText(n, t) : n ? whole(n) : '—'}</td>; })}
                  <td className="bx-num"><b>{y === null ? '' : k === 'rDue' ? dueText(y, t) : whole(y)}</b></td>
                </tr>
              ); })}
            </tbody>
          </table>
        </div>
      )}
      <p className="bx-small bx-muted">{t('matrixNote')}</p>
    </div>
  );
}

