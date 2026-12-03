import { useState } from 'react';
import { COST, customerOf, type Data, itemOf, poTotal } from '../../data';
import { Icon } from '../../icons';
import { Bars } from '../../kit/viz';
import { useFmt, whole } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, useW } from '../kit';
import { CHART_NAME, CHART_REPORT, CHARTS, type ChartKey, cuesOf, HomeChart, purchasesByMonth, stockValueOf, topOf, useDecide, useNeeds, useStored, useLiveHome } from './common';
import { H3Act, H3Frame, h3Urgency, KIND_ICON, KIND_OF, To, useH3Title, useH3When } from './h3parts';
import { useChartSays } from './ijk';
import { HW } from './words';
import { HW3 } from './wordsH3';

// N, tile options 3: the figures as the last 30 days against the 30 days before (same length, so the change is fair), each with a
// word; needs you by when (late, today, this week and later); the counts as counters you press, problems first; insights as the chart
// you pick, shown as a chart or as a table you sort, over 3 or 6 months.

const DAY = 86_400_000;
type Tone = 'good' | 'watch' | 'bad' | 'same' | 'info';

/** Sales, orders, gross profit and purchases in one window of days (orders and purchase orders not cancelled). */
function windowOf(d: Data, from: number, to: number) {
  let sales = 0, profit = 0, orders = 0, buy = 0;
  for (const o of d.orders) {
    const at = new Date(o.createdAt).getTime();
    if (o.status === 'cancelled' || at < from || at >= to) continue;
    orders += 1;
    for (const l of o.lines) { sales += l.qty * l.unitPriceMinor; profit += l.qty * (l.unitPriceMinor - (COST[l.itemId] ?? 0)); }
  }
  for (const p of d.pos) { const at = new Date(p.createdAt).getTime(); if (p.status !== 'cancelled' && at >= from && at < to) buy += poTotal(p); }
  return { sales, profit, orders, buy, margin: sales ? Math.round((profit / sales) * 100) : null };
}

type SortKey = 'a' | 'b' | 'c' | 'd' | 'e';

export function PageN({ d, go, reload }: AltProps) {
  useLiveHome();
  const { t, ar } = useW(HW3);
  const tt = useT().t;
  const hw = useW(HW).t;
  const f = useFmt();
  const needs = useNeeds(d);
  const when = useH3When();
  const title = useH3Title();
  const says = useChartSays(d);
  const { msg, decide } = useDecide(reload);
  const [lay, setLay] = useStored<{ chart: ChartKey; view: 'chart' | 'table'; months: 3 | 6 }>('n', { chart: 'salesCost', view: 'chart', months: 6 });
  const [sort, setSort] = useState<{ k: SortKey; asc: boolean }>({ k: 'a', asc: false });

  // ---- kpis: the last 30 days against the 30 days before
  const now = Date.now();
  const a = windowOf(d, now - 30 * DAY, now + DAY);
  const b = windowOf(d, now - 60 * DAY, now - 30 * DAY);
  const pct = (x: number, y: number) => (y ? Math.round(((x - y) / y) * 100) : null);
  type Ch = { word: string; tone: Tone; sign: '▲' | '▼' | '=' };
  const change = (x: number, y: number, kind: 'more' | 'info'): Ch => {
    const p = pct(x, y);
    if (p === null) return { word: t('noBefore'), tone: 'info', sign: '=' };
    if (p === 0) return { word: t('same'), tone: 'same', sign: '=' };
    const word = p > 0 ? t('up', { n: p }) : t('down', { n: -p });
    const sign = p > 0 ? '▲' : '▼';
    if (kind === 'info') return { word, tone: 'info', sign };
    return { word, tone: p > 0 ? 'good' : p > -10 ? 'watch' : 'bad', sign };
  };
  const mChange = (): Ch => {
    if (a.margin === null || b.margin === null) return { word: t('noBefore'), tone: 'info', sign: '=' };
    const p = a.margin - b.margin;
    if (p === 0) return { word: t('same'), tone: 'same', sign: '=' };
    return { word: p > 0 ? t('upPts', { n: p }) : t('downPts', { n: -p }), tone: p > 0 ? 'good' : p >= -3 ? 'watch' : 'bad', sign: p > 0 ? '▲' : '▼' };
  };
  const rows: { k: string; label: string; v: string; before: string; ch: Ch; to: string }[] = [
    { k: 'sales', label: t('fSales'), v: whole(a.sales), before: whole(b.sales), ch: change(a.sales, b.sales, 'more'), to: '/bx/sales/orders' },
    { k: 'orders', label: t('fOrders'), v: String(a.orders), before: String(b.orders), ch: change(a.orders, b.orders, 'more'), to: '/bx/sales/orders' },
    { k: 'profit', label: t('fProfit'), v: whole(a.profit), before: whole(b.profit), ch: change(a.profit, b.profit, 'more'), to: '/bx/reports/income' },
    { k: 'margin', label: t('fMargin'), v: a.margin === null ? '—' : `${a.margin}%`, before: b.margin === null ? '—' : `${b.margin}%`, ch: mChange(), to: '/bx/reports/income' },
    { k: 'buy', label: t('fBuy'), v: whole(a.buy), before: whole(b.buy), ch: change(a.buy, b.buy, 'info'), to: '/bx/buy/orders' },
  ];
  const toneWord: Record<Tone, string> = { good: t('wGood'), watch: t('wWatch'), bad: t('wBad'), same: t('same'), info: t('wInfo') };
  const kpis = (
    <section className="xh3-deltas" aria-labelledby="xh3-n-kpis-h" data-part="bxhome.kpis">
      <p className="xh3-deltas-h"><b id="xh3-n-kpis-h">{t('vs30')}</b> <span className="bx-muted">{t('vs30Note')}</span></p>
      <div className="xh3-deltas-row">
        {rows.map((r) => (
          <To key={r.k} to={r.to} go={go} className={`xh3-delta xh3-tone-${r.ch.tone}`}>
            <span className="bx-kpi-label">{r.label}</span>
            <span className="xh3-delta-v bx-num">{r.v}</span>
            <span className={`xh3-delta-ch xh3-delta-${r.ch.tone}`} title={toneWord[r.ch.tone]}>
              <span aria-hidden="true">{r.ch.sign}</span>{r.ch.word}
            </span>
            <span className="xh3-delta-before bx-small bx-muted">{t('before', { v: r.before })}</span>
          </To>
        ))}
      </div>
    </section>
  );

  // ---- needs: by when
  const buckets: { k: 'late' | 'today' | 'week'; h: keyof typeof HW3; rows: typeof needs }[] = [
    { k: 'late', h: 'bLate', rows: needs.filter((n) => n.days < 0) },
    { k: 'today', h: 'bToday', rows: needs.filter((n) => n.days === 0) },
    { k: 'week', h: 'bWeek', rows: needs.filter((n) => n.days > 0) },
  ];
  const needsTile = (
    <section className="bx-panel xh3-when3" aria-labelledby="xh3-n-needs-h" data-part="bxhome.needs">
      <header className="bx-panel-head"><h2 id="xh3-n-needs-h" className="bx-h2">{t('byWhen')} <span className="bx-count">{needs.length}</span></h2></header>
      <div className="xh3-when3-grid">
        {buckets.map((g) => {
          const money = g.rows.reduce((s, n) => s + (n.amount ?? 0), 0);
          return (
            <section key={g.k} className={`xh3-bucket xh3-bucket-${g.k}`} aria-label={t(g.h)}>
              <h3 className="xh3-bucket-h"><span>{t(g.h)}</span><span className="bx-count">{g.rows.length}</span>{money ? <b className="bx-num">{whole(money)}</b> : null}</h3>
              {g.rows.length === 0 ? <p className="bx-small bx-muted">{t('bEmpty')}</p> : null}
              <ul>
                {[...g.rows].sort((x, y) => h3Urgency(x) - h3Urgency(y)).map((n) => (
                  <li key={n.key} className="xh3-bcard">
                    <span className="xh3-bcard-t"><Icon name={KIND_ICON[KIND_OF[n.kind]]} size={14} /><To to={n.to} go={go}>{title(n)}</To></span>
                    <span className="xh3-bcard-m bx-small">
                      {n.kind === 'request' ? <span className="bx-muted">{n.meta}</span> : <><span className={n.days < 0 ? 'bx-bad' : 'bx-muted'}>{when(n)}</span>{n.amount ? <b className="bx-num">{whole(n.amount)}</b> : n.kind === 'low' ? <span className="bx-muted">{n.meta}</span> : null}</>}
                    </span>
                    <H3Act n={n} go={go} decide={decide} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </section>
  );

  // ---- cues: counters you press, problems first
  const AREA: Record<string, keyof typeof HW3> = { ongoingSales: 'aSales', ongoingPurchases: 'aBuy', stockWork: 'aStock' };
  const rank = { bad: 0, watch: 1, plain: 2, zero: 3 } as const;
  const counters = cuesOf(d).flatMap((g) => g.items.map((c) => ({ ...c, area: AREA[g.h] ?? 'aSales', tone: (c.n === 0 ? 'zero' : c.bad ? 'bad' : c.watch ? 'watch' : 'plain') as keyof typeof rank })))
    .sort((x, y) => rank[x.tone] - rank[y.tone] || y.n - x.n);
  const cues = (
    <aside className="bx-panel xh3-counters" aria-labelledby="xh3-n-cues-h" data-part="bxhome.cues">
      <h2 id="xh3-n-cues-h" className="bx-h3">{t('counters')}</h2>
      <p className="bx-small bx-muted">{t('countersNote')}</p>
      <div className="xh3-counter-grid">
        {counters.map((c) => (
          <To key={c.k} to={c.to} go={go} className={`xh3-counter xh3-counter-${c.tone}`}>
            <span className="xh3-counter-area">{t(c.area)}</span>
            <b className="xh3-counter-n bx-num">{c.n}</b>
            <span className="xh3-counter-l">{tt(c.k)}</span>
            {c.tone === 'bad' || c.tone === 'watch' ? <span className="xh3-counter-w">{c.tone === 'bad' ? t('wBad') : t('wWatch')}</span> : null}
          </To>
        ))}
      </div>
    </aside>
  );

  // ---- insights: the chart you pick, as a chart or a table
  const ms = d.months.slice(-lay.months);
  const buyAll = purchasesByMonth(d).slice(-lay.months);
  const monthly = lay.chart === 'salesCost' || lay.chart === 'profit' || lay.chart === 'inOut';
  const series = lay.chart === 'salesCost' ? [{ name: hw('sales'), values: ms.map((m) => m.sales), tone: 'a' as const }, { name: hw('costOfGoods'), values: ms.map((m) => m.cogs), tone: 'b' as const }]
    : lay.chart === 'profit' ? [{ name: hw('grossProfit'), values: ms.map((m) => m.sales - m.cogs), tone: 'c' as const }]
    : [{ name: hw('sales'), values: ms.map((m) => m.sales), tone: 'a' as const }, { name: hw('purchases'), values: buyAll, tone: 'b' as const }];
  const top = topOf(d);
  const listRows = (lay.chart === 'topCustomers' ? top.customers.map(([id, v]) => ({ id, name: customerOf(d, id)?.name ?? id, v }))
    : lay.chart === 'topItems' ? top.items.map(([id, v]) => ({ id, name: (ar ? itemOf(d, id)?.nameAr : itemOf(d, id)?.name) ?? id, v }))
    : stockValueOf(d).map(([id, v]) => ({ id, name: (ar ? itemOf(d, id)?.nameAr : itemOf(d, id)?.name) ?? id, v }))).slice(0, 8);
  const listSum = listRows.reduce((s, r) => s + r.v, 0) || 1;
  const press = (k: SortKey) => setSort(sort.k === k ? { k, asc: !sort.asc } : { k, asc: false });
  const th = (k: SortKey, label: string, num = true) => (
    <th scope="col" className={num ? 'bx-num' : undefined} aria-sort={sort.k === k ? (sort.asc ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="xh3-sortbtn" title={t('sortBy', { col: label })} onClick={() => press(k)}>{label}<span aria-hidden="true">{sort.k === k ? (sort.asc ? ' ▲' : ' ▼') : ' ↕'}</span></button>
    </th>
  );
  const by = <T,>(list: T[], key: (r: T) => number | string) => [...list].sort((x, y) => { const p = key(x), q = key(y); const c = typeof p === 'number' && typeof q === 'number' ? p - q : String(p).localeCompare(String(q)); return sort.asc ? c : -c; });
  const monthRows = ms.map((m, i) => ({ month: m.month, sales: m.sales, cost: m.cogs, profit: m.sales - m.cogs, buy: buyAll[i] ?? 0 }));
  const table = monthly ? (
    <div className="xh3-tablewrap">
      <table className="bx-table xh3-table">
        <caption className="bx-sr">{hw(CHART_NAME[lay.chart])}</caption>
        <thead><tr>{th('a', t('thMonth'), false)}{th('b', t('thSales'))}{th('c', t('thCost'))}{th('d', t('thProfit'))}{th('e', t('thBuy'))}</tr></thead>
        <tbody>{by(monthRows, (r) => (sort.k === 'a' ? r.month : sort.k === 'b' ? r.sales : sort.k === 'c' ? r.cost : sort.k === 'd' ? r.profit : r.buy)).map((r) => (
          <tr key={r.month}><td><bdi>{f.month(r.month)}</bdi></td><td className="bx-num">{whole(r.sales)}</td><td className="bx-num">{whole(r.cost)}</td><td className="bx-num">{whole(r.profit)}</td><td className="bx-num">{whole(r.buy)}</td></tr>
        ))}</tbody>
      </table>
    </div>
  ) : (
    <div className="xh3-tablewrap">
      <table className="bx-table xh3-table">
        <caption className="bx-sr">{hw(CHART_NAME[lay.chart])}</caption>
        <thead><tr>{th('a', t('thName'), false)}{th('b', t('thAmount'))}{th('c', t('thShare'))}</tr></thead>
        <tbody>{by(listRows, (r) => (sort.k === 'a' ? r.name : r.v)).map((r) => (
          <tr key={r.id}><td>{r.name}</td><td className="bx-num">{whole(r.v)}</td><td className="bx-num">{Math.round((r.v / listSum) * 100)}%</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
  const pick = (c: ChartKey) => { setLay({ ...lay, chart: c }); setSort({ k: c === 'salesCost' || c === 'profit' || c === 'inOut' ? 'a' : 'b', asc: false }); };
  const insights = (
    <section className="bx-panel xh3-ct" aria-labelledby="xh3-n-ins-h" data-part="bxhome.insights">
      <header className="bx-panel-head xh3-ct-head">
        <h2 id="xh3-n-ins-h" className="bx-h2">{t('insights')}</h2>
        <label className="xh3-select"><span className="bx-small bx-muted">{t('pickChart')}</span>
          <select value={lay.chart} onChange={(e) => pick(e.target.value as ChartKey)}>{CHARTS.map((c) => <option key={c} value={c}>{hw(CHART_NAME[c])}</option>)}</select>
        </label>
        <span className="bx-seg" role="group" aria-label={t('view')}>
          <button type="button" aria-pressed={lay.view === 'chart'} onClick={() => setLay({ ...lay, view: 'chart' })}>{t('asChart')}</button>
          <button type="button" aria-pressed={lay.view === 'table'} onClick={() => setLay({ ...lay, view: 'table' })}>{t('asTable')}</button>
        </span>
        {monthly ? (
          <span className="bx-seg" role="group" aria-label={t('months')}>
            <button type="button" aria-pressed={lay.months === 3} onClick={() => setLay({ ...lay, months: 3 })}>{t('m3')}</button>
            <button type="button" aria-pressed={lay.months === 6} onClick={() => setLay({ ...lay, months: 6 })}>{t('m6')}</button>
          </span>
        ) : null}
        <button type="button" className="bx-btn bx-btn-ghost xh3-btn" onClick={() => go(CHART_REPORT[lay.chart])}>{t('seeReport')}</button>
      </header>
      <div className="xh3-pad">
        <p className="xh3-says"><b>{t('chartSays')}:</b> {says(lay.chart)}</p>
        {lay.view === 'table' ? table : monthly ? <Bars labels={ms.map((m) => f.month(m.month))} series={series} height={170} /> : <HomeChart d={d} which={lay.chart} go={go} />}
      </div>
    </section>
  );

  return <H3Frame v="n" go={go} needsN={needs.length} msg={msg} kpis={kpis} needs={needsTile} cues={cues} insights={insights} />;
}
