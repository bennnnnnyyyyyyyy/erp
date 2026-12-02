import { BILLS_DUE, CUSTOMER_FACTS, customerOf, type Data, figures, itemOf, SUPPLIER_FACTS } from '../../data';
import { Icon, type IconName } from '../../icons';
import { type Go, useFmt, whole } from '../../Shell';
import { useT } from '../../words';
import { useW } from '../kit';
import { CHART_NAME, CHART_REPORT, CHARTS, type ChartKey, HomeChart, type Need, purchasesByMonth, REPORT_LINKS, stockValueOf, topOf } from './common';
import { HW } from './words';
import { HW2 } from './wordsIJK';

// Shared parts of the home versions I, J, K (2 Dec 2026, evening: three new versions that start from Ben's pick A). The critique of A
// (.temp/track-c/critique-home-A.md) found: the figures give no verdict, and two of them disagree with the Sales and Purchasing pages;
// "needs you" has no order of urgency; the count tiles push the chart and the reports below the fold.

export type Tone = 'good' | 'watch' | 'bad';
export type Figure = { k: 'cash' | 'sales' | 'margin' | 'owedIn' | 'owedOut'; label: string; value: string; tone: Tone; say: string; to: string };

/** The home figures. Owed to you and owed by you come from the customer and supplier facts, as on the Sales and Purchasing pages, so
 *  every page shows the same totals (Home A takes them from the trial balance, which disagrees). */
export function homeFacts(d: Data) {
  const fig = figures(d);
  const cf = Object.values(CUSTOMER_FACTS);
  const owedIn = cf.reduce((s, c) => s + c.balanceMinor, 0);
  const overdueIn = cf.reduce((s, c) => s + c.overdueMinor, 0);
  const lateN = cf.filter((c) => c.overdueMinor > 0).length;
  const owedOut = Object.values(SUPPLIER_FACTS).reduce((s, x) => s + x.owedMinor, 0);
  const dueWeek = BILLS_DUE.filter((b) => b.inDays <= 7).reduce((s, b) => s + b.amountMinor, 0);
  const last = d.months[d.months.length - 2];
  const marginLast = last?.sales ? Math.round(((last.sales - last.cogs) / last.sales) * 100) : null;
  return { cash: fig.cash, salesNow: fig.salesNow, salesChange: fig.salesChange, gp: fig.gp, margin: fig.margin, marginLast, owedIn, overdueIn, lateN, owedOut, dueWeek, afterAll: fig.cash + owedIn - owedOut };
}

/** Each figure with a verdict in words (Ben, 30 Nov: "so I can know if I'm doing good or not"; red only for bad). */
export function useFigures(d: Data): Figure[] {
  const { t } = useW(HW2);
  const h = homeFacts(d);
  const cashTone: Tone = h.cash >= h.owedOut ? 'good' : h.cash >= h.dueWeek ? 'watch' : 'bad';
  const sc = h.salesChange;
  const salesTone: Tone = sc === null || sc >= 0 ? 'good' : sc > -10 ? 'watch' : 'bad';
  const mTone: Tone = h.margin === null || h.marginLast === null || h.margin >= h.marginLast ? 'good' : h.margin >= h.marginLast - 3 ? 'watch' : 'bad';
  return [
    { k: 'cash', label: t('cashBank'), value: whole(h.cash), tone: cashTone, to: '/bx/money/bank', say: cashTone === 'good' ? t('cashCovers', { amount: whole(h.owedOut) }) : cashTone === 'watch' ? t('cashTight', { amount: whole(h.owedOut) }) : t('cashShort', { amount: whole(h.dueWeek - h.cash) }) },
    { k: 'sales', label: t('salesMonth'), value: whole(h.salesNow), tone: salesTone, to: '/bx/sales/orders', say: sc === null ? t('salesNoLast') : sc > 0 ? t('salesUp', { n: sc }) : sc < 0 ? t('salesDown', { n: -sc }) : t('salesSame') },
    { k: 'margin', label: t('grossMargin'), value: h.margin === null ? '—' : `${h.margin}%`, tone: mTone, to: '/bx/reports/income', say: h.margin === null ? t('marginNone') : h.marginLast === null ? whole(h.gp) : h.margin === h.marginLast ? t('marginSame', { n: h.marginLast }) : h.margin > h.marginLast ? t('marginUp', { n: h.marginLast }) : t('marginDown', { n: h.marginLast }) },
    { k: 'owedIn', label: t('owedToYou'), value: whole(h.owedIn), tone: h.overdueIn > 0 ? 'bad' : 'good', to: '/bx/sales/invoices', say: h.overdueIn === 0 ? t('noneLate') : h.lateN === 1 ? t('lateFrom1', { amount: whole(h.overdueIn) }) : t('lateFrom', { amount: whole(h.overdueIn), n: h.lateN }) },
    { k: 'owedOut', label: t('youOwe'), value: whole(h.owedOut), tone: h.dueWeek === 0 ? 'good' : h.cash >= h.dueWeek ? 'watch' : 'bad', to: '/bx/buy/bills', say: h.dueWeek === 0 ? t('nothingDue') : h.cash >= h.dueWeek ? t('dueCovered', { amount: whole(h.dueWeek) }) : t('dueShort', { amount: whole(h.dueWeek) }) },
  ];
}

/** The verdict mark: a sign and a word, so colour is never the only sign. */
export function Verdict({ tone, quiet }: { tone: Tone; quiet?: boolean }) {
  const { t } = useW(HW2);
  if (quiet && tone === 'good') return null;
  return <span className={`xh2-v xh2-v-${tone}`}><span aria-hidden="true">{tone === 'good' ? '✓' : tone === 'watch' ? '!' : '▼'}</span>{t(tone === 'good' ? 'vGood' : tone === 'watch' ? 'vWatch' : 'vBad')}</span>;
}

export type Group = 'decide' | 'late' | 'due' | 'stock';
export const GROUP_OF: Record<Need['kind'], Group> = { request: 'decide', late: 'late', bill: 'due', vat: 'due', low: 'stock' };
export const GROUP_NAME: Record<Group, keyof typeof HW2> = { decide: 'gDecide', late: 'gLate', due: 'gDue', stock: 'gStock' };
export const GROUP_ICON: Record<Group, IconName> = { decide: 'check', late: 'alert', due: 'file', stock: 'box' };
/** Most urgent first: decisions, then late money (oldest first), then what falls due (soonest first), then stock. */
export const GROUP_ORDER: Group[] = ['decide', 'late', 'due', 'stock'];
export const urgency = (n: Need) => GROUP_ORDER.indexOf(GROUP_OF[n.kind]) * 1000 + n.days;

/** When a need falls due, in words. */
export function useWhen() {
  const { t } = useW(HW2);
  return (n: Need) => (n.kind === 'low' ? '' : n.days < 0 ? t('whenLate', { n: -n.days }) : n.days === 0 ? t('whenToday') : t('whenIn', { n: n.days }));
}
/** A need's title without the days (the "when" column says them): the customer for late money, "Bill from" the supplier. */
export function useNeedTitle() {
  const { t } = useW(HW2);
  return (n: Need) => (n.kind === 'late' && n.who ? n.who : n.kind === 'bill' && n.who ? t('billFrom', { name: n.who }) : n.title);
}

/** The action for one need: approve and reject in place for a stock request (not your own), else open it. */
export function NeedAction({ n, go, decide }: { n: Need; go: Go; decide: (id: string, no: string, a: 'approve' | 'reject') => Promise<void> }) {
  const { t, ar } = useW(HW2);
  const tt = useT().t;
  if (n.kind === 'request') {
    if (n.mine) return <span className="bx-small bx-muted">{tt('ownRequest')}</span>;
    return (
      <span className="xh2-acts">
        <button type="button" className="bx-btn bx-btn-yes" onClick={() => void decide(n.reqId!, n.reqNo!, 'approve')}><Icon name="check" size={14} />{tt('approve')}</button>
        <button type="button" className="bx-btn bx-btn-no" onClick={() => void decide(n.reqId!, n.reqNo!, 'reject')}><Icon name="x" size={14} />{tt('reject')}</button>
      </span>
    );
  }
  return <button type="button" className="bx-btn" onClick={() => go(n.to)}>{t('open')}<Icon name={ar ? 'chevStart' : 'chevEnd'} size={14} /></button>;
}

/** One sentence that says what the chosen chart shows (Ben: charts explained in words). */
export function useChartSays(d: Data) {
  const { t, ar } = useW(HW2);
  const f = useFmt();
  return (which: ChartKey): string => {
    const ms = d.months;
    const now = ms[ms.length - 1];
    if (!now) return t('csEmpty');
    if (which === 'salesCost') return t('csSalesCost', { m: f.month(now.month), a: whole(now.sales), b: whole(now.cogs), p: now.sales ? Math.round(((now.sales - now.cogs) / now.sales) * 100) : 0 });
    if (which === 'profit') {
      const best = [...ms].sort((a, b) => b.sales - b.cogs - (a.sales - a.cogs))[0]!;
      return t('csProfit', { m: f.month(best.month), a: whole(best.sales - best.cogs), b: whole(now.sales - now.cogs) });
    }
    if (which === 'inOut') return t('csInOut', { m: f.month(now.month), a: whole(now.sales), b: whole(purchasesByMonth(d)[ms.length - 1] ?? 0) });
    const top = topOf(d);
    const rows = which === 'topCustomers' ? top.customers.slice(0, 6) : which === 'topItems' ? top.items.slice(0, 6) : stockValueOf(d).slice(0, 6);
    const first = rows[0];
    if (!first) return t('csEmpty');
    const sum = rows.reduce((s, [, v]) => s + v, 0) || 1;
    const name = which === 'topCustomers' ? customerOf(d, first[0])?.name ?? first[0] : (ar ? itemOf(d, first[0])?.nameAr : itemOf(d, first[0])?.name) ?? first[0];
    return t('csTop', { name, p: Math.round((first[1] / sum) * 100), a: whole(first[1]) });
  };
}

/** Half report tiles, half a chart the owner picks with its sentence (Ben, 1 Dec: "the report and insight should be half tiled and the
 *  other half should show a graph that I choose"). */
export function ReportsAndChart({ d, go, chart, onChart, tiles = 4, height = 150 }: { d: Data; go: Go; chart: ChartKey; onChart: (c: ChartKey) => void; tiles?: number; height?: number }) {
  const { t, ar } = useW(HW2);
  const tt = useT().t;
  const hw = useW(HW).t;
  const says = useChartSays(d);
  return (
    <div className="xh2-half">
      <div className="xh2-reports">
        <h3 className="bx-h3">{t('reports')}</h3>
        <div className="xh2-tiles">
          {REPORT_LINKS.slice(0, tiles).map((r) => (
            <a key={r.id} className="xh2-tile" href={`/bx/reports/${r.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/reports/${r.id}`); }}>
              <Icon name="chart" size={16} /><b>{tt(r.title)}</b><small className="bx-muted">{tt(r.about)}</small>
            </a>
          ))}
          <a className="xh2-tile xh2-tile-all" href="/bx/reports" onClick={(e) => { e.preventDefault(); go('/bx/reports'); }}>
            <Icon name="list" size={16} /><b>{t('allReports')}</b><Icon name={ar ? 'chevStart' : 'chevEnd'} size={14} />
          </a>
        </div>
      </div>
      <div className="xh2-chart">
        <div className="xh2-charthead">
          <label className="xh2-select">
            <span className="bx-small bx-muted">{t('chart')}</span>
            <select value={chart} onChange={(e) => onChart(e.target.value as ChartKey)}>{CHARTS.map((c) => <option key={c} value={c}>{hw(CHART_NAME[c])}</option>)}</select>
          </label>
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(CHART_REPORT[chart])}>{t('seeReport')}</button>
        </div>
        <p className="xh2-says"><b>{t('chartSays')}:</b> {says(chart)}</p>
        <HomeChart d={d} which={chart} go={go} height={height} />
      </div>
    </div>
  );
}

