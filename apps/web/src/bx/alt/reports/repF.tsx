import { Fragment, type ReactNode, useState } from 'react';
import type { Data } from '../../data';
import { Icon } from '../../icons';
import { Bars, ShareBars } from '../../kit/viz';
import { type Go, useFmt, whole } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, useCompanyName, useW } from '../kit';
import { aged, AGE_BANDS, balance, byCustomer, byItem, change, income, repOf, type RepId, share, stockValue, sum, vat } from './calc';
import { Delta, NoReport, ReportHead, useRun } from './ui';
import { XW } from './words';

// Report page F, "statement first" (NetSuite financial reports with comparison columns and drill-down, Xero's report layout with
// sections that fold): the report as a printed statement, with columns to compare side by side. A line with a ▸ unfolds its
// accounts or details; an account opens its own page. The chart sits beside it.

type C = { d: Data; t: (k: keyof typeof XW, v?: Record<string, string | number>) => string; tt: ReturnType<typeof useT>['t']; ar: boolean; f: ReturnType<typeof useFmt>; go: Go };
type Line = { k: string; label: ReactNode; cells: ReactNode[]; to?: string; kids?: Line[]; detail?: ReactNode; tone?: 'sub' | 'total' | 'kid'; zero?: boolean };
type Sheet = { cols: string[]; lines: Line[]; chart: ReactNode; chartTitle: string; note?: string; period: string };

const W0 = (m: number) => (m ? whole(m) : '—');
const accName = (c: C, a: { code: string; name: string; nameAr: string | null }) => `${a.code} ${c.ar ? a.nameAr ?? a.name : a.name}`;

function sheet(id: RepId, c: C): Sheet {
  const { d, t, tt, f, go } = c;
  const kid = (a: { accountId: string; code: string; name: string; nameAr: string | null }, cells: ReactNode[], minor: number): Line => ({ k: a.accountId, label: accName(c, a), cells, to: `/bx/acc/accounts/${a.accountId}`, tone: 'kid', zero: !minor });
  switch (id) {
    case 'income': {
      const x = income(d);
      const dot = '·';
      return {
        period: t('periodIncome', { now: f.month(x.now.month || '2000-01'), last: f.month(x.prev.month || '2000-01') }),
        cols: [t('thisMonth'), t('lastMonth'), t('changeCol'), t('yearToDate')],
        note: t('noteMonthly'),
        lines: [
          { k: 'rev', label: tt('kRevenue'), cells: [W0(x.now.sales), W0(x.prev.sales), <Delta key="d" pct={change(x.now.sales, x.prev.sales)} plain />, whole(x.rev)], kids: x.revenue.map((a) => kid(a, [dot, dot, '', whole(-a.closingMinor)], a.closingMinor)) },
          { k: 'cogs', label: tt('costOfGoods'), cells: [W0(x.now.cogs), W0(x.prev.cogs), <Delta key="d" pct={change(x.now.cogs, x.prev.cogs)} upIsGood={false} plain />, whole(x.cogs)], kids: x.cogsAcc.map((a) => kid(a, [dot, dot, '', whole(a.closingMinor)], a.closingMinor)) },
          { k: 'gp', label: tt('grossProfit'), tone: 'sub', cells: [W0(x.now.gp), W0(x.prev.gp), <Delta key="d" pct={change(x.now.gp, x.prev.gp)} plain />, whole(x.gross)] },
          { k: 'margin', label: t('marginWord'), tone: 'kid', cells: [`${share(x.now.gp, x.now.sales)}%`, `${share(x.prev.gp, x.prev.sales)}%`, '', `${share(x.gross, x.rev)}%`] },
          { k: 'opex', label: t('otherCosts'), cells: [dot, dot, '', whole(x.opex)], kids: x.opexAcc.map((a) => kid(a, [dot, dot, '', whole(a.closingMinor)], a.closingMinor)) },
          { k: 'net', label: x.net < 0 ? t('netLoss') : tt('netProfit'), tone: 'total', cells: [dot, dot, '', whole(x.net)] },
        ],
        chartTitle: t('salesCostByMonth'),
        chart: <Bars labels={x.months.map((m) => f.month(m.month))} series={[{ name: tt('kRevenue'), values: x.months.map((m) => m.sales), tone: 'a' }, { name: tt('costOfGoods'), values: x.months.map((m) => m.cogs), tone: 'b' }, { name: tt('grossProfit'), values: x.months.map((m) => m.gp), tone: 'c' }]} />,
      };
    }
    case 'balance': {
      const x = balance(d);
      const of = (m: number) => `${share(m, x.assetsT)}%`;
      return {
        period: t('periodToday', { date: f.date(new Date().toISOString()) }),
        cols: [t('today'), t('shareOfAssets')],
        lines: [
          { k: 'a', label: t('whatYouOwn'), cells: [whole(x.assetsT), '100%'], kids: x.assets.map((a) => kid(a, [whole(a.closingMinor), of(a.closingMinor)], a.closingMinor)) },
          { k: 'l', label: t('whatYouOwe'), cells: [whole(x.liabsT), of(x.liabsT)], kids: x.liabs.map((a) => kid(a, [whole(-a.closingMinor), of(-a.closingMinor)], a.closingMinor)) },
          { k: 'e', label: tt('kEquity'), cells: [whole(x.eqT + x.profit), of(x.eqT + x.profit)], kids: [...x.eq.map((a) => kid(a, [whole(-a.closingMinor), of(-a.closingMinor)], a.closingMinor)), { k: 'p', label: t('profitSoFar'), tone: 'kid' as const, cells: [whole(x.profit), of(x.profit)], to: '/bx/reports/income' }] },
          { k: 'r', label: t('oweAndEquity'), tone: 'total', cells: [whole(x.right), of(x.right)] },
          { k: 'chk', label: x.diff ? `! ${t('balOff', { diff: whole(Math.abs(x.diff)) })}` : `✓ ${t('balOk')}`, tone: 'sub', cells: [x.diff ? whole(x.diff) : '0', ''] },
        ],
        chartTitle: t('ownVsOwe'),
        chart: <ShareBars fmt={whole} rows={[{ k: 'a', label: t('whatYouOwn'), value: x.assetsT }, { k: 'l', label: t('whatYouOwe'), value: x.liabsT }, { k: 'e', label: tt('kEquity'), value: Math.max(0, x.eqT + x.profit) }]} />,
      };
    }
    case 'aged': {
      const x = aged(d);
      return {
        period: t('periodToday', { date: f.date(new Date().toISOString()) }),
        cols: [...AGE_BANDS.map((b) => t(b)), t('total')],
        lines: [
          ...x.rows.map((r): Line => ({
            k: r.id, label: r.name, cells: [...r.bands.map((v, i) => (i && v ? <span key={i} className="bx-bad">{whole(v)}</span> : W0(v))), <b key="t">{whole(r.balanceMinor)}</b>],
            detail: (
              <div className="xr-detail">
                <span>{t('salesperson')}: <b>{r.salesperson}</b></span>
                <span>{t('creditLimit')}: <b>{whole(r.limitMinor)}</b> ({t('usedPct', { pct: share(r.balanceMinor, r.limitMinor) })})</span>
                <span>{r.daysLate ? t('daysLateN', { n: r.daysLate }) : t('notLate')}</span>
                <button type="button" className="bx-btn" onClick={() => go(`/bx/sales/customers/${r.id}`)}>{t('openCustomer')}</button>
              </div>
            ),
          })),
          { k: 'tot', label: t('total'), tone: 'total', cells: [...x.bands.map((v) => whole(v)), whole(x.total)] },
          { k: 'pct', label: t('shareWord'), tone: 'kid', cells: [...x.bands.map((v) => `${share(v, x.total)}%`), '100%'] },
        ],
        chartTitle: t('byAge'),
        chart: <ShareBars fmt={whole} rows={AGE_BANDS.map((b, i) => ({ k: b, label: t(b), value: x.bands[i]! }))} />,
      };
    }
    case 'vat': {
      const x = vat(d);
      return {
        period: x.rows.length ? t('periodRange', { from: f.month(x.rows[0]!.month), to: f.month(x.rows[x.rows.length - 1]!.month) }) : t('vatNone'),
        cols: [tt('vatOnSales'), tt('vatOnBuys'), t('due'), t('changeCol')],
        lines: [
          ...x.rows.map((r, i): Line => ({
            k: r.month, label: f.month(r.month), cells: [whole(r.out), whole(r.in), <b key="b">{whole(r.due)}</b>, <Delta key="d" pct={i ? change(r.due, x.rows[i - 1]!.due) : null} upIsGood={false} plain />],
            detail: (
              <div className="xr-detail">
                <span>{t('returnDue')}: <b>{r.returnDueOn ? f.date(r.returnDueOn) : '—'}</b></span>
                <span>{r.ended ? t('monthEnded') : t('monthOpen')}</span>
                <button type="button" className="bx-btn" onClick={() => go(`/bx/acc/vat/${r.month}`)}>{t('openVatMonth')}</button>
              </div>
            ),
          })),
          { k: 'tot', label: t('total'), tone: 'total', cells: [whole(x.out), whole(x.in), whole(x.due), ''] },
        ],
        chartTitle: t('salesVsBuys'),
        chart: <Bars labels={x.rows.map((r) => f.month(r.month))} series={[{ name: tt('vatOnSales'), values: x.rows.map((r) => r.out), tone: 'a' }, { name: tt('vatOnBuys'), values: x.rows.map((r) => r.in), tone: 'b' }]} />,
      };
    }
    case 'bycustomer': {
      const x = byCustomer(d);
      return {
        period: t('periodIncome', { now: f.month(x.keys[2]!), last: f.month(x.keys[1]!) }),
        cols: [t('thisMonth'), t('lastMonth'), t('changeCol'), t('allTime')],
        lines: [
          ...x.rows.map((r): Line => ({
            k: r.id, label: r.name, cells: [W0(r.now), W0(r.last), <Delta key="d" pct={change(r.now, r.last)} plain />, <b key="b">{whole(r.total)}</b>],
            detail: (
              <div className="xr-detail xr-detail-list">
                <span className="bx-small bx-muted">{t('ordersOfN', { n: r.n })}</span>
                <ul className="xr-plain">{r.orders.slice(0, 8).map((o) => <li key={o.id}><button type="button" className="xr-link" onClick={() => go(`/bx/sales/orders/${o.id}`)}>{o.number}</button><span className="bx-small bx-muted">{f.date(o.createdAt)}</span><span className="bx-num">{whole(o.totalMinor)}</span></li>)}</ul>
                <button type="button" className="bx-btn" onClick={() => go(`/bx/sales/customers/${r.id}`)}>{t('openCustomer')}</button>
              </div>
            ),
          })),
          { k: 'tot', label: t('total'), tone: 'total', cells: [whole(x.now), whole(x.last), <Delta key="d" pct={change(x.now, x.last)} plain />, whole(x.total)] },
        ],
        note: t('noteWithVat'),
        chartTitle: t('topCustomers'),
        chart: <ShareBars fmt={whole} rows={x.rows.slice(0, 6).map((r) => ({ k: r.id, label: r.name, value: r.total }))} />,
      };
    }
    case 'byitem': {
      const x = byItem(d);
      const nm = (r: (typeof x.rows)[number]) => (c.ar ? r.item?.nameAr : r.item?.name) ?? r.id;
      return {
        period: t('periodAll'),
        cols: [t('qty'), t('salesBeforeVat'), t('costWord'), tt('grossProfit'), t('marginWord')],
        lines: [
          ...x.rows.map((r): Line => ({
            k: r.id, label: nm(r), cells: [`${r.qty.toLocaleString('en-US')} ${r.item?.uom ?? ''}`, whole(r.value), whole(r.cost), <b key="b">{whole(r.gp)}</b>, `${share(r.gp, r.value)}%`],
            detail: (
              <div className="xr-detail">
                <span>{t('thisMonth')}: <b>{whole(r.now)}</b></span>
                <span>{t('lastMonth')}: <b>{whole(r.last)}</b></span>
                <Delta pct={change(r.now, r.last)} />
                <button type="button" className="bx-btn" onClick={() => go(`/bx/stock/items/${r.id}`)}>{t('openItem')}</button>
              </div>
            ),
          })),
          { k: 'tot', label: t('total'), tone: 'total', cells: [sum(x.rows, (r) => r.qty).toLocaleString('en-US'), whole(x.value), whole(x.cost), whole(x.gp), `${share(x.gp, x.value)}%`] },
        ],
        chartTitle: t('grossProfitItems'),
        chart: <ShareBars fmt={whole} rows={x.rows.map((r) => ({ k: r.id, label: nm(r), value: Math.max(0, r.gp) }))} />,
      };
    }
    default: {
      const x = stockValue(d);
      const nm = (i?: { name: string; nameAr: string }, id = '') => (i ? (c.ar ? i.nameAr : i.name) : id);
      return {
        period: t('periodToday', { date: f.date(new Date().toISOString()) }),
        cols: [t('qty'), t('unitCost'), t('value'), t('shareWord')],
        lines: [
          ...x.houses.map((h): Line => ({
            k: h.id, label: h.name, cells: ['', '', <b key="b">{whole(h.value)}</b>, `${share(h.value, x.value)}%`],
            kids: h.rows.map((r) => ({ k: `${h.id}-${r.id}`, label: nm(r.item, r.id), tone: 'kid' as const, to: `/bx/stock/items/${r.id}`, cells: [`${r.qty} ${r.item?.uom ?? ''}`, whole(r.unit), whole(r.value), `${share(r.value, x.value)}%`] })),
          })),
          { k: 'tot', label: t('total'), tone: 'total', cells: ['', '', whole(x.value), '100%'] },
        ],
        note: t('noteAtCost'),
        chartTitle: t('byWarehouse'),
        chart: <ShareBars fmt={whole} rows={x.houses.map((h) => ({ k: h.id, label: h.name, value: h.value }))} />,
      };
    }
  }
}

export function RepF({ d, id, go }: AltProps) {
  const rep = repOf(id);
  useRun(rep?.id);
  const { t: tt } = useT();
  const { t, ar } = useW(XW);
  const f = useFmt();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [zeros, setZeros] = useState(false);
  const company = useCompanyName() || tt('sampleCompany');
  if (!rep) return <NoReport go={go} />;
  const s = sheet(rep.id, { d, t, tt, ar, f, go });
  const foldable = s.lines.filter((l) => l.kids?.length || l.detail);
  const allOpen = foldable.length > 0 && foldable.every((l) => open[`${rep.id}:${l.k}`]);
  const setAll = (on: boolean) => setOpen(Object.fromEntries(foldable.map((l) => [`${rep.id}:${l.k}`, on])));
  const span = s.cols.length + 1;
  const row = (l: Line) => {
    const key = `${rep.id}:${l.k}`;
    const can = !!(l.kids?.length || l.detail);
    const on = !!open[key];
    const label = can ? (
      <button type="button" className="xr-fold-btn" aria-expanded={on} onClick={() => setOpen({ ...open, [key]: !on })}>
        <Icon name={on ? 'chevDown' : ar ? 'chevStart' : 'chevEnd'} size={14} />{l.label}
      </button>
    ) : l.to ? <button type="button" className="xr-link" onClick={() => go(l.to!)}>{l.label}</button> : l.label;
    const kids = (l.kids ?? []).filter((k) => zeros || !k.zero);
    return (
      <Fragment key={l.k}>
        <tr className={`xr-st-${l.tone ?? 'group'}`}>
          <th scope="row">{label}</th>
          {l.cells.map((v, i) => <td key={i} className="bx-num">{v}</td>)}
        </tr>
        {on ? kids.map((k) => (
          <tr key={k.k} className="xr-st-kid">
            <th scope="row">{k.to ? <button type="button" className="xr-link" onClick={() => go(k.to!)}>{k.label}</button> : k.label}</th>
            {k.cells.map((v, i) => <td key={i} className="bx-num">{v}</td>)}
          </tr>
        )) : null}
        {on && l.detail ? <tr className="xr-st-detail"><td colSpan={span}>{l.detail}</td></tr> : null}
      </Fragment>
    );
  };
  const hasKids = s.lines.some((l) => l.kids?.length);
  return (
    <div className="bx-page bx-wide xr">
      <ReportHead rep={rep} go={go} kicker={t('statementKicker')} sub={s.period}
        actions={foldable.length ? <button type="button" className="bx-btn" onClick={() => setAll(!allOpen)}>{allOpen ? t('foldAll') : t('unfoldAll')}</button> : null} />
      <div className="xr-st-grid">
        <section className="xr-paper" aria-label={tt(rep.title)} data-part="bxreport.lines">
          <div className="xr-paper-head">
            <span className="xr-paper-co">{company}</span>
            <b>{tt(rep.title)}</b><span className="bx-small bx-muted">{s.period} · EGP</span>
            {hasKids ? <label className="bx-small xr-zero"><input type="checkbox" checked={zeros} onChange={(e) => setZeros(e.target.checked)} /> {t('showZero')}</label> : null}
          </div>
          <div className="bx-tablewrap">
            <table className="xr-st">
              <thead><tr><th scope="col">{t('line')}</th>{s.cols.map((h) => <th key={h} scope="col" className="bx-num">{h}</th>)}</tr></thead>
              <tbody>{s.lines.map(row)}</tbody>
            </table>
          </div>
          {s.note ? <p className="bx-small bx-muted xr-paper-note" data-part="bxreport.totals">{s.note}</p> : null}
        </section>
        <aside className="bx-panel xr-st-side" data-part="bxreport.side">
          <h2 className="bx-h3">{s.chartTitle}</h2>
          {s.chart}
          <p className="bx-small bx-muted">{t('foldTip')}</p>
        </aside>
      </div>
    </div>
  );
}
