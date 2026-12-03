import { Fragment, useState } from 'react';
import { Icon } from '../../icons';
import { Bars, Kpis } from '../../kit/viz';
import { money, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { SAMPLE } from '../../data';
import { useLiveMoney } from '../../live/money';
import { MoneyNote } from '../../live/MoneyNote';
import { Head, type M, methodWord, SampleNote, Signed, To, useM } from './common';
import { accName, accountOfCode, allPayments, daysAgo, dayKey, downloadCsv, type Payment, signed, sum, weekly } from './facts';

// Payments list, three new versions:
// D: Business Central-style payment journal: the lines by day, a total per day and the net so far.
// E: Xero-style money in and money out side by side, with the net per week.
// F: NetSuite-style saved search: group by party, method, account or month, with totals and a selection total.

const S = 'bxpayments';
const accLabel = (m: M, d: AltProps['d'], code: string) => `${code} · ${accName(accountOfCode(d, code), code, m.ar)}`;
const csvOf = (m: M, d: AltProps['d'], ps: Payment[]) =>
  downloadCsv('payments.csv', [m.t('number'), m.t('direction'), m.t('party'), m.t('forDoc'), m.t('date'), m.t('method'), m.t('account'), m.t('amount')],
    ps.map((p) => [p.number, p.dir === 'in' ? m.t('moneyIn') : m.t('moneyOut'), p.party, p.docNumber, dayKey(p.date), methodWord(m, p), accLabel(m, d, p.accountCode), (signed(p) / 100).toFixed(2)]));
const RecordBtn = ({ m, go }: { m: M; go: AltProps['go'] }) => (
  <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/recordPayment')}><Icon name="plus" size={16} />{m.t('recordPayment')}</button>
);

// ---------- D: payment journal by day ----------
export function PaymentsD({ d, go }: AltProps) {
  const m = useM();
  const [dir, setDir] = useState<'all' | 'in' | 'out'>('all');
  const [method, setMethod] = useState<'all' | Payment['method']>('all');
  const [q, setQ] = useState('');
  const rows = allPayments(d).filter((p) => (dir === 'all' || p.dir === dir) && (method === 'all' || p.method === method) && `${p.number} ${p.party} ${p.docNumber}`.toLowerCase().includes(q.trim().toLowerCase()));
  // The net so far, from the oldest shown line to the newest.
  const run = new Map<string, number>();
  [...rows].reverse().reduce((s, p) => { const n = s + signed(p); run.set(p.id, n); return n; }, 0);
  const days: { key: string; ps: Payment[] }[] = [];
  for (const p of rows) { const k = dayKey(p.date); const last = days[days.length - 1]; if (last && last.key === k) last.ps.push(p); else days.push({ key: k, ps: [p] }); }
  const tin = sum(rows.filter((p) => p.dir === 'in'), (p) => p.amountMinor), tout = sum(rows.filter((p) => p.dir === 'out'), (p) => p.amountMinor);
  return (
    <div className="bx-page bx-wide xy-page">
      <Head m={m} go={go} screen={S} crumbs={[{ label: m.t('payments') }]} kicker={m.t('payJournal')} title={m.t('payments')} sub={m.t('payJournalSub')}
        actions={<><RecordBtn m={m} go={go} /><button type="button" className="bx-btn" onClick={() => csvOf(m, d, rows)}><Icon name="download" size={16} />{m.t('downloadCsv')}</button></>} />
      <div className="xy-filterbar" data-part={`${S}.filters`}>
        <div className="bx-seg" role="group" aria-label={m.t('direction')}>
          {(['all', 'in', 'out'] as const).map((k) => <button key={k} type="button" aria-pressed={dir === k} onClick={() => setDir(k)}>{m.t(k === 'all' ? 'all' : k === 'in' ? 'moneyIn' : 'moneyOut')}</button>)}
        </div>
        <label className="xy-field"><span>{m.t('method')}</span>
          <select value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
            <option value="all">{m.t('allMethods')}</option><option value="bank">{m.t('mBank')}</option><option value="cheque">{m.t('mCheque')}</option><option value="cash">{m.t('mCash')}</option>
          </select>
        </label>
        <label className="xy-field xy-grow"><span>{m.t('search')}</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={m.t('searchPay')} /></label>
      </div>
      <p className="xy-strip" data-part={`${S}.band`}>
        <span>{m.t(rows.length === 1 ? 'line1' : 'linesN', { n: rows.length })}</span><span>{m.t('moneyIn')}: <b className="xy-in">{whole(tin)}</b></span><span>{m.t('moneyOut')}: <b>{whole(tout)}</b></span><span>{m.t('net')}: <b>{whole(tin - tout)}</b></span>
      </p>
      <div className="bx-panel bx-tablewrap" data-part={`${S}.table`}>
        <table className="bx-table xy-journal">
          <thead><tr>
            <th scope="col">{m.t('number')}</th><th scope="col">{m.t('party')}</th><th scope="col">{m.t('forDoc')}</th><th scope="col">{m.t('method')}</th><th scope="col">{m.t('account')}</th>
            <th scope="col" className="bx-num">{m.t('moneyIn')}</th><th scope="col" className="bx-num">{m.t('moneyOut')}</th><th scope="col" className="bx-num">{m.t('netSoFar')}</th>
          </tr></thead>
          <tbody>
            {days.length ? days.map((g) => {
              const net = sum(g.ps, signed);
              return (
                <Fragment key={g.key}>
                  <tr className="xy-dayrow"><th scope="colgroup" colSpan={5}>{m.f.date(g.ps[0]!.date)} <span className="bx-muted">· {m.t(g.ps.length === 1 ? 'line1' : 'linesN', { n: g.ps.length })}</span></th><td colSpan={3} className="bx-num">{m.t('dayNet')}: <Signed m={m} minor={net} /></td></tr>
                  {g.ps.map((p) => (
                    <tr key={p.id} className="xy-click" onClick={() => go(`/bx/money/payments/${p.id}`)}>
                      <td><To go={go} to={`/bx/money/payments/${p.id}`}>{p.number}</To></td>
                      <td>{p.party}</td><td className="bx-muted">{p.docNumber}</td><td>{methodWord(m, p)}</td><td className="bx-muted">{p.accountCode}</td>
                      <td className="bx-num xy-in">{p.dir === 'in' ? money(p.amountMinor) : ''}</td><td className="bx-num">{p.dir === 'out' ? money(p.amountMinor) : ''}</td>
                      <td className="bx-num bx-muted">{money(run.get(p.id) ?? 0)}</td>
                    </tr>
                  ))}
                </Fragment>
              );
            }) : <tr><td colSpan={8} className="bx-muted">{m.t('noneFound')}</td></tr>}
          </tbody>
          <tfoot><tr><td colSpan={5}>{m.t('total')}</td><td className="bx-num">{money(tin)}</td><td className="bx-num">{money(tout)}</td><td className="bx-num">{money(tin - tout)}</td></tr></tfoot>
        </table>
      </div>
      <SampleNote m={m} />
    </div>
  );
}

// ---------- E: money in and money out side by side ----------
export function PaymentsE({ d, go }: AltProps) {
  const m = useM();
  useLiveMoney();
  const [days, setDays] = useState<7 | 30 | 90 | 0>(30);
  const [order, setOrder] = useState<'new' | 'big'>('new');
  const all = allPayments(d);
  const ps = all.filter((p) => !days || daysAgo(p.date) < days);
  const sorted = order === 'big' ? [...ps].sort((a, b) => b.amountMinor - a.amountMinor) : ps;
  const ins = sorted.filter((p) => p.dir === 'in'), outs = sorted.filter((p) => p.dir === 'out');
  const tin = sum(ins, (p) => p.amountMinor), tout = sum(outs, (p) => p.amountMinor);
  const weeks = weekly(all, days === 7 ? 4 : days === 30 ? 5 : 13);
  const col = (dir: 'in' | 'out', xs: Payment[], total: number) => (
    <section className="bx-panel xy-col" aria-labelledby={`xy-col-${dir}`} data-part={dir === 'in' ? `${S}.table` : `${S}.side`}>
      <header className="xy-col-head">
        <h2 className="bx-h2" id={`xy-col-${dir}`}><span className={`xy-dot xy-dot-${dir}`} aria-hidden="true">{dir === 'in' ? '↓' : '↑'}</span>{m.t(dir === 'in' ? 'receivedFrom' : 'paidTo')}</h2>
        <p className="xy-col-total"><b className="bx-num">{whole(total)}</b><span className="bx-muted bx-small">{m.t(xs.length === 1 ? 'payment1' : 'paymentsN', { n: xs.length })}</span></p>
      </header>
      {xs.length ? (
        <ul className="xy-plist">
          {xs.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => go(`/bx/money/payments/${p.id}`)}>
                <span className="xy-plist-main"><b>{p.party}</b><small className="bx-muted">{p.number} · {p.docNumber} · {methodWord(m, p)}</small></span>
                <span className="xy-plist-end"><b className="bx-num">{money(p.amountMinor)}</b><small className="bx-muted">{m.f.short(p.date)}</small></span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="bx-muted xy-pad">{m.t('noneInPeriod')}</p>}
    </section>
  );
  return (
    <div className="bx-page bx-wide xy-page">
      <Head m={m} go={go} screen={S} crumbs={[{ label: m.t('payments') }]} kicker={m.t('cashMoves')} title={m.t('payments')} sub={m.t('splitSub')} actions={<RecordBtn m={m} go={go} />} />
      <div className="xy-filterbar" data-part={`${S}.filters`}>
        <div className="bx-seg" role="group" aria-label={m.t('period')}>
          {([7, 30, 90, 0] as const).map((k) => <button key={k} type="button" aria-pressed={days === k} onClick={() => setDays(k)}>{k ? m.t('lastDays', { n: k }) : m.t('all')}</button>)}
        </div>
        <div className="bx-seg" role="group" aria-label={m.t('order')}>
          <button type="button" aria-pressed={order === 'new'} onClick={() => setOrder('new')}>{m.t('newestFirst')}</button>
          <button type="button" aria-pressed={order === 'big'} onClick={() => setOrder('big')}>{m.t('biggestFirst')}</button>
        </div>
      </div>
      <section className="xy-band" data-part={`${S}.band`} aria-label={m.t('summary')}>
        <Kpis items={[{ label: m.t('moneyIn'), value: whole(tin), tone: 'ok' }, { label: m.t('moneyOut'), value: whole(tout) }, { label: m.t('net'), value: `${tin - tout < 0 ? '− ' : '+ '}${whole(Math.abs(tin - tout))}`, tone: tin - tout < 0 ? 'bad' : 'ok' }]} />
        <div className="bx-panel xy-pad">
          <h2 className="bx-h3">{m.t('perWeek')}</h2>
          <Bars height={120} labels={weeks.map((w) => m.f.short(w.end))} series={[{ name: m.t('moneyIn'), values: weeks.map((w) => w.in), tone: 'a' }, { name: m.t('moneyOut'), values: weeks.map((w) => w.out), tone: 'b' }]} />
        </div>
      </section>
      <div className="xy-two">{col('in', ins, tin)}{col('out', outs, tout)}</div>
      {SAMPLE ? <SampleNote m={m} /> : <MoneyNote text="realPayments" />}
    </div>
  );
}

// ---------- F: saved search, grouped ----------
type GroupBy = 'party' | 'method' | 'account' | 'month';
type SortBy = 'name' | 'count' | 'net';
export function PaymentsF({ d, go }: AltProps) {
  const m = useM();
  const [by, setBy] = useState<GroupBy>('party');
  const [sortBy, setSortBy] = useState<SortBy>('net');
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [sel, setSel] = useState<Set<string>>(new Set());
  const all = allPayments(d);
  const groups = (() => {
    const keyOf = (p: Payment) => (by === 'party' ? p.party : by === 'method' ? p.method : by === 'account' ? p.accountCode : p.date.slice(0, 7));
    const map = new Map<string, Payment[]>();
    for (const p of all) { const k = keyOf(p); map.set(k, [...(map.get(k) ?? []), p]); }
    return [...map.entries()].map(([k, ps]) => ({ k, ps, in: sum(ps.filter((p) => p.dir === 'in'), (p) => p.amountMinor), out: sum(ps.filter((p) => p.dir === 'out'), (p) => p.amountMinor), net: sum(ps, signed) }));
  })();
  const label = (k: string) => (by === 'method' ? m.t(k === 'bank' ? 'mBank' : k === 'cash' ? 'mCash' : 'mCheque') : by === 'account' ? accLabel(m, d, k) : by === 'month' ? `${m.f.month(k)} ${k.slice(0, 4)}` : k);
  const shown = [...groups].sort((a, b) => (sortBy === 'name' ? (by === 'month' ? b.k.localeCompare(a.k) : label(a.k).localeCompare(label(b.k))) : sortBy === 'count' ? b.ps.length - a.ps.length : Math.abs(b.net) - Math.abs(a.net)));
  const toggle = (set: Set<string>, k: string) => { const n = new Set(set); if (n.has(k)) n.delete(k); else n.add(k); return n; };
  const picked = all.filter((p) => sel.has(p.id));
  const sortHead = (k: SortBy, text: string, num = false) => (
    <th scope="col" className={num ? 'bx-num' : undefined} aria-sort={sortBy === k ? (k === 'name' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="xy-sorth" onClick={() => setSortBy(k)}>{text}{sortBy === k ? <span aria-hidden="true"> ▾</span> : null}</button>
    </th>
  );
  return (
    <div className="bx-page bx-wide xy-page">
      <Head m={m} go={go} screen={S} crumbs={[{ label: m.t('payments') }]} kicker={m.t('savedSearch')} title={m.t('payments')} sub={m.t('groupSub')}
        actions={<><RecordBtn m={m} go={go} /><button type="button" className="bx-btn" onClick={() => csvOf(m, d, picked.length ? picked : all)}><Icon name="download" size={16} />{picked.length ? m.t('downloadPicked', { n: picked.length }) : m.t('downloadCsv')}</button></>} />
      <div className="xy-filterbar" data-part={`${S}.views`}>
        <span className="bx-small bx-muted">{m.t('groupBy')}</span>
        <div className="bx-seg" role="group" aria-label={m.t('groupBy')}>
          {(['party', 'method', 'account', 'month'] as const).map((k) => <button key={k} type="button" aria-pressed={by === k} onClick={() => { setBy(k); setOpen(new Set()); }}>{m.t(k === 'party' ? 'party' : k === 'method' ? 'method' : k === 'account' ? 'account' : 'month')}</button>)}
        </div>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setOpen(open.size ? new Set() : new Set(groups.map((g) => g.k)))}>{open.size ? m.t('foldAll') : m.t('openAll')}</button>
      </div>
      <div className="bx-panel bx-tablewrap" data-part={`${S}.table`}>
        <table className="bx-table xy-groups">
          <thead><tr>{sortHead('name', m.t(by === 'party' ? 'party' : by === 'method' ? 'method' : by === 'account' ? 'account' : 'month'))}{sortHead('count', m.t('count'), true)}<th scope="col" className="bx-num">{m.t('moneyIn')}</th><th scope="col" className="bx-num">{m.t('moneyOut')}</th>{sortHead('net', m.t('net'), true)}</tr></thead>
          <tbody>
            {shown.map((g) => {
              const isOpen = open.has(g.k);
              const allPicked = g.ps.every((p) => sel.has(p.id));
              return (
                <Fragment key={g.k}>
                  <tr className="xy-grouprow">
                    <td>
                      <button type="button" className="xy-fold" aria-expanded={isOpen} onClick={() => setOpen(toggle(open, g.k))}>
                        <Icon name={isOpen ? 'chevDown' : m.ar ? 'chevStart' : 'chevEnd'} size={14} /><b>{label(g.k)}</b>
                      </button>
                    </td>
                    <td className="bx-num">{g.ps.length}</td><td className="bx-num">{g.in ? whole(g.in) : '—'}</td><td className="bx-num">{g.out ? whole(g.out) : '—'}</td><td className="bx-num"><Signed m={m} minor={g.net} whole /></td>
                  </tr>
                  {isOpen ? (
                    <>
                      <tr className="xy-subhead"><td colSpan={5}><label className="xy-check"><input type="checkbox" checked={allPicked} onChange={() => { const n = new Set(sel); for (const p of g.ps) { if (allPicked) n.delete(p.id); else n.add(p.id); } setSel(n); }} />{m.t('pickAllIn', { n: g.ps.length })}</label></td></tr>
                      {g.ps.map((p) => (
                        <tr key={p.id} className={`xy-subrow${sel.has(p.id) ? ' xy-picked' : ''}`}>
                          <td><label className="xy-check"><input type="checkbox" checked={sel.has(p.id)} onChange={() => setSel(toggle(sel, p.id))} aria-label={m.t('pickOne', { n: p.number })} /><To go={go} to={`/bx/money/payments/${p.id}`}>{p.number}</To><span className="bx-muted bx-small">{by === 'party' ? p.docNumber : p.party} · {m.f.short(p.date)}</span></label></td>
                          <td /><td className="bx-num">{p.dir === 'in' ? money(p.amountMinor) : ''}</td><td className="bx-num">{p.dir === 'out' ? money(p.amountMinor) : ''}</td><td />
                        </tr>
                      ))}
                    </>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
          <tfoot><tr><td>{m.t('total')}</td><td className="bx-num">{all.length}</td><td className="bx-num">{whole(sum(groups, (g) => g.in))}</td><td className="bx-num">{whole(sum(groups, (g) => g.out))}</td><td className="bx-num">{whole(sum(groups, (g) => g.net))}</td></tr></tfoot>
        </table>
      </div>
      {picked.length ? (
        <div className="xy-selbar" role="status">
          <span>{m.t('pickedN', { n: picked.length })}</span><span>{m.t('net')}: <b>{money(sum(picked, signed))}</b></span>
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setSel(new Set())}><Icon name="x" size={14} />{m.t('clearPick')}</button>
        </div>
      ) : null}
      <SampleNote m={m} />
    </div>
  );
}
