import { Fragment, type ReactNode, useState } from 'react';
import { Icon } from '../../icons';
import { money, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { figures, SAMPLE } from '../../data';
import { useLiveMoney } from '../../live/money';
import { useLiveSales } from '../../live/sales';
import { MoneyNote } from '../../live/MoneyNote';
import { Head, type M, methodWord, SampleNote, Signed, To, useM } from './common';
import { accName, accountOfCode, allPayments, DAY, daysAgo, dayKey, downloadCsv, type Payment, signed, sum, weekly } from './facts';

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
// Ben (3 Dec 2026): six equal tiles, each opens something; the graph says its point in words, with amounts, a zero line and the net.
type WeekRow = { end: string; in: number; out: number };
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const short = (minor: number) => compact.format(Math.round(minor / 100));
const signedWhole = (minor: number) => `${minor < 0 ? '− ' : minor > 0 ? '+ ' : ''}${whole(Math.abs(minor))}`;

/** One tile: a button that filters the list below, or a link to another page. */
function Tile({ go, label, value, sub, tone, valueClass, pressed, onClick, to }: {
  go: AltProps['go']; label: string; value: string; sub: ReactNode; tone?: 'bad'; valueClass?: string; pressed?: boolean; onClick?: () => void; to?: string;
}) {
  const inner = (
    <>
      <span className="xy-t6-label">{label}</span>
      <b className={`xy-t6-value bx-num${tone ? ` bx-${tone}` : valueClass ? ` ${valueClass}` : ''}`}>{value}</b>
      <small className="xy-t6-sub">{sub}</small>
    </>
  );
  return to
    ? <a className="xy-t6" href={to} onClick={(e) => { e.preventDefault(); go(to); }}>{inner}</a>
    : <button type="button" className="xy-t6" aria-pressed={pressed} onClick={onClick}>{inner}</button>;
}

/** Money in above the zero line, money out below it, and the week's net as a ring on its own level. Each week is a button: it shows
 *  that week's payments below; hover or focus shows its amounts. */
function WeekChart({ m, weeks, pick, onPick }: { m: M; weeks: WeekRow[]; pick: string | null; onPick: (end: string | null) => void }) {
  const maxIn = Math.max(0, ...weeks.map((w) => w.in)), maxOut = Math.max(0, ...weeks.map((w) => w.out));
  const span = maxIn + maxOut;
  const k = span ? 76 / span : 0;
  const z = 12 + maxIn * k;
  const net = sum(weeks, (w) => w.in - w.out);
  const best = weeks.reduce<WeekRow | null>((b, w) => (w.in > (b?.in ?? 0) ? w : b), null);
  const n = weeks.length;
  return (
    <div className="bx-panel xy-pad xy-wk-panel">
      <h2 className="bx-h3">{m.t('perWeek')}</h2>
      <p className="xy-wk-say">
        {span ? (
          <>
            {best ? <>{m.t('chartBest', { date: m.f.short(best.end), amount: whole(best.in) })} </> : null}
            <span className={net < 0 ? 'bx-bad' : undefined}>{m.t('chartNet', { n, amount: signedWhole(net) })}{net < 0 ? ` ${m.t('chartMoreOut')}` : ''}</span>
          </>
        ) : m.t('chartNone')}
      </p>
      {span ? (
        <div className={`xy-wk-wrap${n > 6 ? ' xy-wk-many' : ''}`}>
          <span className="xy-wk-zero" style={{ insetBlockStart: `calc(var(--xy-wk-h) * ${z / 100})` }} aria-hidden="true" />
          <ul className="xy-wk" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
            {weeks.map((w, i) => {
              const nt = w.in - w.out;
              const hin = w.in * k, hout = w.out * k;
              const date = m.f.short(w.end);
              const say = `${m.t('weekTo', { date })}. ${m.t('moneyIn')}: ${whole(w.in)}. ${m.t('moneyOut')}: ${whole(w.out)}. ${m.t('net')}: ${signedWhole(nt)}.`;
              const edge = i < 2 ? ' xy-wk-tip-s' : i >= n - 2 ? ' xy-wk-tip-e' : '';
              return (
                <li key={w.end}>
                  <button type="button" aria-pressed={pick === w.end} aria-label={`${say} ${m.t('pickWeek')}`} onClick={() => onPick(pick === w.end ? null : w.end)}>
                    <span className="xy-wk-plot" aria-hidden="true">
                      {w.in ? <span className="xy-wk-lbl" style={{ insetBlockEnd: `${100 - (z - hin)}%` }}>{short(w.in)}</span> : null}
                      {w.in ? <span className="xy-wk-in" style={{ insetBlockStart: `${z - hin}%`, blockSize: `${hin}%` }} /> : null}
                      {w.out ? <span className="xy-wk-out" style={{ insetBlockStart: `${z}%`, blockSize: `${hout}%` }} /> : null}
                      {w.out ? <span className="xy-wk-lbl xy-wk-lbl-out" style={{ insetBlockStart: `${z + hout}%` }}>{short(w.out)}</span> : null}
                      {w.in || w.out ? <span className={`xy-wk-net${nt < 0 ? ' xy-wk-net-bad' : ''}`} style={{ insetBlockStart: `${z - nt * k}%` }} /> : null}
                    </span>
                    <span className="xy-wk-x" aria-hidden="true">{date}</span>
                    <span className={`xy-wk-tip${edge}`} aria-hidden="true">
                      <b>{m.t('weekTo', { date })}</b>
                      <span>{m.t('moneyIn')}: {whole(w.in)}</span>
                      <span>{m.t('moneyOut')}: {whole(w.out)}</span>
                      <span className={nt < 0 ? 'bx-bad' : undefined}>{m.t('net')}: {signedWhole(nt)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      {span ? (
        <p className="bx-legend">
          <span><i className="bx-bar-k-a" />{m.t('moneyIn')}</span><span><i className="bx-bar-k-b" />{m.t('moneyOut')}</span>
          <span><i className="xy-wk-key-net" />{m.t('netWeek')}</span><span><i className="xy-wk-key-zero" />{m.t('zeroLine')}</span>
        </p>
      ) : null}
    </div>
  );
}

export function PaymentsE({ d, go }: AltProps) {
  const m = useM();
  useLiveMoney();
  useLiveSales();
  const [days, setDays] = useState<7 | 30 | 90 | 0>(30);
  const [order, setOrder] = useState<'new' | 'big'>('new');
  const [show, setShow] = useState<'all' | 'in' | 'out'>('all');
  const [pick, setPick] = useState<string | null>(null);
  const all = allPayments(d);
  const weeks = weekly(all, days === 7 ? 4 : days === 30 ? 5 : 13);
  const pickEnd = pick && weeks.some((w) => w.end === pick) ? pick : null;
  const inWeek = (iso: string) => { const t = new Date(iso).getTime(), e = new Date(pickEnd!).getTime(); return t > e - 7 * DAY && t <= e; };
  const ps = all.filter((p) => (pickEnd ? inWeek(p.date) : !days || daysAgo(p.date) < days));
  const sorted = order === 'big' ? [...ps].sort((a, b) => b.amountMinor - a.amountMinor) : ps;
  const ins = sorted.filter((p) => p.dir === 'in'), outs = sorted.filter((p) => p.dir === 'out');
  const tin = sum(ins, (p) => p.amountMinor), tout = sum(outs, (p) => p.amountMinor);
  // Owed and cash: the same figures as Home and the other pages (bx/data.ts figures: sample facts, or open items and the treasury on
  // real data). A figure that could not be read shows a dash, never a sample number.
  const f = figures(d);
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
  const net = tin - tout;
  return (
    <div className="bx-page bx-wide xy-page">
      <Head m={m} go={go} screen={S} crumbs={[{ label: m.t('payments') }]} kicker={m.t('cashMoves')} title={m.t('payments')} sub={m.t('splitSub')} actions={<RecordBtn m={m} go={go} />} />
      <div className="xy-filterbar" data-part={`${S}.filters`}>
        <div className="bx-seg" role="group" aria-label={m.t('period')}>
          {([7, 30, 90, 0] as const).map((k) => <button key={k} type="button" aria-pressed={!pickEnd && days === k} onClick={() => { setDays(k); setPick(null); }}>{k ? m.t('lastDays', { n: k }) : m.t('all')}</button>)}
        </div>
        <div className="bx-seg" role="group" aria-label={m.t('order')}>
          <button type="button" aria-pressed={order === 'new'} onClick={() => setOrder('new')}>{m.t('newestFirst')}</button>
          <button type="button" aria-pressed={order === 'big'} onClick={() => setOrder('big')}>{m.t('biggestFirst')}</button>
        </div>
      </div>
      <section className="xy-band6" data-part={`${S}.band`} aria-label={m.t('summary')}>
        <div className="xy-tiles6">
          <Tile go={go} label={m.t('moneyIn')} value={whole(tin)} valueClass="xy-in" pressed={show === 'in'} onClick={() => setShow(show === 'in' ? 'all' : 'in')} sub={m.t(show === 'in' ? 'filterOn' : 'filterIn')} />
          <Tile go={go} label={m.t('moneyOut')} value={whole(tout)} pressed={show === 'out'} onClick={() => setShow(show === 'out' ? 'all' : 'out')} sub={m.t(show === 'out' ? 'filterOn' : 'filterOut')} />
          <Tile go={go} label={m.t('net')} value={signedWhole(net)} tone={net < 0 ? 'bad' : undefined} pressed={show === 'all'} onClick={() => setShow('all')} sub={m.t('showBoth')} />
          <Tile go={go} label={m.t('lateFromCustomers')} value={f.knownIn ? whole(f.overdueIn) : '—'} tone={f.knownIn && f.overdueIn > 0 ? 'bad' : undefined} to="/bx/sales/collect" sub={f.knownIn ? m.t('goCollect') : m.t('notRead')} />
          <Tile go={go} label={m.t('dueSuppliersWeek')} value={f.knownOut ? whole(f.dueWeek) : '—'} to="/bx/buy/topay"
            sub={!f.knownOut ? m.t('notRead') : f.lateOut > 0 ? <span className="bx-bad">{m.t('lateOfIt', { amount: whole(f.lateOut) })}</span> : m.t('goToPay')} />
          <Tile go={go} label={m.t('cashAndBank')} value={whole(f.cash)} to="/bx/money/bank" sub={m.t('goBank')} />
        </div>
        <WeekChart m={m} weeks={weeks} pick={pickEnd} onPick={setPick} />
      </section>
      {pickEnd ? (
        <p className="xy-strip" role="status">
          <span>{m.t('weekShown', { date: m.f.short(pickEnd) })}</span>
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setPick(null)}><Icon name="x" size={14} />{m.t('wholePeriod')}</button>
        </p>
      ) : null}
      <div className={show === 'all' ? 'xy-two' : 'xy-two xy-two-one'}>{show !== 'out' ? col('in', ins, tin) : null}{show !== 'in' ? col('out', outs, tout) : null}</div>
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
