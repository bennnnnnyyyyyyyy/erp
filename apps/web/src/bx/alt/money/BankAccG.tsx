import { useState } from 'react';
import { Icon } from '../../icons';
import { Bars, Meter, ShareBars } from '../../kit/viz';
import { SortTh, useSort } from '../sales/shared';
import type { AltProps } from '../kit';
import { Head, NotFound, SampleNote, Signed, To } from './common';
import { cleared, daysAgo, sum, weekly } from './facts';
import { accsOf, CASH_LIMIT, EGP, Fig, nameOf, ReconLine, reconOf, Src, toMatchOf, useM2, verdictOf, VerdictBadge } from './m2bshared';

// A bank account, G: Ben's pick F, with one source per figure. The top is the books only (opening + in − out = balance, all from
// the trial balance). The "to match" list is new: every item since the last match, oldest first, with whether the bank shows it yet.
// The charts are the sample payments only, and say so; one line under them says how far the books and the sample payments differ,
// and why (critique: F put book totals beside sample-payment totals that disagree).

const S = 'bxbankacc';
type Col = 'date' | 'ref' | 'who' | 'bank' | 'amt';

export function BankAccG({ d, id, go }: AltProps) {
  const m = useM2();
  const [who, setWho] = useState<'in' | 'out'>('in');
  const { s: sort, by, press } = useSort<Col>('date', true);
  const a = accsOf(d).find((x) => x.r.accountId === id);
  if (!a) return <NotFound m={m} go={go} to="/bx/money/bank" />;
  const { r, s } = a;
  const name = nameOf(m, r);
  const v = verdictOf(m, a);
  const items = toMatchOf(m, a, cleared);
  const sorted = by(items, (x, k) => (k === 'date' ? x.date : k === 'ref' ? x.ref : k === 'who' ? x.who : k === 'bank' ? Number(x.onBank) : x.minor));
  const wk = weekly(s.ps, 8);
  const wIn = sum(wk, (w) => w.in), wOut = sum(wk, (w) => w.out), moreInWeeks = wk.filter((w) => w.in > w.out).length;
  const pIn = sum(s.ps.filter((p) => p.dir === 'in'), (p) => p.amountMinor), pOut = sum(s.ps.filter((p) => p.dir === 'out'), (p) => p.amountMinor);
  const byParty = new Map<string, { to: string; v: number }>();
  for (const p of s.ps.filter((p) => p.dir === who)) { const e = byParty.get(p.party); byParty.set(p.party, { to: p.partyTo, v: (e?.v ?? 0) + p.amountMinor }); }
  const partyRows = [...byParty.entries()].sort((x, y) => y[1].v - x[1].v).slice(0, 5);
  const whoTotal = who === 'in' ? pIn : pOut;
  const top = partyRows[0];
  return (
    <div className="bx-page bx-wide xm2b-page">
      <Head m={m} go={go} screen={S} crumbs={[{ label: m.t('bank'), to: '/bx/money/bank' }, { label: name }]} kicker={m.t(s.cash ? 'cashBox' : 'bankAcc')} title={name}
        sub={<><VerdictBadge m={m} v={v} /> {v.text}</>}
        actions={<>{s.cash ? null : <button type="button" className={`bx-btn ${items.length ? 'bx-btn-primary' : ''}`} onClick={() => go('/bx/soon/reconcile')}><Icon name="check" size={16} />{m.t('matchBank')}</button>}<button type="button" className="bx-btn" onClick={() => go(`/bx/acc/accounts/${r.accountId}`)}><Icon name="book" size={16} />{m.t('openLedger')}</button></>} />
      <div className="xm2b-rec">
        <div className="xm2b-rec-main">
          <section className="bx-panel xm2b-books" data-part={`${S}.general`} aria-labelledby="xm2b-ag-books">
            <header className="xm2b-panel-head xy-pad"><h2 className="bx-h2" id="xm2b-ag-books">{m.t('gBooksHead')}</h2><Src m={m} k="books" /></header>
            <dl className="xm2b-eq xy-pad">
              <Fig label={m.t('openingBal')} value={EGP(r.openingMinor)} />
              <span aria-hidden="true" className="xm2b-op">+</span>
              <Fig label={m.t('moneyIn')} value={EGP(r.debitMinor)} />
              <span aria-hidden="true" className="xm2b-op">−</span>
              <Fig label={m.t('moneyOut')} value={EGP(r.creditMinor)} />
              <span aria-hidden="true" className="xm2b-op">=</span>
              <Fig label={m.t('balanceInBooks')} value={<b>{EGP(r.closingMinor)}</b>} big />
            </dl>
            <p className="bx-small bx-muted xy-pad xm2b-tight">{m.t('gBooksSay', { open: EGP(r.openingMinor), ins: EGP(r.debitMinor), outs: EGP(r.creditMinor), bal: EGP(r.closingMinor) })}</p>
          </section>

          {s.cash ? (
            <section className="bx-panel xy-pad" data-part={`${S}.next`} aria-labelledby="xm2b-ag-cash">
              <h2 className="bx-h2" id="xm2b-ag-cash">{m.t('cashLimitUse')}</h2>
              <Meter used={Math.max(0, r.closingMinor)} of={CASH_LIMIT.topMinor} label={m.t('cashLimitUse')} />
              <p className="bx-small">{m.t('cashLimitWords', { amt: EGP(r.closingMinor), top: EGP(CASH_LIMIT.topMinor) })} {m.t('noStatementCash')}.</p>
            </section>
          ) : (
            <section className={`bx-panel ${items.length ? 'xm2b-needs-panel' : ''}`} data-part={`${S}.next`} aria-labelledby="xm2b-ag-match">
              <header className="xm2b-panel-head xy-pad">
                <h2 className="bx-h2" id="xm2b-ag-match">{m.t('gToMatchHead')}</h2>
                <span className="bx-small">{m.t('gToMatchSay', { n: items.length, amt: EGP(sum(items, (x) => Math.abs(x.minor))), date: m.f.date(s.matchedAt) })}</span>
              </header>
              {items.length ? (
                <div className="bx-tablewrap">
                  <table className="bx-table xm2b-table">
                    <thead><tr>
                      <SortTh col="date" s={sort} press={press} label={m.t('date')} />
                      <SortTh col="ref" s={sort} press={press} label={m.t('gWhat')} text />
                      <SortTh col="who" s={sort} press={press} label={m.t('gWho')} text />
                      <SortTh col="bank" s={sort} press={press} label={m.t('gOnBank')} />
                      <SortTh col="amt" s={sort} press={press} label={m.t('amount')} num />
                    </tr></thead>
                    <tbody>{sorted.map((x) => (
                      <tr key={x.id} className={x.fee ? 'xm2b-row-warn' : undefined}>
                        <td className="xm2b-nowrap">{m.f.short(x.date)}<small className="bx-muted xm2b-under">{m.t('daysAgoN', { n: daysAgo(x.date) })}</small></td>
                        <td className="xm2b-nowrap">{x.to ? <To go={go} to={x.to}>{x.ref}</To> : x.ref}</td>
                        <td>{x.who}{x.fee ? <small className="bx-muted xm2b-under">{m.t('gFeeHint')}</small> : null}</td>
                        <td>{x.onBank ? <span className="xy-tick">✓ {m.t('onBankShort')}</span> : <span className="bx-muted">○ {m.t('notOnBankShort')}</span>}</td>
                        <td className="bx-num xm2b-nowrap"><Signed m={m} minor={x.minor} /></td>
                      </tr>
                    ))}</tbody>
                    <tfoot><tr><td colSpan={4}>{m.t('countN', { n: items.length })} · {m.t('net')}</td><td className="bx-num xm2b-nowrap"><Signed m={m} minor={sum(items, (x) => x.minor)} /></td></tr></tfoot>
                  </table>
                </div>
              ) : <p className="bx-muted xy-pad">{m.t('nothingToMatch')}</p>}
            </section>
          )}

          <section className="bx-panel" data-part={`${S}.lines`} aria-labelledby="xm2b-ag-pays">
            <header className="xm2b-panel-head xy-pad">
              <h2 className="bx-h2" id="xm2b-ag-pays">{m.t('gPaysHead')}</h2><Src m={m} k="pays" />
            </header>
            <p className="bx-small xy-pad xm2b-tight">{m.t('gPaysSay', { n: s.ps.length, ins: EGP(pIn), outs: EGP(pOut) })}</p>
            <div className="xm2b-two xy-pad">
              <div>
                <h3 className="bx-h3">{m.t('perWeek')}</h3>
                <Bars height={120} labels={wk.map((w) => m.f.short(w.end))} series={[{ name: m.t('moneyIn'), values: wk.map((w) => w.in), tone: 'a' }, { name: m.t('moneyOut'), values: wk.map((w) => w.out), tone: 'b' }]} />
                <p className="bx-small">{m.t('gWeeksSay', { ins: EGP(wIn), outs: EGP(wOut), n: moreInWeeks })}</p>
              </div>
              <div>
                <div className="xm2b-panel-head">
                  <h3 className="bx-h3">{m.t(who === 'in' ? 'topPayers' : 'topPaid')}</h3>
                  <div className="bx-seg" role="group" aria-label={m.t('show')}>
                    <button type="button" aria-pressed={who === 'in'} onClick={() => setWho('in')}>{m.t('moneyIn')}</button>
                    <button type="button" aria-pressed={who === 'out'} onClick={() => setWho('out')}>{m.t('moneyOut')}</button>
                  </div>
                </div>
                {partyRows.length ? <ShareBars fmt={EGP} rows={partyRows.map(([k, x]) => ({ k, label: k, value: x.v, onClick: () => go(x.to) }))} /> : <p className="bx-muted">{m.t('noneFound')}</p>}
                {top && whoTotal > 0 ? <p className="bx-small">{m.t('gTopSay', { name: top[0], pct: Math.round((top[1].v / whoTotal) * 100), total: EGP(whoTotal) })}</p> : null}
              </div>
            </div>
          </section>
          <div data-part={`${S}.totals`}><ReconLine m={m} x={reconOf([a])} /></div>
        </div>
        <aside className="xm2b-rec-side" data-part={`${S}.side`}>
          <section className="bx-panel xy-pad">
            <h2 className="bx-h3">{m.t('details')}</h2>
            <dl className="xm2b-dl">
              <div><dt>{m.t('code')}</dt><dd>{r.code}</dd></div>
              <div><dt>{m.t('kind')}</dt><dd>{m.t(s.cash ? 'cashBox' : 'bankAcc')}</dd></div>
              {s.cash ? null : <div><dt>{m.t('accountNo')}</dt><dd>•••• {s.last4}</dd></div>}
              <div><dt>{m.t('currency')}</dt><dd>{r.currency}</dd></div>
              {s.cash ? null : <div><dt>{m.t('lastMatchedCol')}</dt><dd>{m.f.date(s.matchedAt)}</dd></div>}
              {s.cash ? null : <div><dt>{m.t('bankSays')} <Src m={m} k="bank" /></dt><dd className="bx-num">{EGP(s.bankSays ?? 0)}</dd></div>}
            </dl>
          </section>
          <section className="bx-panel xy-pad">
            <h2 className="bx-h3">{m.t('latest')}</h2>
            <ul className="xm2b-list">{s.ps.slice(0, 5).map((p) => <li key={p.id}><span className="xm2b-grow"><To go={go} to={`/bx/money/payments/${p.id}`}>{p.number}</To><small className="bx-muted"> · {m.f.short(p.date)}</small></span><Signed m={m} minor={p.dir === 'in' ? p.amountMinor : -p.amountMinor} whole /></li>)}</ul>
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/money/payments')}>{m.t('allPayments')}</button>
          </section>
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/money/bank')}><Icon name={m.ar ? 'chevEnd' : 'chevStart'} size={16} />{m.t('bank')}</button>
        </aside>
      </div>
      <SampleNote m={m} text={m.t('m2bNote')} />
    </div>
  );
}
