import { DateInput } from '../../../components/DateInput';
import type { AccountLine } from '@erp/shared';
import { Fragment, type MouseEvent, useState } from 'react';
import type { Data } from '../../data';
import { Icon } from '../../icons';
import { Bars } from '../../kit/viz';
import { type Go, useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { accName, Badge, blank, creditSide, Head, kindOf, leafs, leavesUnder, Missing, monthLong, monthShort, sided, srcOf, sumRows, today, type Tr, useA, useAccountLines } from './shared';

// An account (bxaccount), three new versions:
// D: Business Central account card: the account's facts, statistics on the side, and its ledger entries with the running balance.
// E: An account statement (kashf hisab, as Egyptian accountants print it; Odoo's general ledger is alike): a date range, the opening
//    balance, the lines with a subtotal per month, and the closing balance, ready to print.
// F: SAP Fiori "G/L account balances": the year month by month (debit, credit, balance), a chart, and each month's lines on demand.

const trail = (t: Tr, label: string) => [{ label: t('accounting'), to: '/bx/acc/entries' }, { label: t('trialBalance'), to: '/bx/acc/accounts' }, { label }];
const toEntry = (go: Go, id: string) => (x: MouseEvent) => { x.preventDefault(); go(`/bx/acc/entries/${id}`); };
function useAccount(d: Data, id: string | undefined) {
  const r = d.tbAll.find((x) => x.accountId === id) ?? null;
  const s = r ? (r.isLeaf ? { open: r.openingMinor, dr: r.debitMinor, cr: r.creditMinor, close: r.closingMinor } : sumRows(leavesUnder(d, r.accountId))) : null;
  const { rows, err } = useAccountLines(id ?? '');
  const moves = (rows ?? []).filter((l) => !l.isOpening);
  const opening = rows?.find((l) => l.isOpening)?.balanceMinor ?? 0;
  return { r, s, rows, moves, opening, err };
}
/** The balance at the end of a day: the running balance of the last line on or before it. */
const balanceAt = (moves: AccountLine[], opening: number, iso: string) => { let b = opening; for (const l of moves) { if (l.entryDate.slice(0, 10) <= iso) b = l.balanceMinor; } return b; };
function NotFound({ go }: { go: Go }) {
  const { t } = useA();
  return <Missing go={go} back="/bx/acc/accounts" backLabel={t('backToAccounts')} text={t('accountMissing')} />;
}
const EntryLink = ({ go, l }: { go: Go; l: AccountLine }) => (l.entryId ? <a className="xa-link" href={`/bx/acc/entries/${l.entryId}`} onClick={toEntry(go, l.entryId)}>{l.entryNumber}</a> : <>—</>);

// ------------------------------------------------------------------ D: account card, statistics, entries
export function AccountD({ d, id, go }: AltProps) {
  const { t, ar } = useA();
  const f = useFmt();
  const { r, s, moves, err, rows } = useAccount(d, id);
  const [src, setSrc] = useState<string | null>(null);
  const [limit, setLimit] = useState(40);
  if (!r || !s) return <NotFound go={go} />;
  const L = leafs(d);
  const i = L.findIndex((x) => x.accountId === r.accountId);
  const parent = d.tbAll.find((x) => x.accountId === r.parentId);
  const ym = today().slice(0, 7);
  const yr = today().slice(0, 4);
  const net = (p: string) => moves.filter((l) => l.entryDate.startsWith(p)).reduce((n, l) => n + l.debitMinor - l.creditMinor, 0);
  const sources = [...new Set(moves.map((l) => l.sourceType ?? 'manual_journal'))];
  const shown = moves.filter((l) => !src || (l.sourceType ?? 'manual_journal') === src).slice().reverse();
  const [kw, tone] = kindOf(r.kind);
  return (
    <div className="bx-page bx-wide xa-page">
      <Head part="bxaccount.title" go={go} trail={trail(t, `${r.code} ${accName(r, ar)}`)} kicker={<>{t('account')} · {r.code}</>} title={accName(r, ar)}>
        <div className="xa-acts" data-part="bxaccount.actions">
          <button type="button" className="bx-btn" disabled={i <= 0} onClick={() => i > 0 && go(`/bx/acc/accounts/${L[i - 1]!.accountId}`)}><Icon name={ar ? 'chevEnd' : 'chevStart'} size={16} />{t('prevAccount')}</button>
          <button type="button" className="bx-btn" disabled={i < 0 || i >= L.length - 1} onClick={() => i >= 0 && i < L.length - 1 && go(`/bx/acc/accounts/${L[i + 1]!.accountId}`)}>{t('nextAccount')}<Icon name={ar ? 'chevStart' : 'chevEnd'} size={16} /></button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/reports')}><Icon name="chart" size={16} />{t('statements')}</button>
        </div>
      </Head>
      <div className="xa-split">
        <div>
          <section className="bx-panel xa-block" data-part="bxaccount.general">
            <h2 className="bx-h2 xa-pad">{t('general')}</h2>
            <dl className="xa-fields">
              <div><dt>{t('accountNo')}</dt><dd>{r.code}</dd></div>
              <div><dt>{t('kindCol')}</dt><dd><Badge tone={tone}>{t(kw)}</Badge></dd></div>
              <div><dt>{t('nameEn')}</dt><dd>{r.name}</dd></div>
              <div><dt>{t('nameAr')}</dt><dd>{r.nameAr ?? '—'}</dd></div>
              <div><dt>{t('normalSide')}</dt><dd>{creditSide(r.kind) ? t('creditWord') : t('debitWord')}</dd></div>
              <div><dt>{t('underHeading')}</dt><dd>{parent ? `${parent.code} · ${accName(parent, ar)}` : '—'}</dd></div>
              <div><dt>{t('currency')}</dt><dd>{r.currency}</dd></div>
              <div><dt>{t('postingWord')}</dt><dd>{r.isLeaf ? t('postingLeaf') : t('postingHeading')}</dd></div>
            </dl>
          </section>
          <section className="bx-panel" data-part="bxaccount.lines">
            <div className="xa-row-between xa-pad">
              <h2 className="bx-h2">{t('glEntries')}</h2>
              <div className="xa-chips" role="group" aria-label={t('source')}>
                <button type="button" className="bx-chip" aria-pressed={!src} onClick={() => setSrc(null)}>{t('all')}</button>
                {sources.map((x) => <button key={x} type="button" className="bx-chip" aria-pressed={src === x} onClick={() => setSrc(src === x ? null : x)}>{t(srcOf(x)[0])}</button>)}
              </div>
            </div>
            <div className="bx-tablewrap">
              <table className="bx-table xa-dense">
                <thead><tr><th scope="col">{t('postingDate')}</th><th scope="col">{t('entryNo')}</th><th scope="col">{t('source')}</th><th scope="col">{t('description')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th><th scope="col" className="bx-num">{t('balance')}</th></tr></thead>
                <tbody>
                  {shown.slice(0, limit).map((l, k) => { const [sw, st] = srcOf(l.sourceType ?? 'manual_journal'); return (
                    <tr key={l.lineId ?? k}>
                      <td className="bx-muted">{f.date(l.entryDate)}</td><td><EntryLink go={go} l={l} /></td><td><Badge tone={st}>{t(sw)}</Badge></td>
                      <td>{l.memo ?? '—'}</td><td className="bx-num">{blank(l.debitMinor)}</td><td className="bx-num">{blank(l.creditMinor)}</td><td className="bx-num">{sided(l.balanceMinor, t)}</td>
                    </tr>
                  ); })}
                  {!shown.length ? <tr><td colSpan={7} className="bx-muted">{!rows ? t('loading') : err ? t('failed', { why: err }) : t('noLines')}</td></tr> : null}
                </tbody>
              </table>
            </div>
            {shown.length > limit ? <p className="xa-pad"><button type="button" className="bx-btn bx-btn-ghost" onClick={() => setLimit(limit + 40)}>{t('showMore')}</button></p> : null}
          </section>
        </div>
        <aside className="bx-panel xa-side" data-part="bxaccount.side" aria-labelledby="xa-stat-h">
          <h2 className="bx-h2" id="xa-stat-h">{t('statistics')}</h2>
          <dl className="xa-stat">
            <div><dt>{t('balanceToday')}</dt><dd className="bx-num"><b>{sided(s.close, t)}</b></dd></div>
            <div><dt>{t('netThisMonth')}</dt><dd className="bx-num">{sided(net(ym), t)}</dd></div>
            <div><dt>{t('netThisYear')}</dt><dd className="bx-num">{sided(net(yr), t)}</dd></div>
            <div><dt>{t('totalDebit')}</dt><dd className="bx-num">{whole(s.dr)}</dd></div>
            <div><dt>{t('totalCredit')}</dt><dd className="bx-num">{whole(s.cr)}</dd></div>
            <div><dt>{t('lastMove')}</dt><dd>{moves.length ? f.date(moves[moves.length - 1]!.entryDate) : '—'}</dd></div>
            <div><dt>{t('linesCount')}</dt><dd className="bx-num">{moves.length}</dd></div>
          </dl>
        </aside>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ E: account statement, by month, printable
export function AccountE({ d, id, go }: AltProps) {
  const { t, ar } = useA();
  const f = useFmt();
  const { r, moves, opening, rows, err } = useAccount(d, id);
  const [from, setFrom] = useState(`${today().slice(0, 4)}-01-01`);
  const [to, setTo] = useState(today());
  if (!r) return <NotFound go={go} />;
  const dayBefore = new Date(new Date(`${from}T12:00:00Z`).getTime() - 86_400_000).toISOString().slice(0, 10);
  const open = balanceAt(moves, opening, dayBefore);
  const inRange = moves.filter((l) => l.entryDate.slice(0, 10) >= from && l.entryDate.slice(0, 10) <= to);
  const months = [...new Set(inRange.map((l) => l.entryDate.slice(0, 7)))].sort();
  const dr = inRange.reduce((n, l) => n + l.debitMinor, 0);
  const cr = inRange.reduce((n, l) => n + l.creditMinor, 0);
  const close = open + dr - cr;
  let run = open;
  return (
    <div className="bx-page xa-page">
      <Head part="bxaccount.title" go={go} trail={trail(t, `${r.code} ${accName(r, ar)}`)} kicker={t('accountStatement')} title={`${r.code} · ${accName(r, ar)}`}>
        <div className="xa-acts" data-part="bxaccount.actions">
          <button type="button" className="bx-btn" onClick={() => go(`/bx/acc/entries`)}><Icon name="list" size={16} />{t('journal')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
        </div>
      </Head>
      <div className="xa-filterbar" data-part="bxaccount.general">
        <label className="xa-fld"><span>{t('fromDate')}</span><DateInput value={from} max={to} onChange={(e) => setFrom(e.target.value || from)} /></label>
        <label className="xa-fld"><span>{t('toDate')}</span><DateInput value={to} min={from} onChange={(e) => setTo(e.target.value || to)} /></label>
        <div className="xa-seg-quick" role="group" aria-label={t('quickPeriods')}>
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => { setFrom(`${today().slice(0, 7)}-01`); setTo(today()); }}>{t('thisMonth')}</button>
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => { setFrom(`${today().slice(0, 4)}-01-01`); setTo(today()); }}>{t('thisYear')}</button>
        </div>
      </div>
      <article className="bx-panel xa-paper">
        <header className="xa-paper-head">
          <div><p className="bx-kicker">{t('accountStatement')}</p><h2 className="bx-h2">{r.code} · {accName(r, ar)}</h2></div>
          <p className="bx-small bx-muted">{t('periodFromTo', { from: f.date(from), to: f.date(to) })}<br />{t('printedOn', { date: f.date(today()) })}</p>
        </header>
        <div className="bx-tablewrap" data-part="bxaccount.lines">
          <table className="bx-table xa-dense xa-stmt">
            <thead><tr><th scope="col">{t('date')}</th><th scope="col">{t('entryNo')}</th><th scope="col">{t('description')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th><th scope="col" className="bx-num">{t('balance')}</th></tr></thead>
            <tbody>
              <tr className="xa-stmt-open"><td colSpan={5}>{t('openingOn', { date: f.date(from) })}</td><td className="bx-num">{sided(open, t)}</td></tr>
              {months.map((m) => {
                const ls = inRange.filter((l) => l.entryDate.startsWith(m));
                return (
                  <Fragment key={m}>
                    <tr className="xa-stmt-month"><th scope="rowgroup" colSpan={6}>{monthLong(m, ar)}</th></tr>
                    {ls.map((l, k) => { run += l.debitMinor - l.creditMinor; return (
                      <tr key={l.lineId ?? `${m}${k}`}><td className="bx-muted">{f.short(l.entryDate)}</td><td><EntryLink go={go} l={l} /></td><td>{l.memo ?? '—'}</td><td className="bx-num">{blank(l.debitMinor)}</td><td className="bx-num">{blank(l.creditMinor)}</td><td className="bx-num">{sided(run, t)}</td></tr>
                    ); })}
                    <tr className="xa-stmt-sub"><td colSpan={3}>{t('monthTotal', { month: monthLong(m, ar) })}</td><td className="bx-num">{whole(ls.reduce((n, l) => n + l.debitMinor, 0))}</td><td className="bx-num">{whole(ls.reduce((n, l) => n + l.creditMinor, 0))}</td><td /></tr>
                  </Fragment>
                );
              })}
              {!inRange.length ? <tr><td colSpan={6} className="bx-muted">{!rows ? t('loading') : err ? t('failed', { why: err }) : t('noLinesPeriod')}</td></tr> : null}
            </tbody>
            <tfoot data-part="bxaccount.totals"><tr><td colSpan={3}>{t('closingOn', { date: f.date(to) })}</td><td className="bx-num">{whole(dr)}</td><td className="bx-num">{whole(cr)}</td><td className="bx-num">{sided(close, t)}</td></tr></tfoot>
          </table>
        </div>
      </article>
    </div>
  );
}

// ------------------------------------------------------------------ F: balances month by month
export function AccountF({ d, id, go }: AltProps) {
  const { t, ar } = useA();
  const f = useFmt();
  const { r, moves, opening, rows, err } = useAccount(d, id);
  const [open, setOpen] = useState<string | null>(null);
  if (!r) return <NotFound go={go} />;
  const yr = today().slice(0, 4);
  const months = Array.from({ length: Number(today().slice(5, 7)) }, (_, k) => `${yr}-${String(k + 1).padStart(2, '0')}`);
  const startYear = balanceAt(moves, opening, `${Number(yr) - 1}-12-31`);
  const per = months.map((m) => {
    const ls = moves.filter((l) => l.entryDate.startsWith(m));
    const dr = ls.reduce((n, l) => n + l.debitMinor, 0);
    const cr = ls.reduce((n, l) => n + l.creditMinor, 0);
    return { m, ls, dr, cr, net: dr - cr, end: balanceAt(moves, opening, `${m}-31`) };
  });
  const maxNet = Math.max(1, ...per.map((p) => Math.abs(p.net)));
  const yDr = per.reduce((n, p) => n + p.dr, 0);
  const yCr = per.reduce((n, p) => n + p.cr, 0);
  return (
    <div className="bx-page xa-page">
      <Head part="bxaccount.title" go={go} trail={trail(t, `${r.code} ${accName(r, ar)}`)} kicker={<>{t('accountBalances')} · {yr}</>} title={<>{r.code} <span className="xa-title-sub">{accName(r, ar)}</span></>}>
        <div className="xa-acts" data-part="bxaccount.actions">
          <button type="button" className="bx-btn" onClick={() => go('/bx/acc/accounts')}>{t('backToAccounts')}</button>
        </div>
      </Head>
      <div className="xa-kpis" data-part="bxaccount.totals">
        <div><span>{t('openingOfYear')}</span><b className="bx-num">{sided(startYear, t)}</b></div>
        <div><span>{t('yearDebit')}</span><b className="bx-num">{whole(yDr)}</b></div>
        <div><span>{t('yearCredit')}</span><b className="bx-num">{whole(yCr)}</b></div>
        <div><span>{t('balanceToday')}</span><b className="bx-num">{sided(startYear + yDr - yCr, t)}</b></div>
      </div>
      <section className="bx-panel xa-pad xa-block" data-part="bxaccount.general">
        <h2 className="bx-h3">{t('debitCreditByMonth')}</h2>
        <Bars labels={months.map((m) => monthShort(m, ar))} series={[{ name: t('debit'), values: per.map((p) => p.dr / 100), tone: 'a' }, { name: t('credit'), values: per.map((p) => p.cr / 100), tone: 'b' }]} height={140} />
      </section>
      <div className="bx-panel bx-tablewrap" data-part="bxaccount.lines">
        <table className="bx-table xa-dense">
          <thead><tr><th scope="col">{t('period')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th><th scope="col" className="bx-num">{t('netChange')}</th><th scope="col">{t('shareCol')}</th><th scope="col" className="bx-num">{t('balanceAtEnd')}</th></tr></thead>
          <tbody>
            {per.map((p) => { const isOpen = open === p.m; return (
              <Fragment key={p.m}>
                <tr>
                  <td><button type="button" className="xa-treebtn" aria-expanded={isOpen} disabled={!p.ls.length} onClick={() => setOpen(isOpen ? null : p.m)}><Icon name={isOpen ? 'chevDown' : ar ? 'chevStart' : 'chevEnd'} size={14} />{monthLong(p.m, ar)}</button></td>
                  <td className="bx-num">{blank(p.dr)}</td><td className="bx-num">{blank(p.cr)}</td><td className="bx-num">{sided(p.net, t)}</td>
                  <td><span className={`xa-netbar${p.net < 0 ? ' cr' : ''}`} aria-hidden="true"><span style={{ inlineSize: `${(Math.abs(p.net) / maxNet) * 100}%` }} /></span></td>
                  <td className="bx-num"><b>{sided(p.end, t)}</b></td>
                </tr>
                {isOpen ? (
                  <tr className="xa-expanded"><td colSpan={6}>
                    <table className="bx-table xa-dense xa-inner">
                      <thead><tr><th scope="col">{t('date')}</th><th scope="col">{t('entryNo')}</th><th scope="col">{t('description')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th></tr></thead>
                      <tbody>{p.ls.map((l, k) => <tr key={l.lineId ?? k}><td className="bx-muted">{f.short(l.entryDate)}</td><td><EntryLink go={go} l={l} /></td><td>{l.memo ?? '—'}</td><td className="bx-num">{blank(l.debitMinor)}</td><td className="bx-num">{blank(l.creditMinor)}</td></tr>)}</tbody>
                    </table>
                  </td></tr>
                ) : null}
              </Fragment>
            ); })}
            {!rows ? <tr><td colSpan={6} className="bx-muted">{t('loading')}</td></tr> : err ? <tr><td colSpan={6} className="bx-muted">{t('failed', { why: err })}</td></tr> : null}
          </tbody>
          <tfoot><tr><td>{t('yearToDate')}</td><td className="bx-num">{whole(yDr)}</td><td className="bx-num">{whole(yCr)}</td><td className="bx-num">{sided(yDr - yCr, t)}</td><td /><td className="bx-num">{sided(startYear + yDr - yCr, t)}</td></tr></tfoot>
        </table>
      </div>
      <p className="bx-small bx-muted">{t('periodLead')}</p>
    </div>
  );
}

