import { useState } from 'react';
import type { TrialBalanceRow } from '@erp/shared';
import { Icon } from '../../icons';
import { Bars, Kpis, Spark } from '../../kit/viz';
import { whole } from '../../Shell';
import { customerName } from '../../ui';
import type { AltProps } from '../kit';
import { Head, type M, SampleNote, Signed, To, useM } from './common';
import { accName, accountsOf, allPayments, bankState, type BankState, DAY, daysAgo, forecast, signed, sum, weekly } from './facts';

// Bank and cash accounts, three new versions:
// D: Xero-style account cards: the balance in the books against the bank, and how many items wait to be matched.
// E: Dynamics 365-style bank workspace: count tiles, the accounts grid with the last matched date, and money in and out by month.
// F: Business Central-style cash flow forecast: cash by day from today, from the invoices and bills that fall due.

const S = 'bxbank';
type Acc = { r: TrialBalanceRow; s: BankState };
const accs = (d: AltProps['d']): Acc[] => accountsOf(d).map((r) => ({ r, s: bankState(d, r) }));
const nameOf = (m: M, r: TrialBalanceRow) => accName(r, r.code, m.ar);
const kindBadge = (m: M, a: Acc) => <span className={`bx-badge bx-badge-${a.s.cash ? 'done' : 'info'}`}>{m.t(a.s.cash ? 'cashBox' : 'bankAcc')}</span>;
const MatchBtn = ({ m, go }: { m: M; go: AltProps['go'] }) => (
  <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/reconcile')}><Icon name="check" size={16} />{m.t('matchBank')}</button>
);

// ---------- D: account cards ----------
export function BankD({ d, go }: AltProps) {
  const m = useM();
  const [kind, setKind] = useState<'all' | 'bank' | 'cash'>('all');
  const all = accs(d);
  const shown = all.filter((a) => kind === 'all' || (kind === 'cash') === a.s.cash);
  const banks = all.filter((a) => !a.s.cash);
  return (
    <div className="bx-page bx-wide xy-page">
      <Head m={m} go={go} screen={S} crumbs={[{ label: m.t('bank') }]} kicker={m.t('accountsKicker')} title={m.t('bank')} sub={m.t('cardsSub')} actions={<MatchBtn m={m} go={go} />} />
      <section className="xy-band" data-part={`${S}.band`} aria-label={m.t('summary')}>
        <Kpis items={[
          { label: m.t('inBooks'), value: whole(sum(all, (a) => a.r.closingMinor)) },
          { label: m.t('bankSaysAll'), value: whole(sum(banks, (a) => a.s.bankSays ?? 0)) },
          { label: m.t('toMatch'), value: String(sum(banks, (a) => a.s.toMatch)), tone: sum(banks, (a) => a.s.toMatch) ? 'warn' : 'ok' },
        ]} />
      </section>
      <div className="xy-filterbar" data-part={`${S}.views`}>
        <div className="bx-seg" role="group" aria-label={m.t('show')}>
          {(['all', 'bank', 'cash'] as const).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{m.t(k === 'all' ? 'all' : k === 'bank' ? 'bankAccs' : 'cashBoxes')}</button>)}
        </div>
      </div>
      <div className="xy-cards" data-part={`${S}.table`}>
        {shown.map(({ r, s }) => {
          const wk = weekly(s.ps, 8);
          let run = 0;
          const trend = wk.map((w) => (run += w.in - w.out));
          return (
            <article key={r.accountId} className="bx-panel xy-card" aria-labelledby={`xy-c-${r.code}`}>
              <header className="xy-card-head">
                <div><h2 className="bx-h2" id={`xy-c-${r.code}`}><To go={go} to={`/bx/money/bank/${r.accountId}`}>{nameOf(m, r)}</To></h2><p className="bx-muted bx-small">{r.code}{s.cash ? '' : ` · •••• ${s.last4}`}</p></div>
                {kindBadge(m, { r, s })}
              </header>
              <dl className="xy-card-figs">
                <div><dt>{m.t('inBooks')}</dt><dd className="bx-num">{whole(r.closingMinor)}</dd></div>
                {s.cash ? <div><dt>{m.t('statement')}</dt><dd className="bx-muted bx-small">{m.t('noStatementCash')}</dd></div> : <div><dt>{m.t('bankSays')}</dt><dd className="bx-num">{whole(s.bankSays ?? 0)}</dd></div>}
                {s.cash ? null : <div><dt>{m.t('difference')}</dt><dd className="bx-num">{s.diff ? <span className="xy-warn-amt">{whole(Math.abs(s.diff))}</span> : <span className="xy-tick">✓ {m.t('agrees')}</span>}</dd></div>}
              </dl>
              <div className="xy-card-trend"><span className="bx-small bx-muted">{m.t('net8Weeks')}</span><Spark values={trend} /></div>
              <footer className="xy-card-foot">
                {s.cash
                  ? <button type="button" className="bx-btn" onClick={() => go(`/bx/money/bank/${r.accountId}`)}>{m.t('openAccount')}</button>
                  : <button type="button" className={`bx-btn ${s.toMatch ? 'bx-btn-primary' : ''}`} onClick={() => go('/bx/soon/reconcile')}>{s.toMatch ? m.t('matchN', { n: s.toMatch }) : m.t('nothingToMatch')}</button>}
                <span className="bx-muted bx-small">{s.cash ? m.t(s.ps.length === 1 ? 'payment1' : 'paymentsN', { n: s.ps.length }) : m.t('lastMatched', { date: m.f.date(s.matchedAt) })}</span>
              </footer>
            </article>
          );
        })}
        {shown.length ? null : <p className="bx-muted">{m.t('noneFound')}</p>}
      </div>
      <SampleNote m={m} text={m.t('bankSampleNote')} />
    </div>
  );
}

// ---------- E: bank workspace ----------
export function BankE({ d, go }: AltProps) {
  const m = useM();
  const [only, setOnly] = useState<'all' | 'stale' | 'uncleared'>('all');
  const all = accs(d);
  const stale = (a: Acc) => !a.s.cash && daysAgo(a.s.matchedAt) > 30;
  const unc = all.flatMap((a) => a.s.uncleared);
  const ps = allPayments(d);
  const week = ps.filter((p) => daysAgo(p.date) < 7);
  const shown = all.filter((a) => (only === 'stale' ? stale(a) : only === 'uncleared' ? a.s.uncleared.length > 0 : true));
  const months = [...new Set(ps.map((p) => p.date.slice(0, 7)))].sort().slice(-6);
  const pick = (k: typeof only) => setOnly(only === k ? 'all' : k);
  return (
    <div className="bx-page bx-wide xy-page">
      <Head m={m} go={go} screen={S} crumbs={[{ label: m.t('bank') }]} kicker={m.t('workspace')} title={m.t('bankWorkspace')} sub={m.t('workspaceSub')} actions={<MatchBtn m={m} go={go} />} />
      <section className="xy-tiles" data-part={`${S}.band`} aria-label={m.t('summary')}>
        <div className="xy-tile"><span>{m.t('totalCash')}</span><b className="bx-num">{whole(sum(all, (a) => a.r.closingMinor))}</b><small className="bx-muted">{m.t('accountsN', { n: all.length })}</small></div>
        <button type="button" className="xy-tile" aria-pressed={only === 'stale'} onClick={() => pick('stale')}><span>{m.t('notMatched30')}</span><b className={`bx-num ${all.some(stale) ? 'bx-bad' : ''}`}>{all.filter(stale).length}</b><small className="bx-muted">{m.t('tileFilter')}</small></button>
        <button type="button" className="xy-tile" aria-pressed={only === 'uncleared'} onClick={() => pick('uncleared')}><span>{m.t('notOnStatementYet')}</span><b className="bx-num">{unc.length}</b><small className="bx-muted">{whole(sum(unc, (p) => Math.abs(signed(p))))}</small></button>
        <div className="xy-tile"><span>{m.t('thisWeek')}</span><b className="bx-num"><Signed m={m} minor={sum(week, signed)} whole /></b><small className="bx-muted">{m.t('inOutN', { a: week.filter((p) => p.dir === 'in').length, b: week.filter((p) => p.dir === 'out').length })}</small></div>
      </section>
      <div className="xy-ws">
        <section className="bx-panel" aria-labelledby="xy-be-grid" data-part={`${S}.table`}>
          <header className="bx-panel-head"><h2 className="bx-h2" id="xy-be-grid">{m.t('accounts')}</h2>{only !== 'all' ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setOnly('all')}><Icon name="x" size={14} />{m.t('showAll')}</button> : null}</header>
          <div className="bx-tablewrap">
            <table className="bx-table">
              <thead><tr><th scope="col">{m.t('account')}</th><th scope="col">{m.t('kind')}</th><th scope="col" className="bx-num">{m.t('balance')}</th><th scope="col">{m.t('lastMatchedCol')}</th><th scope="col" className="bx-num">{m.t('notOnStatementYet')}</th><th scope="col">{m.t('status')}</th></tr></thead>
              <tbody>{shown.map((a) => (
                <tr key={a.r.accountId} className="xy-click" onClick={() => go(`/bx/money/bank/${a.r.accountId}`)}>
                  <td><To go={go} to={`/bx/money/bank/${a.r.accountId}`}>{a.r.code} · {nameOf(m, a.r)}</To></td><td>{kindBadge(m, a)}</td><td className="bx-num">{whole(a.r.closingMinor)}</td>
                  <td>{a.s.cash ? '—' : <>{m.f.date(a.s.matchedAt)} <span className="bx-muted bx-small">· {m.t('daysAgoN', { n: daysAgo(a.s.matchedAt) })}</span></>}</td>
                  <td className="bx-num">{a.s.cash ? '—' : a.s.uncleared.length}</td>
                  <td>{a.s.cash ? <span className="bx-muted">{m.t('noStatementCash')}</span> : stale(a) ? <span className="bx-badge bx-badge-bad">{m.t('matchDue')}</span> : <span className="bx-badge bx-badge-ok">{m.t('upToDate')}</span>}</td>
                </tr>
              ))}{shown.length ? null : <tr><td colSpan={6} className="bx-muted">{m.t('noneFound')}</td></tr>}</tbody>
            </table>
          </div>
        </section>
        <aside className="bx-panel xy-pad" data-part={`${S}.side`} aria-labelledby="xy-be-links">
          <h2 className="bx-h3" id="xy-be-links">{m.t('related')}</h2>
          <ul className="xy-links">
            <li><To go={go} to="/bx/money/payments">{m.t('payments')}</To></li>
            <li><To go={go} to="/bx/acc/entries">{m.t('journal')}</To></li>
            <li><To go={go} to="/bx/acc/accounts">{m.t('trialBalance')}</To></li>
            <li><To go={go} to="/bx/soon/reconcile">{m.t('matchBank')}</To></li>
          </ul>
        </aside>
      </div>
      <section className="bx-panel xy-pad" aria-labelledby="xy-be-chart">
        <h2 className="bx-h2" id="xy-be-chart">{m.t('byMonth')}</h2>
        <Bars height={140} labels={months.map((k) => m.f.month(k))} series={[{ name: m.t('moneyIn'), values: months.map((k) => sum(ps.filter((p) => p.dir === 'in' && p.date.startsWith(k)), (p) => p.amountMinor)), tone: 'a' }, { name: m.t('moneyOut'), values: months.map((k) => sum(ps.filter((p) => p.dir === 'out' && p.date.startsWith(k)), (p) => p.amountMinor)), tone: 'b' }]} />
        <div className="bx-tablewrap">
          <table className="bx-table bx-small">
            <thead><tr><th scope="col">{m.t('month')}</th>{months.map((k) => <th key={k} scope="col" className="bx-num">{m.f.month(k)}</th>)}</tr></thead>
            <tbody>
              <tr><th scope="row">{m.t('moneyIn')}</th>{months.map((k) => <td key={k} className="bx-num">{whole(sum(ps.filter((p) => p.dir === 'in' && p.date.startsWith(k)), (p) => p.amountMinor))}</td>)}</tr>
              <tr><th scope="row">{m.t('moneyOut')}</th>{months.map((k) => <td key={k} className="bx-num">{whole(sum(ps.filter((p) => p.dir === 'out' && p.date.startsWith(k)), (p) => p.amountMinor))}</td>)}</tr>
            </tbody>
          </table>
        </div>
      </section>
      <SampleNote m={m} text={m.t('bankSampleNote')} />
    </div>
  );
}

// ---------- F: cash flow forecast ----------
function CashLine({ m, rows, start }: { m: M; rows: { day: string; close: number }[]; start: number }) {
  const vals = [start, ...rows.map((r) => r.close)];
  const max = Math.max(...vals, 0), min = Math.min(...vals, 0);
  const H = 40, span = max - min || 1;
  const y = (v: number) => H - 2 - ((v - min) / span) * (H - 4);
  const xOf = (i: number) => (i / Math.max(1, vals.length - 1)) * 100;
  const pts = vals.map((v, i) => `${xOf(i)},${y(v)}`).join(' ');
  return (
    <figure className="xy-line">
      <svg viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" role="img" aria-label={m.t('cashByDay')}>
        {min < 0 ? <line className="xy-line-zero" x1="0" x2="100" y1={y(0)} y2={y(0)} /> : null}
        <polyline points={pts} />
        {vals.map((v, i) => <circle key={i} cx={xOf(i)} cy={y(v)} r="0.9"><title>{`${i ? m.f.short(rows[i - 1]!.day) : m.t('today')} · ${whole(v)}`}</title></circle>)}
      </svg>
      <figcaption className="xy-line-x"><span>{m.t('today')}</span><span>{rows.length ? m.f.short(rows[rows.length - 1]!.day) : ''}</span></figcaption>
    </figure>
  );
}
export function BankF({ d, go }: AltProps) {
  const m = useM();
  const [days, setDays] = useState<14 | 30 | 60>(30);
  const [lateToday, setLateToday] = useState(true);
  const fc = forecast(d, days, lateToday);
  const moving = fc.rows.filter((r) => r.items.length);
  const inT = sum(fc.rows, (r) => r.in), outT = sum(fc.rows, (r) => r.out);
  const partyName = (x: (typeof fc.late)[number]) => (x.dir === 'in' ? customerName(d, x.partyId) : d.suppliers.find((s) => s.id === x.partyId)?.name ?? x.partyId);
  return (
    <div className="bx-page bx-wide xy-page">
      <Head m={m} go={go} screen={S} crumbs={[{ label: m.t('bank') }]} kicker={m.t('forecastKicker')} title={m.t('cashForecast')} sub={m.t('forecastSub')}
        actions={<button type="button" className="bx-btn" onClick={() => go('/bx/money/payments')}>{m.t('payments')}</button>} />
      <div className="xy-filterbar" data-part={`${S}.filters`}>
        <div className="bx-seg" role="group" aria-label={m.t('period')}>
          {([14, 30, 60] as const).map((k) => <button key={k} type="button" aria-pressed={days === k} onClick={() => setDays(k)}>{m.t('nextDays', { n: k })}</button>)}
        </div>
        <label className="xy-check"><input type="checkbox" checked={lateToday} onChange={(e) => setLateToday(e.target.checked)} />{m.t('lateAsToday')}</label>
      </div>
      <section className="xy-band" data-part={`${S}.band`} aria-label={m.t('summary')}>
        <Kpis items={[
          { label: m.t('cashToday'), value: whole(fc.start) },
          { label: m.t('expectedIn'), value: whole(inT), tone: 'ok' },
          { label: m.t('expectedOut'), value: whole(outT) },
          { label: m.t('cashAtEnd', { n: days }), value: whole(fc.end), tone: fc.end < 0 ? 'bad' : undefined },
          { label: m.t('lowestPoint'), value: whole(fc.low), tone: fc.low < 0 ? 'bad' : fc.low < fc.start / 4 ? 'warn' : undefined },
        ]} />
        <div className="bx-panel xy-pad">
          <h2 className="bx-h3">{m.t('cashByDay')}</h2>
          <CashLine m={m} rows={fc.rows} start={fc.start} />
          {fc.low < 0 ? <p className="bx-bad bx-small"><span aria-hidden="true">! </span>{m.t('goesBelowZero')}</p> : null}
        </div>
      </section>
      <div className="xy-ws">
        <section className="bx-panel" aria-labelledby="xy-bf-days" data-part={`${S}.table`}>
          <header className="bx-panel-head"><h2 className="bx-h2" id="xy-bf-days">{m.t('daysWithMoves')}</h2><span className="bx-muted bx-small">{m.t('daysN', { n: moving.length })}</span></header>
          <div className="bx-tablewrap">
            <table className="bx-table">
              <thead><tr><th scope="col">{m.t('date')}</th><th scope="col">{m.t('what')}</th><th scope="col" className="bx-num">{m.t('expectedIn')}</th><th scope="col" className="bx-num">{m.t('expectedOut')}</th><th scope="col" className="bx-num">{m.t('cashEndOfDay')}</th></tr></thead>
              <tbody>
                <tr className="xy-dayrow"><th scope="row">{m.t('today')}</th><td className="bx-muted">{m.t('startBalance')}</td><td /><td /><td className="bx-num"><b>{whole(fc.start)}</b></td></tr>
                {moving.map((r) => (
                  <tr key={r.day}>
                    <th scope="row">{m.f.date(r.day)}</th>
                    <td><ul className="xy-inline">{r.items.map((x) => <li key={x.id}><To go={go} to={x.to}>{x.number}</To>{x.late ? <span className="bx-bad bx-small"> ({m.t('late')})</span> : null}</li>)}</ul></td>
                    <td className="bx-num xy-in">{r.in ? whole(r.in) : ''}</td><td className="bx-num">{r.out ? whole(r.out) : ''}</td>
                    <td className={`bx-num ${r.close < 0 ? 'bx-bad' : ''}`}><b>{whole(r.close)}</b></td>
                  </tr>
                ))}
                {moving.length ? null : <tr><td colSpan={5} className="bx-muted">{m.t('nothingDue')}</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <aside className="bx-panel xy-pad" data-part={`${S}.side`} aria-labelledby="xy-bf-late">
          <h2 className="bx-h3" id="xy-bf-late">{m.t('lateItems', { n: fc.late.length })}</h2>
          <p className="bx-muted bx-small">{lateToday ? m.t('lateCounted') : m.t('lateNotCounted')}</p>
          {fc.late.length ? <ul className="xy-mini">{fc.late.map((x) => (
            <li key={x.id}><span><To go={go} to={x.to}>{x.number}</To><small className="bx-muted"> · {partyName(x)} · {m.t('daysLateN', { n: Math.max(0, Math.floor((Date.now() - new Date(x.due).getTime()) / DAY)) })}</small></span><Signed m={m} minor={x.dir === 'in' ? x.amountMinor : -x.amountMinor} whole /></li>
          ))}</ul> : <p className="bx-muted bx-small">{m.t('noneLate')}</p>}
        </aside>
      </div>
      <SampleNote m={m} text={m.t('forecastNote')} />
    </div>
  );
}
