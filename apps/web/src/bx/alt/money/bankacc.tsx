import { useState } from 'react';
import { Icon } from '../../icons';
import { Bars, Kpis, ShareBars } from '../../kit/viz';
import { money, whole } from '../../Shell';
import { Fold, type AltProps } from '../kit';
import { Head, type M, methodWord, NotFound, SampleNote, Signed, To, useM } from './common';
import { SAMPLE } from '../../data';
import { treasuryOf, useAccountLines } from '../../live/money';
import { MoneyNote } from '../../live/MoneyNote';
import { LIVE_MONEY_WORDS } from '../../live/moneyWords';
import { useW } from '../kit';
import { accName, accountsOf, allPayments, bankState, cleared, daysAgo, type Payment, signed, sum, weekly } from './facts';

// A bank or cash account, three new versions:
// D: Dynamics 365-style reconciliation worksheet (a preview): what is in the books but not on the bank, and the other way round.
// E: SAP Fiori-style account statement: every payment in the period, money in, money out and the net so far.
// F: Zoho Books-style account overview: the ledger figures, money in and out per week, who pays in and who is paid.

const S = 'bxbankacc';
function useAccount(d: AltProps['d'], id: string | undefined) {
  const r = accountsOf(d).find((x) => x.accountId === id);
  return r ? { r, s: bankState(d, r) } : null;
}
const crumbsOf = (m: M, name: string) => [{ label: m.t('bank'), to: '/bx/money/bank' }, { label: name }];
const MatchBtn = ({ m, go }: { m: M; go: AltProps['go'] }) => (
  <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/reconcile')}><Icon name="check" size={16} />{m.t('matchBank')}</button>
);

// ---------- D: reconciliation worksheet (preview) ----------
export function BankAccD({ d, id, go }: AltProps) {
  const m = useM();
  const [pickBooks, setPickBooks] = useState<Set<string>>(new Set());
  const [pickBank, setPickBank] = useState<Set<string>>(new Set());
  const [counted, setCounted] = useState('');
  const x = useAccount(d, id);
  if (!x) return <NotFound m={m} go={go} to="/bx/money/bank" />;
  const { r, s } = x;
  const name = accName(r, r.code, m.ar);
  const flip = (set: Set<string>, k: string) => { const n = new Set(set); if (n.has(k)) n.delete(k); else n.add(k); return n; };
  const head = (
    <Head m={m} go={go} screen={S} crumbs={crumbsOf(m, name)} kicker={m.t(s.cash ? 'cashCount' : 'worksheet')} title={`${r.code} · ${name}`} sub={m.t(s.cash ? 'cashCountSub' : 'worksheetSub')}
      actions={<>{s.cash ? null : <MatchBtn m={m} go={go} />}<button type="button" className="bx-btn" onClick={() => go('/bx/money/payments')}>{m.t('payments')}</button></>} />
  );
  if (s.cash) {
    // A cash box has no bank statement: count the cash and compare it with the books (nothing is saved).
    const c = Math.round(Number(counted.replace(/,/g, '')) * 100);
    const ok = counted.trim() !== '' && Number.isFinite(c) && c >= 0;
    const diff = ok ? c - r.closingMinor : 0;
    return (
      <div className="bx-page bx-wide xy-page">
        {head}
        <section className="bx-panel xy-pad xy-count" data-part={`${S}.general`} aria-labelledby="xy-cc">
          <h2 className="bx-h2" id="xy-cc">{m.t('countTheCash')}</h2>
          <dl className="xy-dl">
            <div><dt>{m.t('inBooks')}</dt><dd className="bx-num xy-big">{money(r.closingMinor)}</dd></div>
            <div><dt><label htmlFor="xy-counted">{m.t('countedCash')}</label></dt><dd><input id="xy-counted" className="xy-input" inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value.replace(/[^\d.,]/g, '').slice(0, 15))} placeholder="0.00" aria-describedby="xy-counted-help" /><small id="xy-counted-help" className="bx-muted bx-small">{m.t('countedHelp')}</small></dd></div>
          </dl>
          <p className={`bx-note ${!ok ? 'bx-note-info' : diff === 0 ? 'bx-note-ok' : 'bx-note-bad'}`} role="status" data-part={`${S}.totals`}>
            {!ok ? m.t('typeCount') : diff === 0 ? `✓ ${m.t('countAgrees')}` : `! ${m.t(diff > 0 ? 'countMore' : 'countLess', { amt: money(Math.abs(diff)) })}`}
          </p>
          <p className="bx-muted bx-small" data-part={`${S}.next`}>{m.t('countNotSaved')}</p>
        </section>
        <SampleNote m={m} />
      </div>
    );
  }
  const bookRows = s.uncleared, bankRows = s.bankOnly;
  const selBooks = sum(bookRows.filter((p) => pickBooks.has(p.id)), signed), selBank = sum(bankRows.filter((b) => pickBank.has(b.id)), (b) => b.amountMinor);
  const anyPicked = pickBooks.size + pickBank.size > 0;
  const matchedSince = s.since.filter(cleared);
  return (
    <div className="bx-page bx-wide xy-page">
      {head}
      <p className="bx-note bx-note-info xy-next" data-part={`${S}.next`}>
        <span aria-hidden="true">→</span>{m.t('worksheetNext', { date: m.f.date(s.matchedAt), n: s.toMatch })}
      </p>
      <section className="xy-tiles xy-tiles-3" data-part={`${S}.totals`} aria-label={m.t('totals')}>
        <div className="xy-tile"><span>{m.t('inBooks')}</span><b className="bx-num">{money(r.closingMinor)}</b></div>
        <div className="xy-tile"><span>{m.t('bankSays')}</span><b className="bx-num">{money(s.bankSays ?? 0)}</b><small className="bx-muted">•••• {s.last4}</small></div>
        <div className="xy-tile"><span>{m.t('difference')}</span><b className="bx-num">{s.diff ? <span className="xy-warn-amt">{money(Math.abs(s.diff))}</span> : '✓ 0'}</b><small className="bx-muted">{m.t('explainedBelow')}</small></div>
      </section>
      <div className="xy-two" data-part={`${S}.lines`}>
        <section className="bx-panel" aria-labelledby="xy-ws-books">
          <header className="bx-panel-head"><h2 className="bx-h2" id="xy-ws-books">{m.t('booksNotBank')}</h2><b className="bx-num">{money(s.unclearedNet)}</b></header>
          {bookRows.length ? (
            <div className="bx-tablewrap"><table className="bx-table">
              <thead><tr><th scope="col"><span className="bx-sr">{m.t('pick')}</span></th><th scope="col">{m.t('date')}</th><th scope="col">{m.t('payment')}</th><th scope="col" className="bx-num">{m.t('amount')}</th></tr></thead>
              <tbody>{bookRows.map((p: Payment) => (
                <tr key={p.id} className={pickBooks.has(p.id) ? 'xy-picked' : undefined}>
                  <td><input type="checkbox" checked={pickBooks.has(p.id)} onChange={() => setPickBooks(flip(pickBooks, p.id))} aria-label={m.t('pickOne', { n: p.number })} /></td>
                  <td>{m.f.short(p.date)}</td><td><To go={go} to={`/bx/money/payments/${p.id}`}>{p.number}</To><small className="bx-muted"> · {p.party} · {methodWord(m, p)}</small></td>
                  <td className="bx-num"><Signed m={m} minor={signed(p)} /></td>
                </tr>
              ))}</tbody>
            </table></div>
          ) : <p className="bx-muted xy-pad">{m.t('allOnBank')}</p>}
        </section>
        <section className="bx-panel" aria-labelledby="xy-ws-bank">
          <header className="bx-panel-head"><h2 className="bx-h2" id="xy-ws-bank">{m.t('bankNotBooks')}</h2><b className="bx-num">{money(sum(bankRows, (b) => b.amountMinor))}</b></header>
          {bankRows.length ? (
            <div className="bx-tablewrap"><table className="bx-table">
              <thead><tr><th scope="col"><span className="bx-sr">{m.t('pick')}</span></th><th scope="col">{m.t('date')}</th><th scope="col">{m.t('description')}</th><th scope="col" className="bx-num">{m.t('amount')}</th></tr></thead>
              <tbody>{bankRows.map((b) => (
                <tr key={b.id} className={pickBank.has(b.id) ? 'xy-picked' : undefined}>
                  <td><input type="checkbox" checked={pickBank.has(b.id)} onChange={() => setPickBank(flip(pickBank, b.id))} aria-label={m.t('pickOne', { n: m.t('bankFee') })} /></td>
                  <td>{m.f.short(b.date)}</td><td>{m.t('bankFee')} <small className="bx-muted">· {m.t('bankFeeHint')}</small></td><td className="bx-num"><Signed m={m} minor={b.amountMinor} /></td>
                </tr>
              ))}</tbody>
            </table></div>
          ) : <p className="bx-muted xy-pad">{m.t('nothingBankOnly')}</p>}
        </section>
      </div>
      <div className="xy-selbar" role="status" data-part={`${S}.general`}>
        {anyPicked ? (
          <>
            <span>{m.t('pickedBooks')}: <b className="bx-num">{money(selBooks)}</b></span><span>{m.t('pickedBank')}: <b className="bx-num">{money(selBank)}</b></span>
            <span>{selBooks === selBank ? `✓ ${m.t('sidesAgree')}` : `! ${m.t('sidesDiffer', { amt: money(Math.abs(selBooks - selBank)) })}`}</span>
            <button type="button" className="bx-btn" onClick={() => go('/bx/soon/reconcile')}>{m.t('matchPicked')}</button>
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => { setPickBooks(new Set()); setPickBank(new Set()); }}><Icon name="x" size={14} />{m.t('clearPick')}</button>
          </>
        ) : <span className="bx-muted">{m.t('pickHint')}</span>}
      </div>
      <Fold className="bx-panel xy-fold-panel" open={false} title={<>{m.t('alreadyOnBank', { n: matchedSince.length })}<span className="bx-muted">{money(sum(matchedSince, signed))}</span></>}>
        <ul className="xy-mini xy-pad">{matchedSince.map((p) => <li key={p.id}><span><To go={go} to={`/bx/money/payments/${p.id}`}>{p.number}</To><small className="bx-muted"> · {p.party} · {m.f.short(p.date)}</small></span><Signed m={m} minor={signed(p)} /></li>)}</ul>
      </Fold>
      <SampleNote m={m} text={m.t('bankSampleNote')} />
    </div>
  );
}

// ---------- E: account statement ----------
export function BankAccE({ d, id, go }: AltProps) {
  const m = useM();
  const [period, setPeriod] = useState<'month' | '30' | 'all'>('30');
  const [q, setQ] = useState('');
  const x = useAccount(d, id);
  if (!x) return <NotFound m={m} go={go} to="/bx/money/bank" />;
  const { r, s } = x;
  const name = accName(r, r.code, m.ar);
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const inPeriod = s.ps.filter((p) => (period === 'all' ? true : period === '30' ? daysAgo(p.date) < 30 : new Date(p.date) >= monthStart));
  // The balance at the start of the period is the balance in the books less what moved since; the running balance is worked out
  // over the whole period, then the search only hides lines.
  const opening = r.closingMinor - sum(inPeriod, signed);
  let run = opening;
  const needle = q.trim().toLowerCase();
  const withRun = [...inPeriod].reverse().map((p) => ({ p, run: (run += signed(p)) })).filter(({ p }) => `${p.number} ${p.party} ${p.docNumber}`.toLowerCase().includes(needle));
  const lines = withRun.map((x) => x.p);
  const tin = sum(lines.filter((p) => p.dir === 'in'), (p) => p.amountMinor), tout = sum(lines.filter((p) => p.dir === 'out'), (p) => p.amountMinor);
  return (
    <div className="bx-page bx-wide xy-page">
      <Head m={m} go={go} screen={S} crumbs={crumbsOf(m, name)} kicker={m.t('statementKicker')} title={`${r.code} · ${name}`}
        actions={<>{s.cash ? null : <MatchBtn m={m} go={go} />}<button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{m.t('print')}</button></>} />
      <dl className="xy-strip xy-dlstrip" data-part={`${S}.general`}>
        <div><dt>{m.t('account')}</dt><dd>{r.code}{s.cash ? '' : ` · •••• ${s.last4}`}</dd></div>
        <div><dt>{m.t('currency')}</dt><dd>{r.currency}</dd></div>
        <div><dt>{m.t('balanceInBooks')}</dt><dd className="bx-num"><b>{money(r.closingMinor)}</b></dd></div>
        {s.cash ? null : <div><dt>{m.t('lastMatchedCol')}</dt><dd>{m.f.date(s.matchedAt)}</dd></div>}
      </dl>
      <div className="xy-filterbar" data-part={`${S}.next`}>
        <div className="bx-seg" role="group" aria-label={m.t('period')}>
          <button type="button" aria-pressed={period === 'month'} onClick={() => setPeriod('month')}>{m.t('thisMonth')}</button>
          <button type="button" aria-pressed={period === '30'} onClick={() => setPeriod('30')}>{m.t('lastDays', { n: 30 })}</button>
          <button type="button" aria-pressed={period === 'all'} onClick={() => setPeriod('all')}>{m.t('all')}</button>
        </div>
        <label className="xy-field xy-grow"><span>{m.t('search')}</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={m.t('searchPay')} /></label>
      </div>
      <div className="bx-panel bx-tablewrap" data-part={`${S}.lines`}>
        <table className="bx-table xy-statement">
          <thead><tr><th scope="col">{m.t('date')}</th><th scope="col">{m.t('payment')}</th><th scope="col">{m.t('party')}</th><th scope="col">{m.t('forDoc')}</th><th scope="col" className="bx-num">{m.t('moneyIn')}</th><th scope="col" className="bx-num">{m.t('moneyOut')}</th><th scope="col" className="bx-num">{m.t('netSoFar')}</th>{s.cash ? null : <th scope="col">{m.t('statement')}</th>}</tr></thead>
          <tbody>
            <tr className="xy-dayrow"><td colSpan={6}>{m.t('periodStart')}</td><td className="bx-num">{money(opening)}</td>{s.cash ? null : <td />}</tr>
            {withRun.map(({ p, run: n }) => (
              <tr key={p.id} className="xy-click" onClick={() => go(`/bx/money/payments/${p.id}`)}>
                <td className="xy-nowrap">{m.f.date(p.date)}</td><td className="xy-nowrap"><To go={go} to={`/bx/money/payments/${p.id}`}>{p.number}</To></td><td>{p.party}</td><td className="bx-muted xy-nowrap">{p.docNumber}</td>
                <td className="bx-num xy-in">{p.dir === 'in' ? money(p.amountMinor) : ''}</td><td className="bx-num">{p.dir === 'out' ? money(p.amountMinor) : ''}</td><td className="bx-num">{money(n)}</td>
                {s.cash ? null : <td>{cleared(p) ? <span className="xy-tick">✓ {m.t('onStatement')}</span> : <span className="bx-muted">○ {m.t('waiting')}</span>}</td>}
              </tr>
            ))}
            {withRun.length ? null : <tr><td colSpan={8} className="bx-muted">{m.t('noneInPeriod')}</td></tr>}
          </tbody>
          <tfoot data-part={`${S}.totals`}><tr><td colSpan={4}>{m.t('periodEnd')} · {m.t(lines.length === 1 ? 'line1' : 'linesN', { n: lines.length })}</td><td className="bx-num">{money(tin)}</td><td className="bx-num">{money(tout)}</td><td className="bx-num">{money(needle ? tin - tout : r.closingMinor)}</td>{s.cash ? null : <td />}</tr></tfoot>
        </table>
      </div>
      <SampleNote m={m} text={m.t('statementNote')} />
    </div>
  );
}

// ---------- F: account overview ----------
export function BankAccF({ d, id, go }: AltProps) {
  const m = useM();
  const lw = useW(LIVE_MONEY_WORDS);
  const [who, setWho] = useState<'in' | 'out'>('in');
  // On real data: the treasury account behind this ledger account and its lines for the last 12 months (bx/live/money.ts).
  const trs = SAMPLE || !id ? undefined : treasuryOf(id);
  const lines = useAccountLines(trs?.id);
  const x = useAccount(d, id);
  if (!x) return <NotFound m={m} go={go} to="/bx/money/bank" />;
  const { r } = x;
  // The sample build's bank facts (account number, last match) are sample values; on real data the payments are those on the
  // account's own ledger lines, the number is the bank's, and the last match is not shown.
  const s: { cash: boolean; ps: Payment[]; last4: string; matchedAt: string | null } = SAMPLE ? x.s : (() => {
    const ids = new Set((lines ?? []).filter((l) => l.sourceType === 'payment' && l.sourceId).map((l) => l.sourceId as string));
    return { cash: trs ? trs.kind === 'cash' : x.s.cash, ps: allPayments(d).filter((p) => ids.has(p.id)).map((p) => ({ ...p, accountCode: r.code })), last4: trs?.bankAccountNo ? trs.bankAccountNo.slice(-4) : '', matchedAt: null };
  })();
  const name = accName(r, r.code, m.ar);
  const wk = weekly(s.ps, 8);
  const byParty = new Map<string, { to: string; v: number }>();
  for (const p of s.ps.filter((p) => p.dir === who)) { const e = byParty.get(p.party); byParty.set(p.party, { to: p.partyTo, v: (e?.v ?? 0) + p.amountMinor }); }
  const partyRows = [...byParty.entries()].sort((a, b) => b[1].v - a[1].v).slice(0, 6);
  const methods = (['bank', 'cheque', 'cash'] as const).map((k) => ({ k, ps: s.ps.filter((p) => p.method === k) })).filter((g) => g.ps.length);
  return (
    <div className="bx-page bx-wide xy-page">
      <Head m={m} go={go} screen={S} crumbs={crumbsOf(m, name)} kicker={m.t(s.cash ? 'cashBox' : 'bankAcc')} title={name}
        actions={<>{s.cash ? null : <MatchBtn m={m} go={go} />}<button type="button" className="bx-btn" onClick={() => go(`/bx/acc/accounts/${r.accountId}`)}><Icon name="book" size={16} />{m.t('openLedger')}</button></>} />
      <section className="xy-hero" data-part={`${S}.general`} aria-label={m.t('balance')}>
        <div><span className="bx-muted">{m.t('balanceInBooks')}</span><b className="bx-num">{money(r.closingMinor)}</b></div>
        <Kpis items={[{ label: m.t('openingBal'), value: whole(r.openingMinor) }, { label: m.t('moneyIn'), value: whole(r.debitMinor), tone: 'ok' }, { label: m.t('moneyOut'), value: whole(r.creditMinor) }]} />
      </section>
      <div className="xy-rec">
        <div className="xy-rec-main">
          <section className="bx-panel xy-pad" aria-labelledby="xy-af-wk" data-part={`${S}.lines`}>
            <h2 className="bx-h2" id="xy-af-wk">{m.t('perWeek')}</h2>
            <Bars height={130} labels={wk.map((w) => m.f.short(w.end))} series={[{ name: m.t('moneyIn'), values: wk.map((w) => w.in), tone: 'a' }, { name: m.t('moneyOut'), values: wk.map((w) => w.out), tone: 'b' }]} />
          </section>
          <section className="bx-panel xy-pad" aria-labelledby="xy-af-who" data-part={`${S}.totals`}>
            <header className="xy-row-head">
              <h2 className="bx-h2" id="xy-af-who">{m.t(who === 'in' ? 'topPayers' : 'topPaid')}</h2>
              <div className="bx-seg" role="group" aria-label={m.t('show')}>
                <button type="button" aria-pressed={who === 'in'} onClick={() => setWho('in')}>{m.t('moneyIn')}</button>
                <button type="button" aria-pressed={who === 'out'} onClick={() => setWho('out')}>{m.t('moneyOut')}</button>
              </div>
            </header>
            {partyRows.length ? <ShareBars fmt={whole} rows={partyRows.map(([k, v]) => ({ k, label: k, value: v.v, onClick: () => go(v.to) }))} /> : <p className="bx-muted">{m.t('noneFound')}</p>}
          </section>
        </div>
        <aside className="xy-rec-side" data-part={`${S}.side`}>
          <section className="bx-panel xy-pad">
            <h2 className="bx-h3">{m.t('details')}</h2>
            <dl className="xy-dl">
              <div><dt>{m.t('code')}</dt><dd>{r.code}</dd></div>
              <div><dt>{m.t('kind')}</dt><dd>{m.t(s.cash ? 'cashBox' : 'bankAcc')}</dd></div>
              {s.cash || !s.last4 ? null : <div><dt>{m.t('accountNo')}</dt><dd>•••• {s.last4}</dd></div>}
              <div><dt>{m.t('currency')}</dt><dd>{r.currency}</dd></div>
              {s.cash || !s.matchedAt ? null : <div><dt>{m.t('lastMatchedCol')}</dt><dd>{m.f.date(s.matchedAt)}</dd></div>}
            </dl>
          </section>
          <section className="bx-panel xy-pad">
            <h2 className="bx-h3">{m.t('byMethod')}</h2>
            <ul className="xy-mini">{methods.map((g) => <li key={g.k}><span>{methodWord(m, g.ps[0]!)} <small className="bx-muted">· {m.t(g.ps.length === 1 ? 'payment1' : 'paymentsN', { n: g.ps.length })}</small></span><Signed m={m} minor={sum(g.ps, signed)} whole /></li>)}</ul>
          </section>
          <section className="bx-panel xy-pad" data-part={`${S}.next`}>
            <h2 className="bx-h3">{m.t('latest')}</h2>
            <ul className="xy-mini">{s.ps.slice(0, 5).map((p) => <li key={p.id}><span><To go={go} to={`/bx/money/payments/${p.id}`}>{p.number}</To><small className="bx-muted"> · {m.f.short(p.date)}</small></span><Signed m={m} minor={signed(p)} whole /></li>)}</ul>
            {!SAMPLE && lines && !s.ps.length ? <p className="bx-muted bx-small">{lw.t('noLines')}</p> : null}
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/money/payments')}>{m.t('allPayments')}</button>
          </section>
        </aside>
      </div>
      {SAMPLE ? <SampleNote m={m} /> : <MoneyNote />}
    </div>
  );
}
