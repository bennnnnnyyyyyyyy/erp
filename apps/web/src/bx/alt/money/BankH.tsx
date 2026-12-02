import { useState } from 'react';
import { SortTh, useSort } from '../sales/shared';
import { customerName } from '../../ui';
import type { AltProps } from '../kit';
import { Head, SampleNote, Signed, To } from './common';
import { forecast, sum } from './facts';
import { accsOf, accTo, EGP, Fig, nameOf, Src, useM2, verdictOf, VerdictBadge } from './m2bshared';

// Bank and cash, H: the cash position ahead. Today's money in bank and cash (from the books), plus what customers should pay us and
// minus what we must pay, in the next 14 days (from the open invoices and bills, by due date), said in words first. Two weeks side by
// side, then every item due, in one sortable table. Different from F (a 14/30/60-day forecast by day): this one gives the verdict
// and the two weeks, and keeps the late items apart unless you count them.

const S = 'bxbank';
const DAYS = 14;
type Col = 'due' | 'doc' | 'who' | 'in' | 'out';

export function BankH({ d, go }: AltProps) {
  const m = useM2();
  const [lateToday, setLateToday] = useState(false);
  const [dir, setDir] = useState<'all' | 'in' | 'out'>('all');
  const { s: sort, by, press } = useSort<Col>('due', true);
  const accs = accsOf(d);
  const fc = forecast(d, DAYS, lateToday);
  const inT = sum(fc.rows, (r) => r.in), outT = sum(fc.rows, (r) => r.out);
  const lowRow = fc.low < fc.start ? fc.rows.find((r) => r.close === fc.low) : undefined;
  const lowDate = lowRow ? m.f.date(lowRow.day) : m.t('today');
  const weeks = [fc.rows.slice(0, 7), fc.rows.slice(7, 14)].map((rows, k) => ({ k, rows, in: sum(rows, (r) => r.in), out: sum(rows, (r) => r.out), close: rows.length ? rows[rows.length - 1]!.close : fc.start }));
  // The table lists exactly the items the forecast counts, so its totals are the figures on top.
  const late = fc.late;
  const rows = fc.rows.flatMap((r) => r.items).filter((x) => dir === 'all' || x.dir === dir);
  const party = (x: (typeof rows)[number]) => (x.dir === 'in' ? customerName(d, x.partyId) : d.suppliers.find((s) => s.id === x.partyId)?.name ?? x.partyId);
  const sorted = by(rows, (x, k) => (k === 'due' ? x.due : k === 'doc' ? x.number : k === 'who' ? party(x) : k === 'in' ? (x.dir === 'in' ? x.amountMinor : 0) : x.dir === 'out' ? x.amountMinor : 0));
  const lateIn = sum(late.filter((x) => x.dir === 'in'), (x) => x.amountMinor), lateOut = sum(late.filter((x) => x.dir === 'out'), (x) => x.amountMinor);
  const tone = fc.low < 0 ? 'bad' : fc.end < fc.start ? 'warn' : 'ok';
  const say = fc.low < 0
    ? m.t('hSayBelow', { date: lowDate, amt: EGP(-fc.low) })
    : m.t(fc.end === fc.start ? 'hSaySame' : fc.end > fc.start ? 'hSayUp' : 'hSayDown', { start: EGP(fc.start), end: EGP(fc.end), diff: EGP(Math.abs(fc.end - fc.start)), n: DAYS });
  return (
    <div className="bx-page bx-wide xm2b-page">
      <Head m={m} go={go} screen={S} crumbs={[{ label: m.t('bank') }]} kicker={m.t('hKicker')} title={m.t('hTitle')} sub={m.t('hSub')}
        actions={<><button type="button" className="bx-btn" onClick={() => go('/bx/sales/invoices')}>{m.t('hInvoices')}</button><button type="button" className="bx-btn" onClick={() => go('/bx/buy/bills')}>{m.t('hBills')}</button></>} />
      <section className={`xm2b-band xm2b-band-${tone}`} data-part={`${S}.band`} aria-label={m.t('summary')}>
        <p className="xm2b-band-say"><span aria-hidden="true">{tone === 'ok' ? '✓ ' : '! '}</span>{say}</p>
        <p className="bx-small">{m.t('hSayLow', { amt: EGP(fc.low), date: lowDate })}</p>
        <dl className="xm2b-figs xm2b-figs-row">
          <Fig label={m.t('cashToday')} value={EGP(fc.start)} src={<Src m={m} k="books" />} big />
          <Fig label={m.t('hDueIn')} value={<span className="xy-in">+ {EGP(inT)}</span>} src={<span className="xm2b-src">{m.t('srcInvoices')}</span>} />
          <Fig label={m.t('hDueOut')} value={<>− {EGP(outT)}</>} src={<span className="xm2b-src">{m.t('srcBills')}</span>} />
          <Fig label={m.t('cashAtEnd', { n: DAYS })} value={<span className={fc.end < 0 ? 'bx-bad' : undefined}>{EGP(fc.end)}</span>} big />
        </dl>
      </section>
      <div className="xm2b-split">
        <section className="xm2b-weeks" aria-label={m.t('hTwoWeeks')} data-part={`${S}.views`}>
          {weeks.map((w) => (
            <div key={w.k} className={`bx-panel xm2b-week ${w.close < 0 ? 'xm2b-week-bad' : ''}`}>
              <h2 className="bx-h3">{m.t(w.k ? 'hWeek2' : 'hWeek1')} <small className="bx-muted">{w.rows.length ? `${m.f.short(w.rows[0]!.day)} – ${m.f.short(w.rows[w.rows.length - 1]!.day)}` : ''}</small></h2>
              <dl className="xm2b-wk">
                <div><dt>{m.t('hDueIn')}</dt><dd className="bx-num xy-in">+ {EGP(w.in)}</dd></div>
                <div><dt>{m.t('hDueOut')}</dt><dd className="bx-num">− {EGP(w.out)}</dd></div>
                <div className="xm2b-wk-end"><dt>{m.t('hCashAfter')}</dt><dd className="bx-num"><b className={w.close < 0 ? 'bx-bad' : undefined}>{EGP(w.close)}</b></dd></div>
              </dl>
              <p className="bx-small bx-muted">{w.in === 0 && w.out === 0 ? m.t('hWeekQuiet') : w.in >= w.out ? m.t('hWeekMoreIn', { amt: EGP(w.in - w.out) }) : m.t('hWeekMoreOut', { amt: EGP(w.out - w.in) })}</p>
            </div>
          ))}
        </section>
        <aside className="bx-panel xy-pad xm2b-today" data-part={`${S}.side`} aria-labelledby="xm2b-h-today">
          <h2 className="bx-h3" id="xm2b-h-today">{m.t('hTodayBy')} <Src m={m} k="books" /></h2>
          <ul className="xm2b-list">
            {accs.map((a) => { const v = verdictOf(m, a); return (
              <li key={a.r.accountId}><span className="xm2b-grow"><To go={go} to={accTo(a.r)}>{nameOf(m, a.r)}</To> <VerdictBadge m={m} v={v} /></span><b className="bx-num">{EGP(a.r.closingMinor)}</b></li>
            ); })}
            <li className="xm2b-list-total"><span className="xm2b-grow">{m.t('total')}</span><b className="bx-num">{EGP(fc.start)}</b></li>
          </ul>
        </aside>
      </div>
      <section className="bx-panel" aria-labelledby="xm2b-h-due" data-part={`${S}.table`}>
        <header className="bx-panel-head xm2b-panel-head">
          <h2 className="bx-h2" id="xm2b-h-due">{m.t('hDueTable', { n: DAYS })}</h2>
          <div className="xy-filterbar" data-part={`${S}.filters`}>
            <div className="bx-seg" role="group" aria-label={m.t('direction')}>
              <button type="button" aria-pressed={dir === 'all'} onClick={() => setDir('all')}>{m.t('all')}</button>
              <button type="button" aria-pressed={dir === 'in'} onClick={() => setDir('in')}>{m.t('hDueIn')}</button>
              <button type="button" aria-pressed={dir === 'out'} onClick={() => setDir('out')}>{m.t('hDueOut')}</button>
            </div>
            <label className="xy-check"><input type="checkbox" checked={lateToday} onChange={(e) => setLateToday(e.target.checked)} />{m.t('hCountLate', { n: late.length })}</label>
          </div>
        </header>
        <div className="bx-tablewrap">
          <table className="bx-table xm2b-table">
            <thead><tr>
              <SortTh col="due" s={sort} press={press} label={m.t('dueOn')} />
              <SortTh col="doc" s={sort} press={press} label={m.t('hDoc')} text />
              <SortTh col="who" s={sort} press={press} label={m.t('party')} text />
              <SortTh col="in" s={sort} press={press} label={m.t('hDueIn')} num />
              <SortTh col="out" s={sort} press={press} label={m.t('hDueOut')} num />
            </tr></thead>
            <tbody>
              {sorted.map((x) => (
                <tr key={`${x.dir}-${x.id}`} className={x.late ? 'xm2b-row-late' : undefined}>
                  <td className="xm2b-nowrap">{m.f.date(x.due)}{x.late ? <small className="bx-bad"> · {m.t('late')}</small> : null}</td>
                  <td className="xm2b-nowrap"><To go={go} to={x.to}>{x.number}</To></td>
                  <td>{party(x)}</td>
                  <td className="bx-num xy-in">{x.dir === 'in' ? EGP(x.amountMinor) : ''}</td>
                  <td className="bx-num">{x.dir === 'out' ? EGP(x.amountMinor) : ''}</td>
                </tr>
              ))}
              {sorted.length ? null : <tr><td colSpan={5} className="bx-muted">{m.t('nothingDue')}</td></tr>}
            </tbody>
            <tfoot><tr><td colSpan={3}>{m.t('total')} · {m.t('countN', { n: sorted.length })}</td><td className="bx-num">{EGP(sum(sorted.filter((x) => x.dir === 'in'), (x) => x.amountMinor))}</td><td className="bx-num">{EGP(sum(sorted.filter((x) => x.dir === 'out'), (x) => x.amountMinor))}</td></tr></tfoot>
          </table>
        </div>
      </section>
      <p className="xm2b-recon" role="note">
        <b>{m.t('hLateHead')}</b>{' '}
        {late.length ? <>{m.t('hLateLine', { n: late.length, ins: EGP(lateIn), outs: EGP(lateOut) })} <Signed m={m} minor={lateIn - lateOut} whole /> · {m.t(lateToday ? 'lateCounted' : 'lateNotCounted')}</> : m.t('noneLate')}
      </p>
      <SampleNote m={m} text={m.t('forecastNote')} />
    </div>
  );
}
