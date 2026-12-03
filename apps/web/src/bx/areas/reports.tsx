import type { TrialBalanceRow } from '@erp/shared';
import { type ReactNode, useState } from 'react';
import { LIVE_REPORTS, type LiveId, say, useLiveHead } from '../alt/reports/liveLib';
import type { LK } from '../alt/reports/wordsLive';
import { COST, CUSTOMER_FACTS, type Data, itemOf, onHand, SAMPLE } from '../data';
import type { H, ListCfg, Tone } from '../kit/BxList';
import { Facts, type RecCfg } from '../kit/BxRecord';
import { Bars, Kpis, ShareBars, Spark } from '../kit/viz';
import { ageTotals, useLiveReports } from '../live/reports';
import { whole } from '../Shell';
import { withVat } from '../ui';
import type { Key } from '../words';

// Reports area of the new ERP screens (bx): a list of the reports, each opening as a record page (key figures, then the report in
// folding sections). Every figure comes from the sample data already loaded (ledger, orders, stock); nothing is typed in.
// On real data (bellvox-app, !SAMPLE) list D shows the reports the real books answer (alt/reports/liveLib.ts) with their real figures.

type Report = { id: string; title: Key | LK; group: 'money' | 'sales' | 'stock'; about: Key | LK };
const tx = (h: H, k: Key | LK) => say(k, h.ar, h.t);
const REPORTS: Report[] = [
  { id: 'income', title: 'rIncome', group: 'money', about: 'rIncomeAbout' },
  { id: 'balance', title: 'rBalance', group: 'money', about: 'rBalanceAbout' },
  { id: 'aged', title: 'rAged', group: 'money', about: 'rAgedAbout' },
  { id: 'vat', title: 'rVat', group: 'money', about: 'rVatAbout' },
  { id: 'bycustomer', title: 'rByCustomer', group: 'sales', about: 'rByCustomerAbout' },
  { id: 'byitem', title: 'rByItem', group: 'sales', about: 'rByItemAbout' },
  { id: 'stockvalue', title: 'rStockValue', group: 'stock', about: 'rStockValueAbout' },
];
const GROUP: Record<string, [Key, Tone]> = { money: ['money', 'info'], sales: ['sales', 'ok'], stock: ['stock', 'warn'] };

const leaf = (d: Data, f: (r: TrialBalanceRow) => boolean) => d.tbAll.filter((r) => r.isLeaf && f(r));
const acc = (h: H, r: TrialBalanceRow) => (h.ar ? r.nameAr ?? r.name : r.name);
/** A two-column statement block: name, amount; then its total. */
function Block({ rows, total, totalLabel }: { rows: { k: string; label: ReactNode; minor: number }[]; total: number; totalLabel: string }) {
  return (
    <table className="bx-table bx-statement">
      <tbody>{rows.map((r) => <tr key={r.k}><td>{r.label}</td><td className="bx-num">{whole(r.minor)}</td></tr>)}</tbody>
      <tfoot><tr><td>{totalLabel}</td><td className="bx-num">{whole(total)}</td></tr></tfoot>
    </table>
  );
}

function figures(rep: Report, d: Data) {
  const revenue = leaf(d, (r) => r.kind === 'revenue'); const expense = leaf(d, (r) => r.kind === 'expense');
  const rev = revenue.reduce((s, r) => s - r.closingMinor, 0); const exp = expense.reduce((s, r) => s + r.closingMinor, 0);
  const assets = leaf(d, (r) => r.kind === 'asset'); const liabs = leaf(d, (r) => r.kind === 'liability'); const eq = leaf(d, (r) => r.kind === 'equity');
  const sold = d.orders.filter((o) => o.status !== 'cancelled');
  const stockValue = d.items.reduce((s, i) => s + onHand(d, i.id) * (COST[i.id] ?? 0), 0);
  return { revenue, expense, rev, exp, profit: rev - exp, assets, liabs, eq, sold, stockValue,
    assetsT: assets.reduce((s, r) => s + r.closingMinor, 0), liabsT: -liabs.reduce((s, r) => s + r.closingMinor, 0), eqT: -eq.reduce((s, r) => s + r.closingMinor, 0) };
}


// Version D (Ben, 1 Dec 2026, on screens 33 and 34: "so shit"): a report library with each report's headline figure and trend, and
// report pages built for the report: months side by side, shares of the total, charts beside the numbers, checks that the figures
// add up. The versions he can pick from (A, B, C) stay as they were.
const pct = (part: number, of: number) => (of ? `${Math.round((part / of) * 100)}%` : '—');
const ageOf = (c: { balanceMinor: number; overdueMinor: number; daysLate: number }) => { const b = c.daysLate > 90 ? 3 : c.daysLate > 60 ? 2 : c.daysLate > 30 ? 1 : 0; const out = [c.balanceMinor - c.overdueMinor, 0, 0, 0]; out[b]! += c.overdueMinor; return out; };
function headline(r: Report, h: H): { value: string; sub: string; trend?: number[] } {
  const x = figures(r, h.d);
  const months = h.d.months;
  switch (r.id) {
    case 'income': return { value: whole(x.profit), sub: h.t('profitYear'), trend: months.map((m) => m.sales - m.cogs) };
    case 'balance': return { value: whole(x.assetsT), sub: h.t('totalAssets') };
    case 'aged': return { value: whole(Object.values(CUSTOMER_FACTS).reduce((s, c) => s + c.overdueMinor, 0)), sub: h.t('stOverdue') };
    case 'vat': return { value: whole(h.d.vatMonths.reduce((s, v) => s + v.ledgerDueMinor, 0)), sub: h.t('vatDueCol'), trend: [...h.d.vatMonths].reverse().map((v) => v.ledgerDueMinor) };
    case 'stockvalue': return { value: whole(x.stockValue), sub: h.t('stockValue') };
    case 'bycustomer': return { value: whole(x.sold.reduce((s, o) => s + withVat(o), 0)), sub: h.t('salesWithVat'), trend: months.map((m) => m.sales) };
    default: return { value: whole(x.sold.reduce((s, o) => s + o.totalMinor, 0)), sub: h.t('salesBeforeVat'), trend: months.map((m) => m.sales) };
  }
}
// Version D on real data: each figure from the real reports (alt/reports/liveLib.ts), '…' while they load, '—' when a call failed.
function LiveFig({ id, h, trend }: { id: LiveId; h: H; trend?: boolean }) {
  const x = useLiveHead(id, h.d, h.t, h.ar);
  return trend ? <Spark values={x.trend ?? []} /> : <>{x.value}</>;
}
function LiveCard({ r, h }: { r: Report; h: H }) {
  const x = useLiveHead(r.id as LiveId, h.d, h.t, h.ar);
  return (
    <>
      <span className="bx-row-top"><b>{tx(h, r.title)}</b><span className={`bx-badge bx-badge-${GROUP[r.group]![1]}`}>{h.t(GROUP[r.group]![0])}</span></span>
      <span className="bx-muted bx-small">{x.sub}</span>
      <span className="bx-repcard-fig">{x.value}</span>
      {x.trend && x.trend.length > 1 ? <Spark values={x.trend} /> : null}
      <span className="bx-muted bx-small">{tx(h, r.about)}</span>
    </>
  );
}
function LiveBand({ h }: { h: H }) {
  const { r, err } = useLiveReports();
  const dash = r || err ? '—' : '…';
  const now = r?.months?.[r.months.length - 1];
  return <Kpis items={[
    { label: h.t('salesThisMonth'), value: now ? whole(now.sales) : dash, onClick: () => h.go('/bx/reports/margin') },
    { label: h.t('profitYear'), value: r?.income ? whole(r.income.now.netProfitMinor) : dash, onClick: () => h.go('/bx/reports/income') },
    { label: h.t('stOverdue'), value: r?.ageIn ? whole(ageTotals(r.ageIn).late) : dash, tone: 'bad', onClick: () => h.go('/bx/reports/aged') },
    // Open supplier bills and expenses only; the balance sheet's payables hold more (tester, 3 Dec 2026), so the label says which.
    { label: say('lvOweOpen', h.ar, h.t), value: r?.ageOut ? whole(ageTotals(r.ageOut).total) : dash, onClick: () => h.go('/bx/reports/agedout') },
  ]} />;
}

const reportsListD: ListCfg<Report> = {
  key: 'bxreports', title: 'reports', area: 'reports', rows: () => (SAMPLE ? REPORTS : LIVE_REPORTS), id: (r) => r.id, search: (r, h) => `${tx(h, r.title)} ${tx(h, r.about)}`,
  cols: [
    { k: 'title', label: 'report', get: (r, h) => <span className="bx-named"><span><b>{tx(h, r.title)}</b><small>{tx(h, r.about)}</small></span></span>, sort: (r, h) => tx(h, r.title) },
    { k: 'fig', label: 'now', get: (r, h) => (SAMPLE ? headline(r, h).value : <LiveFig id={r.id as LiveId} h={h} />), num: true },
    { k: 'trend', label: 'trend', get: (r, h) => <span style={{ display: 'inline-block', inlineSize: 120 }}>{SAMPLE ? <Spark values={headline(r, h).trend ?? []} /> : <LiveFig id={r.id as LiveId} h={h} trend />}</span> },
  ],
  gridFirst: true,
  card: (r, h) => { if (!SAMPLE) return <LiveCard r={r} h={h} />; const x = headline(r, h); return (
    <>
      <span className="bx-row-top"><b>{tx(h, r.title)}</b><span className={`bx-badge bx-badge-${GROUP[r.group]![1]}`}>{h.t(GROUP[r.group]![0])}</span></span>
      <span className="bx-muted bx-small">{x.sub}</span>
      <span className="bx-repcard-fig">{x.value}</span>
      {x.trend ? <Spark values={x.trend} /> : null}
      <span className="bx-muted bx-small">{tx(h, r.about)}</span>
    </>
  ); },
  band: (_rows, h) => { if (!SAMPLE) return <LiveBand h={h} />; const fig = figures(REPORTS[0]!, h.d); const now = h.d.months[h.d.months.length - 1]; return <Kpis items={[{ label: h.t('salesThisMonth'), value: whole(now?.sales ?? 0), onClick: () => h.go('/bx/reports/income') }, { label: h.t('profitYear'), value: whole(fig.profit), onClick: () => h.go('/bx/reports/income') }, { label: h.t('stOverdue'), value: whole(Object.values(CUSTOMER_FACTS).reduce((s, c) => s + c.overdueMinor, 0)), tone: 'bad', onClick: () => h.go('/bx/reports/aged') }, { label: h.t('stockValue'), value: whole(fig.stockValue), onClick: () => h.go('/bx/reports/stockvalue') }]} />; },
  open: (r) => `/bx/reports/${r.id}`,
  actions: [{ label: 'buildReport', icon: 'plus', primary: true, to: '/bx/soon/buildReport' }],
  // On real data one click on a tile opens the report (tester, 3 Dec 2026: a side panel and then "Open" took two clicks), and there is
  // no status filter: a report has no status. The sample build stays as Ben voted on it.
  ...(SAMPLE ? {} : { facts: undefined, status: undefined }),
};

/** Income by month: sales, cost of goods, gross profit and margin side by side for the last 3 or 6 months, with the chart. */
function IncomeByMonth({ h }: { h: H }) {
  const n0 = (m: number) => (Math.round(m / 100) || 0).toLocaleString('en-US');
  const [n, setN] = useState(6);
  const ms = h.d.months.slice(-n);
  const tot = (f: (m: { sales: number; cogs: number }) => number) => ms.reduce((s, m) => s + f(m), 0);
  const row = (label: string, f: (m: { sales: number; cogs: number }) => number, cls?: string, pctOf?: boolean) => (
    <tr className={cls}><td>{label}</td>{ms.map((m) => <td key={m.month} className="bx-num">{n0(f(m))}{pctOf ? <div className="bx-pct">{pct(f(m), m.sales)}</div> : null}</td>)}<td className="bx-num"><b>{n0(tot(f))}</b>{pctOf ? <div className="bx-pct">{pct(tot(f), tot((m) => m.sales))}</div> : null}</td></tr>
  );
  return (
    <>
      <div className="bx-seg" role="group" aria-label={h.t('period')}>{[3, 6].map((k) => <button key={k} type="button" aria-pressed={n === k} onClick={() => setN(k)}>{h.t('lastNMonths', { n: k })}</button>)}</div>
      <Bars labels={ms.map((m) => h.f.month(m.month))} series={[{ name: h.t('kRevenue'), values: ms.map((m) => m.sales), tone: 'a' }, { name: h.t('costOfGoods'), values: ms.map((m) => m.cogs), tone: 'b' }, { name: h.t('grossProfit'), values: ms.map((m) => m.sales - m.cogs), tone: 'c' }]} />
      <div className="bx-tablewrap"><table className="bx-table bx-statement-m">
        <thead><tr><th scope="col">EGP</th>{ms.map((m) => <th key={m.month} scope="col" className="bx-num">{h.f.month(m.month)}</th>)}<th scope="col" className="bx-num">{h.t('total')}</th></tr></thead>
        <tbody>{row(h.t('kRevenue'), (m) => m.sales)}{row(h.t('costOfGoods'), (m) => m.cogs)}{row(h.t('grossProfit'), (m) => m.sales - m.cogs, 'bx-sub', true)}</tbody>
      </table></div>
    </>
  );
}
const reportRecordD: Partial<RecCfg<Report>> = {
  // The report takes the whole width; what it shows is in the summary strip.
  side: () => [],
  summary: (r, h) => { const x = headline(r, h); return [{ label: 'now', value: x.value }, { label: 'whatItShows', value: tx(h, r.about) }]; },
  sections: (r, h) => {
    const x = figures(r, h.d);
    if (r.id === 'income') {
      const cogs = x.expense.filter((a) => a.code.startsWith('51')).reduce((s, a) => s + a.closingMinor, 0);
      const opex = x.exp - cogs;
      return [
        { title: 'byMonth', body: <IncomeByMonth h={h} /> },
        { title: 'yearToDate', body: (
          <table className="bx-table bx-statement-m"><tbody>
            <tr><td>{h.t('kRevenue')}</td><td className="bx-num">{whole(x.rev)}</td><td className="bx-num bx-pct">100%</td></tr>
            <tr><td>{h.t('costOfGoods')}</td><td className="bx-num">{whole(cogs)}</td><td className="bx-num bx-pct">{pct(cogs, x.rev)}</td></tr>
            <tr className="bx-sub"><td>{h.t('grossProfit')}</td><td className="bx-num">{whole(x.rev - cogs)}</td><td className="bx-num bx-pct">{pct(x.rev - cogs, x.rev)}</td></tr>
            {x.expense.filter((a) => !a.code.startsWith('51')).map((a) => <tr key={a.code}><td>{a.code} {acc(h, a)}</td><td className="bx-num">{whole(a.closingMinor)}</td><td className="bx-num bx-pct">{pct(a.closingMinor, x.rev)}</td></tr>)}
            <tr className="bx-sub"><td>{h.t('netProfit')}</td><td className="bx-num">{whole(x.rev - cogs - opex)}</td><td className="bx-num bx-pct">{pct(x.rev - cogs - opex, x.rev)}</td></tr>
          </tbody></table>
        ) },
      ];
    }
    if (r.id === 'balance') {
      const right = x.liabsT + x.eqT + x.profit;
      return [
        { title: 'rBalance', body: (
          <div className="bx-two">
            <Block rows={x.assets.map((a) => ({ k: a.code, label: `${a.code} ${acc(h, a)}`, minor: a.closingMinor }))} total={x.assetsT} totalLabel={h.t('totalAssets')} />
            <Block rows={[...x.liabs.map((a) => ({ k: a.code, label: `${a.code} ${acc(h, a)}` as ReactNode, minor: -a.closingMinor })), ...x.eq.map((a) => ({ k: a.code, label: `${a.code} ${acc(h, a)}` as ReactNode, minor: -a.closingMinor })), { k: 'p', label: h.t('profitSoFar'), minor: x.profit }]} total={right} totalLabel={h.t('totalLiabEquity')} />
          </div>
        ) },
        { title: 'checks', body: <p className={`bx-check ${x.assetsT === right ? 'ok' : 'bad'}`}>{x.assetsT === right ? `✓ ${h.t('balancesOk')}` : `! ${h.t('balancesOff', { diff: whole(x.assetsT - right) })}`}</p> },
      ];
    }
    if (r.id === 'aged') {
      const rows = Object.entries(CUSTOMER_FACTS).map(([id, c]) => ({ id, name: h.d.customers.find((k) => k.id === id)?.name ?? id, a: ageOf(c), c })).sort((p, q) => q.c.overdueMinor - p.c.overdueMinor);
      const col = (i: number) => rows.reduce((s, x2) => s + x2.a[i]!, 0);
      return [
        { title: 'rAged', body: (
          <div className="bx-tablewrap"><table className="bx-table bx-statement-m">
            <thead><tr><th scope="col">{h.t('customer')}</th>{['0–30', '31–60', '61–90', '90+'].map((l) => <th key={l} scope="col" className="bx-num">{l}</th>)}<th scope="col" className="bx-num">{h.t('total')}</th></tr></thead>
            <tbody>{rows.map((x2) => <tr key={x2.id} onClick={() => h.go(`/bx/sales/customers/${x2.id}`)}><td>{x2.name}</td>{x2.a.map((v, i) => <td key={i} className={`bx-num${i > 0 && v ? ' bx-bad' : ''}`}>{v ? whole(v) : '—'}</td>)}<td className="bx-num"><b>{whole(x2.c.balanceMinor)}</b></td></tr>)}</tbody>
            <tfoot><tr><td>{h.t('total')}</td>{[0, 1, 2, 3].map((i) => <td key={i} className="bx-num">{whole(col(i))}</td>)}<td className="bx-num">{whole(rows.reduce((s, x2) => s + x2.c.balanceMinor, 0))}</td></tr></tfoot>
          </table></div>
        ) },
        { title: 'stOverdue', body: <ShareBars fmt={whole} rows={rows.filter((x2) => x2.c.overdueMinor).map((x2) => ({ k: x2.id, label: x2.name, value: x2.c.overdueMinor, onClick: () => h.go(`/bx/sales/customers/${x2.id}`) }))} /> },
      ];
    }
    if (r.id === 'vat') {
      const vm = [...h.d.vatMonths].reverse();
      return [{ title: 'rVat', body: (
        <>
          <Bars labels={vm.map((v) => h.f.month(v.month))} series={[{ name: h.t('vatOnSales'), values: vm.map((v) => v.ledgerOutputMinor), tone: 'a' }, { name: h.t('vatOnBuys'), values: vm.map((v) => v.ledgerInputMinor), tone: 'b' }]} />
          <div className="bx-tablewrap"><table className="bx-table bx-statement-m"><thead><tr><th scope="col">{h.t('month')}</th><th scope="col" className="bx-num">{h.t('vatOnSales')}</th><th scope="col" className="bx-num">{h.t('vatOnBuys')}</th><th scope="col" className="bx-num">{h.t('vatDueCol')}</th></tr></thead>
            <tbody>{vm.map((v) => <tr key={v.month} onClick={() => h.go(`/bx/acc/vat/${v.month}`)}><td>{h.f.month(v.month)}</td><td className="bx-num">{whole(v.ledgerOutputMinor)}</td><td className="bx-num">{whole(v.ledgerInputMinor)}</td><td className={`bx-num${v.ledgerDueMinor < 0 ? ' bx-good' : ''}`}><b>{whole(v.ledgerDueMinor)}</b></td></tr>)}</tbody></table></div>
        </>
      ) }];
    }
    if (r.id === 'stockvalue') return [
      { title: 'byItem', body: <ShareBars fmt={whole} rows={h.d.items.map((i) => ({ k: i.id, label: `${h.ar ? i.nameAr : i.name} · ${onHand(h.d, i.id)} ${i.uom}`, value: onHand(h.d, i.id) * (COST[i.id] ?? 0), onClick: () => h.go(`/bx/stock/items/${i.id}`) })).sort((a, b) => b.value - a.value)} /> },
      { title: 'byWarehouse', body: <ShareBars fmt={whole} rows={h.d.warehouses.map((w) => ({ k: w.id, label: w.name, value: h.d.stock.filter((s2) => s2.warehouseId === w.id).reduce((s2, r2) => s2 + r2.onHand * (COST[r2.itemId] ?? 0), 0) }))} /> },
    ];
    if (r.id === 'bycustomer') {
      const by = new Map<string, { v: number; n: number }>(); for (const o of x.sold) { const e = by.get(o.customerId) ?? { v: 0, n: 0 }; e.v += withVat(o); e.n += 1; by.set(o.customerId, e); }
      const rows = [...by].sort((a, b) => b[1].v - a[1].v);
      return [
        { title: 'rByCustomer', body: <ShareBars fmt={whole} rows={rows.map(([id, e]) => ({ k: id, label: h.d.customers.find((c) => c.id === id)?.name ?? id, value: e.v, onClick: () => h.go(`/bx/sales/customers/${id}`) }))} /> },
        { title: 'details', body: <table className="bx-table bx-statement-m"><thead><tr><th scope="col">{h.t('customer')}</th><th scope="col" className="bx-num">{h.t('ordersCount')}</th><th scope="col" className="bx-num">{h.t('avgOrder')}</th><th scope="col" className="bx-num">{h.t('salesWithVat')}</th></tr></thead><tbody>{rows.map(([id, e]) => <tr key={id}><td>{h.d.customers.find((c) => c.id === id)?.name ?? id}</td><td className="bx-num">{e.n}</td><td className="bx-num">{whole(e.v / e.n)}</td><td className="bx-num"><b>{whole(e.v)}</b></td></tr>)}</tbody></table> },
      ];
    }
    const by = new Map<string, { v: number; q: number; c: number }>(); for (const o of x.sold) for (const l of o.lines) { const e = by.get(l.itemId) ?? { v: 0, q: 0, c: 0 }; e.v += l.qty * l.unitPriceMinor; e.q += l.qty; e.c += l.qty * (COST[l.itemId] ?? 0); by.set(l.itemId, e); }
    const rows = [...by].sort((a, b) => b[1].v - a[1].v);
    const nm = (id: string) => (h.ar ? itemOf(h.d, id)?.nameAr : itemOf(h.d, id)?.name) ?? id;
    return [
      { title: 'rByItem', body: <ShareBars fmt={whole} rows={rows.map(([id, e]) => ({ k: id, label: nm(id), value: e.v, onClick: () => h.go(`/bx/stock/items/${id}`) }))} /> },
      { title: 'details', body: <table className="bx-table bx-statement-m"><thead><tr><th scope="col">{h.t('item')}</th><th scope="col" className="bx-num">{h.t('qty')}</th><th scope="col" className="bx-num">{h.t('salesBeforeVat')}</th><th scope="col" className="bx-num">{h.t('grossProfit')}</th><th scope="col" className="bx-num">{h.t('margin')}</th></tr></thead><tbody>{rows.map(([id, e]) => <tr key={id}><td>{nm(id)}</td><td className="bx-num">{e.q}</td><td className="bx-num">{whole(e.v)}</td><td className="bx-num">{whole(e.v - e.c)}</td><td className="bx-num">{pct(e.v - e.c, e.v)}</td></tr>)}</tbody></table> },
    ];
  },
};

export const reportsList: ListCfg<Report> = {
  D: reportsListD,
  key: 'bxreports', title: 'reports', area: 'reports', areaTo: '/bx/reports',
  rows: () => REPORTS, id: (r) => r.id, search: (r, h) => `${tx(h, r.title)} ${tx(h, r.about)}`,
  cols: [
    { k: 'title', label: 'report', get: (r, h) => tx(h, r.title), sort: (r, h) => tx(h, r.title) },
    { k: 'about', label: 'whatItShows', get: (r, h) => tx(h, r.about), muted: true },
  ],
  status: { get: (r) => r.group, label: (s, h) => h.t(GROUP[s]![0]), tone: (s) => GROUP[s]![1], order: ['money', 'sales', 'stock'] },
  facts: (r, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{h.t(GROUP[r.group]![0])}</p><h2 className="bx-h2">{tx(h, r.title)}</h2></div></header>
      <p className="bx-small">{tx(h, r.about)}</p>
    </>
  ),
  open: (r) => `/bx/reports/${r.id}`,
  actions: [{ label: 'buildReport', icon: 'plus', primary: true, to: '/bx/soon/buildReport' }],
};

export const reportRecord: RecCfg<Report> = {
  D: reportRecordD,
  key: 'bxreport', area: 'reports', areaTo: '/bx/reports', list: 'reports', listTo: '/bx/reports',
  find: (_d, id) => REPORTS.find((r) => r.id === id), all: () => REPORTS, id: (r) => r.id,
  kicker: 'report', title: (r, h) => tx(h, r.title),
  summary: (r, h) => {
    const x = figures(r, h.d);
    if (r.id === 'income') return [{ label: 'kRevenue', value: whole(x.rev) }, { label: 'kExpense', value: whole(x.exp) }, { label: 'profit', value: whole(x.profit) }, { label: 'margin', value: x.rev ? `${Math.round((x.profit / x.rev) * 100)}%` : '—' }];
    if (r.id === 'balance') return [{ label: 'kAsset', value: whole(x.assetsT) }, { label: 'kLiability', value: whole(x.liabsT) }, { label: 'kEquity', value: whole(x.eqT + x.profit) }];
    if (r.id === 'aged') { const v = Object.values(CUSTOMER_FACTS); return [{ label: 'owedToYou', value: whole(v.reduce((s, c) => s + c.balanceMinor, 0)) }, { label: 'stOverdue', value: whole(v.reduce((s, c) => s + c.overdueMinor, 0)) }]; }
    if (r.id === 'vat') return [{ label: 'vatOnSales', value: whole(h.d.vatMonths.reduce((s, v) => s + v.ledgerOutputMinor, 0)) }, { label: 'vatOnBuys', value: whole(h.d.vatMonths.reduce((s, v) => s + v.ledgerInputMinor, 0)) }, { label: 'vatDueCol', value: whole(h.d.vatMonths.reduce((s, v) => s + v.ledgerDueMinor, 0)) }];
    if (r.id === 'stockvalue') return [{ label: 'stockValue', value: whole(x.stockValue) }, { label: 'items', value: h.d.items.length }];
    return [{ label: 'salesWithVat', value: whole(x.sold.reduce((s, o) => s + withVat(o), 0)) }, { label: 'ordersCount', value: x.sold.length }];
  },
  sections: (r, h) => {
    const x = figures(r, h.d);
    if (r.id === 'income') return [
      { title: 'kRevenue', body: <Block rows={x.revenue.map((a) => ({ k: a.code, label: `${a.code} ${acc(h, a)}`, minor: -a.closingMinor }))} total={x.rev} totalLabel={h.t('totalRevenue')} /> },
      { title: 'kExpense', body: <Block rows={x.expense.map((a) => ({ k: a.code, label: `${a.code} ${acc(h, a)}`, minor: a.closingMinor }))} total={x.exp} totalLabel={h.t('totalExpense')} /> },
      { title: 'profit', body: <Facts items={[{ label: h.t('profit'), value: whole(x.profit), bad: x.profit < 0 }]} /> },
    ];
    if (r.id === 'balance') return [
      { title: 'kAsset', body: <Block rows={x.assets.map((a) => ({ k: a.code, label: `${a.code} ${acc(h, a)}`, minor: a.closingMinor }))} total={x.assetsT} totalLabel={h.t('totalAssets')} /> },
      { title: 'kLiability', body: <Block rows={x.liabs.map((a) => ({ k: a.code, label: `${a.code} ${acc(h, a)}`, minor: -a.closingMinor }))} total={x.liabsT} totalLabel={h.t('totalLiabilities')} /> },
      { title: 'kEquity', body: <Block rows={[...x.eq.map((a) => ({ k: a.code, label: `${a.code} ${acc(h, a)}` as ReactNode, minor: -a.closingMinor })), { k: 'p', label: h.t('profitSoFar'), minor: x.profit }]} total={x.eqT + x.profit} totalLabel={h.t('totalEquity')} /> },
    ];
    if (r.id === 'aged') return [{ title: 'rAged', body: (
      <table className="bx-table"><thead><tr><th scope="col">{h.t('customer')}</th><th scope="col" className="bx-num">{h.t('balance')}</th><th scope="col" className="bx-num">{h.t('notDueYet')}</th><th scope="col" className="bx-num">{h.t('stOverdue')}</th><th scope="col" className="bx-num">{h.t('daysLate')}</th></tr></thead>
        <tbody>{Object.entries(CUSTOMER_FACTS).sort((a, b) => b[1].overdueMinor - a[1].overdueMinor).map(([id, c]) => <tr key={id} onClick={() => h.go(`/bx/sales/customers/${id}`)}><td>{h.d.customers.find((x) => x.id === id)?.name ?? id}</td><td className="bx-num">{whole(c.balanceMinor)}</td><td className="bx-num">{whole(c.balanceMinor - c.overdueMinor)}</td><td className={`bx-num ${c.overdueMinor ? 'bx-bad' : ''}`}>{whole(c.overdueMinor)}</td><td className="bx-num">{c.daysLate || '—'}</td></tr>)}</tbody></table>
    ) }];
    if (r.id === 'vat') return [{ title: 'vatMonths', body: <Block rows={h.d.vatMonths.map((v) => ({ k: v.month, label: h.f.month(v.month), minor: v.ledgerDueMinor }))} total={h.d.vatMonths.reduce((s, v) => s + v.ledgerDueMinor, 0)} totalLabel={h.t('vatDueCol')} /> }];
    if (r.id === 'stockvalue') return [{ title: 'rStockValue', body: <Block rows={h.d.items.map((i) => ({ k: i.id, label: `${i.sku} ${h.ar ? i.nameAr : i.name} · ${onHand(h.d, i.id)} ${i.uom}`, minor: onHand(h.d, i.id) * (COST[i.id] ?? 0) }))} total={x.stockValue} totalLabel={h.t('stockValue')} /> }];
    if (r.id === 'bycustomer') {
      const by = new Map<string, number>(); for (const o of x.sold) by.set(o.customerId, (by.get(o.customerId) ?? 0) + withVat(o));
      return [{ title: 'rByCustomer', body: <Block rows={[...by].sort((a, b) => b[1] - a[1]).map(([id, m]) => ({ k: id, label: h.d.customers.find((c) => c.id === id)?.name ?? id, minor: m }))} total={[...by.values()].reduce((s, m) => s + m, 0)} totalLabel={h.t('salesWithVat')} /> }];
    }
    const by = new Map<string, number>(); for (const o of x.sold) for (const l of o.lines) by.set(l.itemId, (by.get(l.itemId) ?? 0) + l.qty * l.unitPriceMinor);
    return [{ title: 'rByItem', body: <Block rows={[...by].sort((a, b) => b[1] - a[1]).map(([id, m]) => ({ k: id, label: (h.ar ? itemOf(h.d, id)?.nameAr : itemOf(h.d, id)?.name) ?? id, minor: m }))} total={[...by.values()].reduce((s, m) => s + m, 0)} totalLabel={h.t('salesBeforeVat')} /> }];
  },
  side: (r, h) => [{ title: 'aboutFigures', body: <p className="bx-small">{tx(h, r.about)} {h.t('aboutFiguresBody')}</p> }],
};
