import { type ReactNode, useRef, useState } from 'react';
import { BILLS_DUE, CUSTOMER_FACTS, type Data, figures, PEOPLE } from '../../data';
import { Icon, type IconName } from '../../icons';
import { type Go, useFmt, whole } from '../../Shell';
import { type Key, useT } from '../../words';
import { useW } from '../kit';
import { ME, ordersByMonth, stockProblems } from './common';
import { HW4 } from './wordsH4';

// Shared parts of the home versions O, P, Q (3 Dec 2026). Ben marked Home A final: "Final" means its parts get their own versions.
// Each version is Home A as it is (greeting, actions bar, counts) with new designs for three parts only: the figures (kpis), needs you
// (needs) and the chart (insights). The part names are A's, so the Lab's Parts tab can put any of them into A. Every tile is styled by
// its own xh4- classes, so it keeps its look inside A (A loads h4.css).

const DAY = 86_400_000;

const ACTIONS: { k: Key; icon: IconName; to: string; primary?: boolean }[] = [
  { k: 'newSalesOrder', icon: 'plus', primary: true, to: '/bx/sales/orders/new' }, { k: 'newPurchaseOrder', icon: 'plus', to: '/bx/soon/newPurchaseOrder' },
  { k: 'receiveGoods', icon: 'truck', to: '/bx/buy/orders' }, { k: 'askStock', icon: 'box', to: '/bx/stock/requests' }, { k: 'recordPayment', icon: 'wallet', to: '/bx/soon/recordPayment' },
];

/** Home A's counts, exactly as A shows them (the same groups, the same marks, the same links). */
function ACues({ d, go }: { d: Data; go: Go }) {
  const { t } = useT();
  const count = (s: string) => d.orders.filter((o) => o.status === s).length;
  const recentDelivered = d.orders.filter((o) => o.status === 'delivered' && Date.now() - new Date(o.createdAt).getTime() < 14 * DAY).length;
  const cues: { h: Key; items: { k: Key; n: number; to: string; warn?: boolean; bad?: boolean }[] }[] = [
    { h: 'ongoingSales', items: [{ k: 'cueOpen', n: count('open'), to: '/bx/sales/orders?view=open' }, { k: 'cueWaiting', n: count('stock_requested'), to: '/bx/sales/orders?view=waiting', warn: true }, { k: 'cueToShip', n: count('approved'), to: '/bx/sales/orders?view=ready' }, { k: 'cueToInvoice', n: recentDelivered, to: '/bx/sales/orders?view=delivered' }] },
    { h: 'ongoingPurchases', items: [{ k: 'cueToReceive', n: d.pos.filter((p) => p.status === 'ordered').length, to: '/bx/buy/orders?view=ordered' }, { k: 'cueBills', n: BILLS_DUE.length, to: '/bx/buy/bills' }] },
    { h: 'stockWork', items: [{ k: 'cueRequests', n: d.reqs.filter((r) => r.status === 'submitted').length, warn: true, to: '/bx/stock/requests?view=submitted' }, { k: 'cueReady', n: d.reqs.filter((r) => r.status === 'approved').length, to: '/bx/stock/requests?view=approved' }, { k: 'cueLow', n: stockProblems(d).length, bad: true, to: '/bx/stock/items?view=low' }] },
  ];
  return (
    <aside className="bx-cues" data-part="bxhome.cues">
      {cues.map((g) => (
        <section key={g.h} className="bx-panel bx-cue-group">
          <h2 className="bx-h3">{t(g.h)}</h2>
          <div className="bx-cue-grid">
            {g.items.map((c) => (
              <a key={c.k} href={c.to} className={`bx-cue bx-cue-link${c.n === 0 ? ' xh3-a-cue-zero' : ''}`} onClick={(e) => { e.preventDefault(); go(c.to); }}>
                <span className={`bx-cue-n${c.warn && c.n ? ' bx-cue-warn' : ''}${c.bad && c.n ? ' xh3-a-cue-bad' : ''}`}>{c.n}</span><span className="bx-cue-label">{t(c.k)}</span>
              </a>
            ))}
          </div>
        </section>
      ))}
    </aside>
  );
}

/** Home A's frame: greeting, actions bar, message, the figures, needs you beside A's counts, then the chart. */
export function H4Frame({ v, d, go, needsN, msg, kpis, needs, insights }: { v: 'o' | 'p' | 'q'; d: Data; go: Go; needsN: number; msg: { ok: boolean; text: string } | null; kpis: ReactNode; needs: ReactNode; insights: ReactNode }) {
  const { t, ar } = useT();
  const f = useFmt();
  const ins = useRef<HTMLDivElement>(null);
  const me = PEOPLE[ME];
  const first = (ar ? me?.nameAr : me?.name)?.split(' ')[0] ?? '';
  const lead = needsN === 0 ? t('needsNone') : needsN === 1 ? t('needsOne') : t('needsCount', { n: needsN });
  return (
    <div className={`bx-page bx-rc bx-rc-a xh3-a xh4 xh4-${v}`}>
      <header className="bx-rc-head" data-part="bxhome.head">
        <div><h1 className="bx-h1">{t('hello', { name: first })}</h1><p className="bx-lead">{lead}</p></div>
        <span className="bx-muted bx-small"><bdi>{f.date(new Date().toISOString())}</bdi></span>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('more')} data-part="bxhome.actions">
        {ACTIONS.map((a) => <button key={a.k} type="button" className={a.primary ? 'bx-btn bx-btn-primary' : 'bx-btn bx-btn-ghost'} onClick={() => go(a.to)}><Icon name={a.icon} size={16} />{t(a.k)}</button>)}
        <span className="bx-cmd-gap" />
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => ins.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><Icon name="chevDown" size={16} />{t('insights')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/reports')}><Icon name="chart" size={16} />{t('allReports')}</button>
      </div>
      {msg ? <p className={msg.ok ? 'bx-note bx-note-ok' : 'bx-note bx-note-bad'} role="status">{msg.text}</p> : null}
      {kpis}
      <div className="bx-rc-grid">{needs}<ACues d={d} go={go} /></div>
      <div ref={ins} className="xh4-insbox">{insights}</div>
    </div>
  );
}

/** A link that opens a page in the app (keeps the address for a new tab). */
export function H4To({ to, go, className, children, label }: { to: string; go: Go; className?: string; children: ReactNode; label?: string }) {
  return <a href={to} className={className} aria-label={label} onClick={(e) => { e.preventDefault(); go(to); }}>{children}</a>;
}

/** Good, watch or bad: a sign and a word, so colour is never the only sign (red only for bad). */
export type H4Tone = 'good' | 'watch' | 'bad';
export function H4Word({ tone, word }: { tone: H4Tone; word?: string }) {
  const { t } = useW(HW4);
  return <span className={`xh4-word xh4-word-${tone}`}><span aria-hidden="true">{tone === 'good' ? '✓' : tone === 'watch' ? '!' : '▼'}</span>{word ?? t(tone === 'good' ? 'tGood' : tone === 'watch' ? 'tWatch' : 'tBad')}</span>;
}

/** Sorting for a table: one column at a time; a new column starts from the top (largest or newest first). */
export function useH4Sort<K extends string>(start: K, startAsc = false) {
  const [s, setS] = useState<{ k: K; asc: boolean }>({ k: start, asc: startAsc });
  const press = (k: K) => setS(s.k === k ? { k, asc: !s.asc } : { k, asc: false });
  const by = <T,>(list: T[], key: (r: T, k: K) => number | string) => [...list].sort((x, y) => {
    const p = key(x, s.k), q = key(y, s.k);
    const c = typeof p === 'number' && typeof q === 'number' ? p - q : String(p).localeCompare(String(q));
    return s.asc ? c : -c;
  });
  return { s, press, by };
}
/** A sortable column header (a button inside the th, with aria-sort). */
export function H4Th<K extends string>({ k, label, sort, num, className }: { k: K; label: string; sort: { s: { k: K; asc: boolean }; press: (k: K) => void }; num?: boolean; className?: string }) {
  const { t } = useW(HW4);
  const on = sort.s.k === k;
  return (
    <th scope="col" className={[num ? 'bx-num' : '', className ?? ''].join(' ').trim() || undefined} aria-sort={on ? (sort.s.asc ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="xh4-sortbtn" title={t('sortBy', { col: label })} onClick={() => sort.press(k)}>{label}<span aria-hidden="true">{on ? (sort.s.asc ? ' ▲' : ' ▼') : ' ↕'}</span></button>
    </th>
  );
}

// ---------------------------------------------------------------- the three new charts (used by O, P and Q's picker)

/** Cash over the next 30 days: what should come in (customers' balances that are not late yet), what goes out (supplier bills, VAT),
 *  and the bank balance day by day. The expected dates of customer payments are a sample guess; late money is left out. */
export function cashAhead(d: Data) {
  const start = figures(d).cash;
  const days = Array.from({ length: 30 }, () => ({ inn: 0, out: 0 }));
  const add = (i: number, k: 'inn' | 'out', v: number) => { const x = days[Math.min(29, Math.max(0, i))]; if (x) x[k] += v; };
  let late = 0;
  Object.values(CUSTOMER_FACTS).forEach((c, i) => {
    late += c.overdueMinor;
    const current = c.balanceMinor - c.overdueMinor;
    if (current > 0) add(3 + ((i * 9) % 26), 'inn', current);
  });
  for (const b of BILLS_DUE) if (b.inDays < 30) add(b.inDays, 'out', b.amountMinor);
  if (d.vatDueMinor > 0) add(3, 'out', d.vatDueMinor);
  let bal = start;
  const line = days.map((x) => (bal += x.inn - x.out));
  const low = Math.min(start, ...line);
  const lowDay = line.indexOf(low);
  return { start, days, line, inn: days.reduce((s, x) => s + x.inn, 0), out: days.reduce((s, x) => s + x.out, 0), end: line[29] ?? start, low, lowDay, late };
}

/** The date of a day from today, as an ISO string. */
const dayIso = (i: number) => new Date(Date.now() + i * DAY).toISOString();

export function CashChart({ d, go }: { d: Data; go: Go }) {
  const { t } = useW(HW4);
  const f = useFmt();
  const c = cashAhead(d);
  const W = 300, H = 120, top = 8, mid = 78;
  const lo = Math.min(0, c.low), hi = Math.max(1, c.start, ...c.line);
  const y = (v: number) => top + (1 - (v - lo) / (hi - lo || 1)) * (mid - top);
  const pts = [c.start, ...c.line].map((v, i) => `${(i / 30) * W},${y(v)}`).join(' ');
  const barMax = Math.max(1, ...c.days.map((x) => Math.max(x.inn, x.out)));
  const bw = W / 30;
  const short = c.low < 0;
  const say = short ? t('cashSayShort', { a: whole(c.inn), b: whole(c.out), low: whole(c.low), date: f.short(dayIso(c.lowDay + 1)) })
    : t('cashSay', { a: whole(c.inn), b: whole(c.out), from: whole(c.start), to: whole(c.end), low: whole(c.low), date: f.short(dayIso(c.lowDay + 1)) });
  return (
    <div className="xh4-chartbox">
      <p className={`xh4-says${short ? ' xh4-says-bad' : ''}`}><b>{t('chartSays')}:</b> {say}</p>
      <figure className="xh4-cash">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={say}>
          {lo < 0 ? <line className="xh4-cash-zero" x1="0" x2={W} y1={y(0)} y2={y(0)} /> : null}
          <line className="xh4-cash-base" x1="0" x2={W} y1={H - 1} y2={H - 1} />
          {c.days.map((x, i) => (
            <g key={i}>
              {x.inn ? <rect className="xh4-cash-in" x={i * bw + bw * 0.1} width={bw * 0.38} y={H - 1 - (x.inn / barMax) * 36} height={(x.inn / barMax) * 36}><title>{`${f.short(dayIso(i + 1))} · ${t('cIn')} ${whole(x.inn)}`}</title></rect> : null}
              {x.out ? <rect className="xh4-cash-out" x={i * bw + bw * 0.52} width={bw * 0.38} y={H - 1 - (x.out / barMax) * 36} height={(x.out / barMax) * 36}><title>{`${f.short(dayIso(i + 1))} · ${t('cOut')} ${whole(x.out)}`}</title></rect> : null}
            </g>
          ))}
          <polyline className={`xh4-cash-line${short ? ' xh4-cash-line-bad' : ''}`} points={pts} vectorEffect="non-scaling-stroke" />
        </svg>
        <figcaption className="xh4-axis"><bdi>{t('today')}</bdi><bdi>{f.short(dayIso(10))}</bdi><bdi>{f.short(dayIso(20))}</bdi><bdi>{f.short(dayIso(30))}</bdi></figcaption>
        <p className="xh4-legend"><span><i className="xh4-k-line" />{t('cBalance')}</span><span><i className="xh4-k-in" />{t('cIn')}</span><span><i className="xh4-k-out" />{t('cOut')}</span></p>
      </figure>
      <dl className="xh4-facts">
        <div><dt>{t('cIn')}</dt><dd className="bx-num">{whole(c.inn)}</dd></div>
        <div><dt>{t('cOut')}</dt><dd className="bx-num">{whole(c.out)}</dd></div>
        <div><dt>{t('cLow')}</dt><dd className={`bx-num${short ? ' xh4-bad' : ''}`}>{whole(c.low)}</dd></div>
        <div><dt>{t('cEnd')}</dt><dd className="bx-num">{whole(c.end)}</dd></div>
      </dl>
      <p className="bx-small bx-muted">{c.late > 0 ? t('cashLateOut', { amount: whole(c.late) }) : null} {t('cashSample')}</p>
      <div className="xh4-chart-links">
        <button type="button" className="bx-btn bx-btn-ghost xh4-btn" onClick={() => go('/bx/money/bank')}>{t('openBank')}</button>
        <button type="button" className="bx-btn bx-btn-ghost xh4-btn" onClick={() => go('/bx/buy/bills')}>{t('openBills')}</button>
      </div>
    </div>
  );
}

/** Sales in each of the last 12 weeks, and the same weeks last year (sample: the sample company has no last year; one factor, about
 *  12% smaller, with a small spread, so the change reads like a real business). */
export function weeksOf(d: Data) {
  const now = Date.now();
  const weeks = Array.from({ length: 12 }, (_, k) => {
    const from = now - (12 - k) * 7 * DAY, to = from + 7 * DAY;
    const v = d.orders.filter((o) => { const at = new Date(o.createdAt).getTime(); return o.status !== 'cancelled' && at >= from && at < to; }).reduce((s, o) => s + o.totalMinor, 0);
    return { from, v };
  });
  const avg = weeks.reduce((s, w) => s + w.v, 0) / 12;
  return weeks.map((w, k) => ({ ...w, ly: Math.round((0.6 * w.v + 0.4 * avg) * (0.88 + (((k * 37) % 9) - 4) / 100)) }));
}

export function WeeksChart({ d, go }: { d: Data; go: Go }) {
  const { t } = useW(HW4);
  const f = useFmt();
  const ws = weeksOf(d);
  const now = ws.reduce((s, w) => s + w.v, 0), ly = ws.reduce((s, w) => s + w.ly, 0);
  const pct = ly ? Math.round(((now - ly) / ly) * 100) : null;
  const best = [...ws].sort((a, b) => b.v - a.v)[0];
  const say = now === 0 ? t('wkNone') : `${pct === null ? t('wkNoLy', { a: whole(now) }) : pct >= 0 ? t('wkUp', { a: whole(now), n: pct }) : t('wkDown', { a: whole(now), n: -pct })}${best ? ` ${t('wkBest', { date: f.short(new Date(best.from).toISOString()), a: whole(best.v) })}` : ''}`;
  const W = 300, H = 110;
  const max = Math.max(1, ...ws.flatMap((w) => [w.v, w.ly]));
  const gw = W / 12;
  const y = (v: number) => H - 2 - (v / max) * (H - 10);
  const pts = ws.map((w, i) => `${i * gw + gw / 2},${y(w.ly)}`).join(' ');
  return (
    <div className="xh4-chartbox">
      <p className={`xh4-says${pct !== null && pct < -10 ? ' xh4-says-bad' : ''}`}><b>{t('chartSays')}:</b> {say}</p>
      <figure className="xh4-weeks">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={say}>
          {ws.map((w, i) => <rect key={w.from} className={`xh4-wk-bar${w === best ? ' xh4-wk-best' : ''}`} x={i * gw + gw * 0.18} width={gw * 0.64} y={y(w.v)} height={H - 2 - y(w.v)}><title>{`${f.short(new Date(w.from).toISOString())} · ${t('wkThis')} ${whole(w.v)} · ${t('wkLast')} ${whole(w.ly)}`}</title></rect>)}
          <polyline className="xh4-wk-ly" points={pts} vectorEffect="non-scaling-stroke" />
          {ws.map((w, i) => <circle key={`c${w.from}`} className="xh4-wk-dot" cx={i * gw + gw / 2} cy={y(w.ly)} r="2.2" />)}
        </svg>
        <figcaption className="xh4-axis">{ws.filter((_, i) => i % 3 === 0).map((w) => <bdi key={w.from}>{f.short(new Date(w.from).toISOString())}</bdi>)}</figcaption>
        <p className="xh4-legend"><span><i className="xh4-k-bar" />{t('wkThis')}</span><span><i className="xh4-k-dot" />{t('wkLast')}</span></p>
      </figure>
      <p className="bx-small bx-muted">{t('wkSample')}</p>
      <div className="xh4-chart-links"><button type="button" className="bx-btn bx-btn-ghost xh4-btn" onClick={() => go('/bx/reports/income')}>{t('seeReport')}</button></div>
    </div>
  );
}

/** Gross profit by month, with the biggest move from one month to the next named. */
export function ProfitChart({ d, go }: { d: Data; go: Go }) {
  const { t } = useW(HW4);
  const f = useFmt();
  const ms = d.months.map((m) => ({ month: m.month, p: m.sales - m.cogs }));
  let mv = -1, size = 0;
  for (let i = 1; i < ms.length; i++) { const s = Math.abs(ms[i]!.p - ms[i - 1]!.p); if (s > size) { size = s; mv = i; } }
  const a = ms[mv - 1], b = ms[mv];
  const up = a && b ? b.p >= a.p : true;
  const best = [...ms].sort((x, y) => y.p - x.p)[0];
  const say = !best ? t('pNone') : `${t('pBest', { m: f.month(best.month), a: whole(best.p) })}${a && b ? ` ${t(up ? 'pMoveUp' : 'pMoveDown', { from: f.month(a.month), to: f.month(b.month), a: whole(size) })}` : ''}`;
  const max = Math.max(1, ...ms.map((m) => m.p));
  const orders = ordersByMonth(d);
  return (
    <div className="xh4-chartbox">
      <p className={`xh4-says${!up ? ' xh4-says-bad' : ''}`}><b>{t('chartSays')}:</b> {say}</p>
      <figure className="xh4-pbars" aria-label={say}>
        <ul>
          {ms.map((m, i) => {
            const inMove = i === mv || i === mv - 1;
            return (
              <li key={m.month} className={inMove ? `xh4-pbar-move xh4-pbar-${up ? 'up' : 'down'}` : undefined}>
                <span className="xh4-pbar-v bx-num">{Math.round(m.p / 100000)}k</span>
                <span className="xh4-pbar-col"><span className="xh4-pbar" style={{ blockSize: `${Math.max(2, (Math.max(0, m.p) / max) * 100)}%` }} title={`${f.month(m.month)} · ${whole(m.p)} · ${t('pOrders', { n: orders[i]?.n ?? 0 })}`} /></span>
                <span className="xh4-pbar-m">{f.month(m.month)}{i === mv ? <span className="xh4-pbar-mark" aria-hidden="true">{up ? ' ▲' : ' ▼'}</span> : null}</span>
              </li>
            );
          })}
        </ul>
        <figcaption className="xh4-legend"><span><i className="xh4-k-bar" />{t('pProfit')}</span>{mv > 0 ? <span><i className={`xh4-k-move xh4-k-move-${up ? 'up' : 'down'}`} />{t('pMove')}</span> : null}</figcaption>
      </figure>
      <div className="xh4-chart-links"><button type="button" className="bx-btn bx-btn-ghost xh4-btn" onClick={() => go('/bx/reports/income')}>{t('seeReport')}</button></div>
    </div>
  );
}
