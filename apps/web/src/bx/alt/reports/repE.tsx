import { type ReactNode, useState } from 'react';
import type { Data } from '../../data';
import { Bars, ShareBars, Spark } from '../../kit/viz';
import { type Go, useFmt, whole } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, Fold, useW } from '../kit';
import { aged, AGE_BANDS, balance, byCustomer, byItem, change, income, repOf, type RepId, share, stockValue, sum, vat } from './calc';
import { Delta, NoReport, ReportHead, Trend, useRun } from './ui';
import { XW } from './words';

// Report page E, "dashboard" (Business Central role centre KPI tiles, SAP Fiori analytical cards): a row of key-figure tiles with
// small charts; picking a tile puts its figure in the large chart below; then cards that explain it, and the full figures folded.

type C = { d: Data; t: (k: keyof typeof XW, v?: Record<string, string | number>) => string; tt: ReturnType<typeof useT>['t']; ar: boolean; f: ReturnType<typeof useFmt>; go: Go };
type Tile = { k: string; label: string; value: string; pct?: number | null; upIsGood?: boolean; spark?: number[]; bad?: boolean; focus: ReactNode };
type Card = { k: string; title: string; body: ReactNode };
const pctFmt = (n: number) => `${n}%`;

function points(c: C, labels: string[], values: number[], fmt: (n: number) => string = whole) {
  return (
    <>
      <Trend values={values} labels={labels} ar={c.ar} label={c.t('trendLabel')} fmt={fmt} />
      <dl className="xr-points">{labels.map((l, i) => <div key={`${l}${i}`}><dt>{l}</dt><dd className="bx-num">{fmt(values[i] ?? 0)}</dd></div>)}</dl>
    </>
  );
}
const acc = (c: C, r: { name: string; nameAr: string | null; code: string }) => `${r.code} ${c.ar ? r.nameAr ?? r.name : r.name}`;

function dash(id: RepId, c: C): { tiles: Tile[]; cards: Card[]; table: ReactNode } {
  const { d, t, tt, f, go } = c;
  switch (id) {
    case 'income': {
      const x = income(d);
      const ml = x.months.map((m) => f.month(m.month));
      const margins = x.months.map((m) => share(m.gp, m.sales));
      return {
        tiles: [
          { k: 'sales', label: t('salesThisMonth'), value: whole(x.now.sales), pct: change(x.now.sales, x.prev.sales), spark: x.months.map((m) => m.sales), focus: points(c, ml, x.months.map((m) => m.sales)) },
          { k: 'gp', label: t('gpThisMonth'), value: whole(x.now.gp), pct: change(x.now.gp, x.prev.gp), spark: x.months.map((m) => m.gp), focus: points(c, ml, x.months.map((m) => m.gp)) },
          { k: 'margin', label: t('marginThisMonth'), value: `${share(x.now.gp, x.now.sales)}%`, pct: change(share(x.now.gp, x.now.sales), share(x.prev.gp, x.prev.sales)), spark: margins, focus: points(c, ml, margins, pctFmt) },
          { k: 'net', label: t('netProfitYear'), value: whole(x.net), bad: x.net < 0, focus: <ShareBars fmt={whole} rows={[...x.cogsAcc, ...x.opexAcc].map((a) => ({ k: a.accountId, label: acc(c, a), value: a.closingMinor, onClick: () => go(`/bx/acc/accounts/${a.accountId}`) }))} /> },
        ],
        cards: [
          { k: 'bars', title: t('salesCostByMonth'), body: <Bars labels={ml} series={[{ name: tt('kRevenue'), values: x.months.map((m) => m.sales), tone: 'a' }, { name: tt('costOfGoods'), values: x.months.map((m) => m.cogs), tone: 'b' }, { name: tt('grossProfit'), values: x.months.map((m) => m.gp), tone: 'c' }]} /> },
          { k: 'costs', title: t('whereCostsWent'), body: <ShareBars fmt={whole} rows={x.opexAcc.filter((a) => a.closingMinor).map((a) => ({ k: a.accountId, label: acc(c, a), value: a.closingMinor, onClick: () => go(`/bx/acc/accounts/${a.accountId}`) }))} /> },
        ],
        table: (
          <table className="bx-table xr-tbl"><thead><tr><th scope="col">{t('month')}</th><th scope="col" className="bx-num">{tt('kRevenue')}</th><th scope="col" className="bx-num">{tt('costOfGoods')}</th><th scope="col" className="bx-num">{tt('grossProfit')}</th><th scope="col" className="bx-num">{t('marginWord')}</th></tr></thead>
            <tbody>{x.months.map((m) => <tr key={m.month}><td>{f.month(m.month)}</td><td className="bx-num">{whole(m.sales)}</td><td className="bx-num">{whole(m.cogs)}</td><td className="bx-num">{whole(m.gp)}</td><td className="bx-num">{share(m.gp, m.sales)}%</td></tr>)}</tbody>
            <tfoot><tr><td>{t('yearToDate')}</td><td className="bx-num">{whole(x.rev)}</td><td className="bx-num">{whole(x.cogs)}</td><td className="bx-num">{whole(x.gross)}</td><td className="bx-num">{share(x.gross, x.rev)}%</td></tr></tfoot>
          </table>
        ),
      };
    }
    case 'balance': {
      const x = balance(d);
      const rows = (xs: typeof x.assets, sign: number) => xs.filter((a) => a.closingMinor).map((a) => ({ k: a.accountId, label: acc(c, a), value: sign * a.closingMinor, onClick: () => go(`/bx/acc/accounts/${a.accountId}`) }));
      return {
        tiles: [
          { k: 'worth', label: t('netWorth'), value: whole(x.worth), bad: x.worth < 0, focus: <ShareBars fmt={whole} rows={[{ k: 'own', label: t('whatYouOwn'), value: x.assetsT }, { k: 'owe', label: t('whatYouOwe'), value: x.liabsT }]} /> },
          { k: 'cash', label: t('cashNow'), value: whole(x.cash), focus: <ShareBars fmt={whole} rows={rows(x.assets.filter((a) => a.code.startsWith('11')), 1)} /> },
          { k: 'own', label: t('whatYouOwn'), value: whole(x.assetsT), focus: <ShareBars fmt={whole} rows={rows(x.assets, 1)} /> },
          { k: 'owe', label: t('whatYouOwe'), value: whole(x.liabsT), focus: <ShareBars fmt={whole} rows={rows(x.liabs, -1)} /> },
        ],
        cards: [
          { k: 'eq', title: tt('kEquity'), body: <ShareBars fmt={whole} rows={[...rows(x.eq, -1), { k: 'p', label: t('profitSoFar'), value: x.profit }]} /> },
          { k: 'check', title: t('checkTitle'), body: <p className={`xr-check ${x.diff ? 'xr-check-bad' : 'xr-check-ok'}`}>{x.diff ? `! ${t('balOff', { diff: whole(Math.abs(x.diff)) })}` : `✓ ${t('balOk')}`}</p> },
        ],
        table: (
          <table className="bx-table xr-tbl"><thead><tr><th scope="col">{t('account')}</th><th scope="col" className="bx-num">{t('today')}</th></tr></thead>
            <tbody>{[...x.assets, ...x.liabs, ...x.eq].filter((a) => a.closingMinor).map((a) => <tr key={a.accountId}><td><button type="button" className="xr-link" onClick={() => go(`/bx/acc/accounts/${a.accountId}`)}>{acc(c, a)}</button></td><td className="bx-num">{whole(a.kind === 'asset' ? a.closingMinor : -a.closingMinor)}</td></tr>)}</tbody>
          </table>
        ),
      };
    }
    case 'aged': {
      const x = aged(d);
      const bandRows = AGE_BANDS.map((b, i) => ({ k: b, label: t(b), value: x.bands[i]! }));
      const oldest = Math.max(0, ...x.rows.map((r) => r.daysLate));
      return {
        tiles: [
          { k: 'total', label: t('owedToYou'), value: whole(x.total), focus: <ShareBars fmt={whole} rows={x.rows.map((r) => ({ k: r.id, label: r.name, value: r.balanceMinor, onClick: () => go(`/bx/sales/customers/${r.id}`) }))} /> },
          { k: 'late', label: t('lateNow'), value: whole(x.overdue), bad: x.overdue > 0, focus: <ShareBars fmt={whole} rows={bandRows.slice(1)} /> },
          { k: 'who', label: t('customersLate'), value: `${x.late.length} / ${x.rows.length}`, focus: <ShareBars fmt={whole} rows={x.late.map((r) => ({ k: r.id, label: `${r.name} · ${t('daysLateN', { n: r.daysLate })}`, value: r.overdueMinor, onClick: () => go(`/bx/sales/customers/${r.id}`) }))} /> },
          { k: 'oldest', label: t('oldestLate'), value: t('daysN', { n: oldest }), bad: oldest > 30, focus: <ShareBars fmt={whole} rows={bandRows} /> },
        ],
        cards: [
          { k: 'bands', title: t('byAge'), body: <ShareBars fmt={whole} rows={bandRows} /> },
          { k: 'call', title: t('whoToCall'), body: x.late.length ? <ul className="xr-plain">{x.late.map((r) => <li key={r.id}><button type="button" className="xr-link" onClick={() => go(`/bx/sales/customers/${r.id}`)}>{r.name}</button><span className="bx-small"><b className="bx-bad">{whole(r.overdueMinor)}</b> · {t('daysLateN', { n: r.daysLate })}</span></li>)}</ul> : <p className="bx-small">✓ {t('nobodyLate')}</p> },
        ],
        table: (
          <div className="bx-tablewrap"><table className="bx-table xr-tbl"><thead><tr><th scope="col">{t('customer')}</th>{AGE_BANDS.map((b) => <th key={b} scope="col" className="bx-num">{t(b)}</th>)}<th scope="col" className="bx-num">{t('total')}</th></tr></thead>
            <tbody>{x.rows.map((r) => <tr key={r.id}><td>{r.name}</td>{r.bands.map((v, i) => <td key={AGE_BANDS[i]} className={`bx-num${i && v ? ' bx-bad' : ''}`}>{v ? whole(v) : '—'}</td>)}<td className="bx-num"><b>{whole(r.balanceMinor)}</b></td></tr>)}</tbody>
          </table></div>
        ),
      };
    }
    case 'vat': {
      const x = vat(d);
      const ml = x.rows.map((r) => f.month(r.month));
      return {
        tiles: [
          { k: 'last', label: t('vatLastMonth'), value: whole(x.last?.due ?? 0), pct: x.last && x.prev ? change(x.last.due, x.prev.due) : null, upIsGood: false, spark: x.rows.map((r) => r.due), focus: points(c, ml, x.rows.map((r) => r.due)) },
          { k: 'out', label: tt('vatOnSales'), value: whole(x.out), spark: x.rows.map((r) => r.out), focus: points(c, ml, x.rows.map((r) => r.out)) },
          { k: 'in', label: tt('vatOnBuys'), value: whole(x.in), spark: x.rows.map((r) => r.in), focus: points(c, ml, x.rows.map((r) => r.in)) },
          { k: 'due', label: t('vatDueYear'), value: whole(x.due), focus: <ShareBars fmt={whole} rows={x.rows.filter((r) => r.due > 0).map((r) => ({ k: r.month, label: f.month(r.month), value: r.due, onClick: () => go(`/bx/acc/vat/${r.month}`) }))} /> },
        ],
        cards: [
          { k: 'bars', title: t('salesVsBuys'), body: <Bars labels={ml} series={[{ name: tt('vatOnSales'), values: x.rows.map((r) => r.out), tone: 'a' }, { name: tt('vatOnBuys'), values: x.rows.map((r) => r.in), tone: 'b' }]} /> },
          { k: 'next', title: t('nextReturn'), body: x.last ? <><p className="xr-big">{x.last.returnDueOn ? f.date(x.last.returnDueOn) : '—'}</p><p className="bx-small bx-muted">{t('returnFor', { month: f.month(x.last.month) })}</p><button type="button" className="bx-btn" onClick={() => go(`/bx/acc/vat/${x.last!.month}`)}>{t('openVatMonth')}</button></> : <p className="bx-small">{t('vatNone')}</p> },
        ],
        table: (
          <table className="bx-table xr-tbl"><thead><tr><th scope="col">{t('month')}</th><th scope="col" className="bx-num">{tt('vatOnSales')}</th><th scope="col" className="bx-num">{tt('vatOnBuys')}</th><th scope="col" className="bx-num">{t('due')}</th></tr></thead>
            <tbody>{x.rows.map((r) => <tr key={r.month}><td><button type="button" className="xr-link" onClick={() => go(`/bx/acc/vat/${r.month}`)}>{f.month(r.month)}</button></td><td className="bx-num">{whole(r.out)}</td><td className="bx-num">{whole(r.in)}</td><td className="bx-num"><b>{whole(r.due)}</b></td></tr>)}</tbody>
          </table>
        ),
      };
    }
    case 'bycustomer': {
      const x = byCustomer(d);
      const ml = x.keys.map((m) => f.month(m));
      const n = sum(x.rows, (r) => r.n);
      const moves = x.rows.map((r) => ({ ...r, pct: change(r.now, r.last) })).filter((r) => r.pct !== null).sort((a, b) => Math.abs(b.pct!) - Math.abs(a.pct!)).slice(0, 4);
      return {
        tiles: [
          { k: 'now', label: t('salesThisMonth'), value: whole(x.now), pct: change(x.now, x.last), spark: x.months, focus: points(c, ml, x.months) },
          { k: 'all', label: t('salesWithVatAll'), value: whole(x.total), focus: <ShareBars fmt={whole} rows={x.rows.map((r) => ({ k: r.id, label: r.name, value: r.total, onClick: () => go(`/bx/sales/customers/${r.id}`) }))} /> },
          { k: 'buyers', label: t('customersBuying'), value: String(x.rows.length), focus: <ShareBars fmt={String} rows={x.rows.map((r) => ({ k: r.id, label: r.name, value: r.n }))} /> },
          { k: 'avg', label: t('avgOrder'), value: whole(n ? x.total / n : 0), focus: <ShareBars fmt={whole} rows={x.rows.map((r) => ({ k: r.id, label: r.name, value: Math.round(r.total / r.n) }))} /> },
        ],
        cards: [
          { k: 'top', title: t('topCustomers'), body: <ShareBars fmt={whole} rows={x.rows.slice(0, 5).map((r) => ({ k: r.id, label: r.name, value: r.total, onClick: () => go(`/bx/sales/customers/${r.id}`) }))} /> },
          { k: 'moves', title: t('biggestMoves'), body: moves.length ? <ul className="xr-plain">{moves.map((r) => <li key={r.id}><span>{r.name}</span><Delta pct={r.pct} /></li>)}</ul> : <p className="bx-small bx-muted">{t('noCompare')}</p> },
        ],
        table: (
          <table className="bx-table xr-tbl"><thead><tr><th scope="col">{t('customer')}</th><th scope="col" className="bx-num">{t('ordersN')}</th><th scope="col" className="bx-num">{t('thisMonth')}</th><th scope="col" className="bx-num">{t('lastMonth')}</th><th scope="col" className="bx-num">{t('total')}</th></tr></thead>
            <tbody>{x.rows.map((r) => <tr key={r.id}><td><button type="button" className="xr-link" onClick={() => go(`/bx/sales/customers/${r.id}`)}>{r.name}</button></td><td className="bx-num">{r.n}</td><td className="bx-num">{whole(r.now)}</td><td className="bx-num">{whole(r.last)}</td><td className="bx-num"><b>{whole(r.total)}</b></td></tr>)}</tbody>
          </table>
        ),
      };
    }
    case 'byitem': {
      const x = byItem(d);
      const ml = x.keys.map((m) => f.month(m));
      const nm = (r: (typeof x.rows)[number]) => (c.ar ? r.item?.nameAr : r.item?.name) ?? r.id;
      return {
        tiles: [
          { k: 'now', label: t('salesThisMonth'), value: whole(x.now), pct: change(x.now, x.last), spark: x.months, focus: points(c, ml, x.months) },
          { k: 'gp', label: t('grossProfitItems'), value: whole(x.gp), focus: <ShareBars fmt={whole} rows={x.rows.map((r) => ({ k: r.id, label: nm(r), value: Math.max(0, r.gp), onClick: () => go(`/bx/stock/items/${r.id}`) }))} /> },
          { k: 'margin', label: t('marginWord'), value: `${share(x.gp, x.value)}%`, focus: <ShareBars fmt={pctFmt} rows={x.rows.map((r) => ({ k: r.id, label: nm(r), value: share(r.gp, r.value) }))} /> },
          { k: 'units', label: t('unitsSold'), value: sum(x.rows, (r) => r.qty).toLocaleString('en-US'), focus: <ShareBars fmt={(v) => v.toLocaleString('en-US')} rows={x.rows.map((r) => ({ k: r.id, label: `${nm(r)} (${r.item?.uom ?? ''})`, value: r.qty }))} /> },
        ],
        cards: [
          { k: 'sales', title: t('salesByItemCard'), body: <ShareBars fmt={whole} rows={x.rows.map((r) => ({ k: r.id, label: nm(r), value: r.value, onClick: () => go(`/bx/stock/items/${r.id}`) }))} /> },
          { k: 'spark', title: t('itemTrends'), body: <ul className="xr-plain">{x.rows.map((r) => <li key={r.id}><span>{nm(r)}</span><span className="xr-mini"><Spark values={r.months} /></span><Delta pct={change(r.now, r.last)} plain /></li>)}</ul> },
        ],
        table: (
          <table className="bx-table xr-tbl"><thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col" className="bx-num">{t('salesBeforeVat')}</th><th scope="col" className="bx-num">{tt('grossProfit')}</th><th scope="col" className="bx-num">{t('marginWord')}</th></tr></thead>
            <tbody>{x.rows.map((r) => <tr key={r.id}><td><button type="button" className="xr-link" onClick={() => go(`/bx/stock/items/${r.id}`)}>{nm(r)}</button></td><td className="bx-num">{r.qty}</td><td className="bx-num">{whole(r.value)}</td><td className="bx-num">{whole(r.gp)}</td><td className="bx-num">{share(r.gp, r.value)}%</td></tr>)}</tbody>
          </table>
        ),
      };
    }
    default: {
      const x = stockValue(d);
      const nm = (r: (typeof x.items)[number]) => (c.ar ? r.item.nameAr : r.item.name);
      return {
        tiles: [
          { k: 'cost', label: t('stockAtCost'), value: whole(x.value), focus: <ShareBars fmt={whole} rows={x.items.map((r) => ({ k: r.id, label: nm(r), value: r.value, onClick: () => go(`/bx/stock/items/${r.id}`) }))} /> },
          { k: 'price', label: t('stockAtPrice'), value: whole(x.atPrice), focus: <ShareBars fmt={whole} rows={x.items.map((r) => ({ k: r.id, label: nm(r), value: r.atPrice }))} /> },
          { k: 'gain', label: t('possibleProfit'), value: whole(x.atPrice - x.value), focus: <ShareBars fmt={whole} rows={x.items.map((r) => ({ k: r.id, label: nm(r), value: r.atPrice - r.value }))} /> },
          { k: 'low', label: t('itemsLow'), value: String(x.low.length), bad: x.low.length > 0, focus: x.low.length ? <ul className="xr-plain">{x.low.map((r) => <li key={r.id}><button type="button" className="xr-link" onClick={() => go(`/bx/stock/items/${r.id}`)}>{nm(r)}</button><span className="bx-small">{t('qtyOfLevel', { q: r.qty, l: r.item.reorderLevel ?? 0, u: r.item.uom })}</span></li>)}</ul> : <p className="bx-small">✓ {t('noneLow')}</p> },
        ],
        cards: [
          { k: 'wh', title: t('byWarehouse'), body: <ShareBars fmt={whole} rows={x.houses.map((h) => ({ k: h.id, label: h.name, value: h.value }))} /> },
          { k: 'item', title: t('byItemCard'), body: <ShareBars fmt={whole} rows={x.items.map((r) => ({ k: r.id, label: `${nm(r)} · ${r.qty} ${r.item.uom}`, value: r.value, onClick: () => go(`/bx/stock/items/${r.id}`) }))} /> },
        ],
        table: (
          <table className="bx-table xr-tbl"><thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col" className="bx-num">{t('unitCost')}</th><th scope="col" className="bx-num">{t('value')}</th></tr></thead>
            <tbody>{x.items.map((r) => <tr key={r.id}><td>{r.item.sku} {nm(r)}{r.low ? <span className="bx-badge bx-badge-warn xr-gap">{t('lowWord')}</span> : null}</td><td className="bx-num">{r.qty} {r.item.uom}</td><td className="bx-num">{whole(r.unit)}</td><td className="bx-num"><b>{whole(r.value)}</b></td></tr>)}</tbody>
            <tfoot><tr><td>{t('total')}</td><td /><td /><td className="bx-num">{whole(x.value)}</td></tr></tfoot>
          </table>
        ),
      };
    }
  }
}

export function RepE({ d, id, go }: AltProps) {
  const rep = repOf(id);
  useRun(rep?.id);
  const { t: tt } = useT();
  const { t, ar } = useW(XW);
  const f = useFmt();
  const [pick, setPick] = useState(0);
  if (!rep) return <NoReport go={go} />;
  const x = dash(rep.id, { d, t, tt, ar, f, go });
  const sel = x.tiles[Math.min(pick, x.tiles.length - 1)]!;
  return (
    <div className="bx-page bx-wide xr" key={rep.id}>
      <ReportHead rep={rep} go={go} kicker={t('dashKicker')} sub={tt(rep.about)} />
      <div className="xr-ktiles" role="group" aria-label={t('pickFigure')} data-part="bxreport.general">
        {x.tiles.map((k, i) => (
          <button key={k.k} type="button" className="xr-ktile" aria-pressed={i === pick} onClick={() => setPick(i)}>
            <span className="bx-small bx-muted">{k.label}</span>
            <b className={`xr-ktile-fig${k.bad ? ' bx-bad' : ''}`}>{k.bad ? <span aria-hidden="true">! </span> : null}{k.value}</b>
            <span className="xr-ktile-foot">{k.pct !== undefined ? <Delta pct={k.pct} upIsGood={k.upIsGood ?? true} plain /> : <span />}{k.spark ? <span className="xr-mini"><Spark values={k.spark} /></span> : null}</span>
          </button>
        ))}
      </div>
      <section className="bx-panel xr-focus" aria-live="polite" data-part="bxreport.lines">
        <h2 className="bx-h3">{sel.label}</h2>
        {sel.focus}
      </section>
      <div className="xr-cards" data-part="bxreport.side">
        {x.cards.map((cd) => <section key={cd.k} className="bx-panel xr-card"><h2 className="bx-h3">{cd.title}</h2>{cd.body}</section>)}
      </div>
      <div data-part="bxreport.totals">
        <Fold className="bx-panel xr-fold" open={false} title={t('allFigures')}><div className="bx-tablewrap">{x.table}</div></Fold>
      </div>
    </div>
  );
}
