import type { Data } from '../../data';
import { ageTotals, type LiveReports, useLiveReports } from '../../live/reports';
import { whole } from '../../Shell';
import type { Key } from '../../words';
import { share } from './calc';
import { type LK, LW } from './wordsLive';

// The report list on real data (bellvox-app): the reports the real books can answer. The sample build keeps its own list (calc.ts
// REPORTS and areas/reports.tsx). Sales by customer and by item come from the real gross margin (or product sales), stock value from
// the real stock value check (live/reports.ts).

export type LiveId = 'income' | 'balance' | 'cashflow' | 'equity' | 'tb' | 'aged' | 'agedout' | 'margin' | 'vat' | 'bycustomer' | 'byitem' | 'stockvalue';
export type LiveRep = { id: LiveId; title: Key | LK; about: Key | LK; group: 'money' | 'sales' | 'stock' };
export const LIVE_REPORTS: LiveRep[] = [
  { id: 'income', title: 'rIncome', about: 'rIncomeAbout', group: 'money' },
  { id: 'balance', title: 'rBalance', about: 'rBalanceAbout', group: 'money' },
  { id: 'cashflow', title: 'lvCashFlow', about: 'lvCashFlowAbout', group: 'money' },
  { id: 'equity', title: 'lvEquity', about: 'lvEquityAbout', group: 'money' },
  { id: 'tb', title: 'lvTb', about: 'lvTbAbout', group: 'money' },
  { id: 'aged', title: 'rAged', about: 'rAgedAbout', group: 'money' },
  { id: 'agedout', title: 'lvAgedOut', about: 'lvAgedOutAbout', group: 'money' },
  { id: 'margin', title: 'lvMargin', about: 'lvMarginAbout', group: 'sales' },
  { id: 'vat', title: 'rVat', about: 'rVatAbout', group: 'money' },
  { id: 'bycustomer', title: 'rByCustomer', about: 'lvByCustomerAbout', group: 'sales' },
  { id: 'byitem', title: 'rByItem', about: 'lvByItemAbout', group: 'sales' },
  { id: 'stockvalue', title: 'rStockValue', about: 'lvStockValueAbout', group: 'stock' },
];
export const liveRepOf = (id?: string) => LIVE_REPORTS.find((r) => r.id === id);

/** A word from the shared words (Key) or from the live words (LK). */
export const say = (k: Key | LK, ar: boolean, t: (k: Key) => string): string => (k in LW ? LW[k as LK][ar ? 1 : 0] : t(k as Key));

type Tt = (k: Key) => string;
export type LiveHead = { value: string; sub: string; trend?: number[] };

/** One report's headline figure on real data: '…' while loading, '—' when its call failed. */
export function liveHead(id: LiveId, r: LiveReports | null, failed: boolean, d: Data, t: Tt, ar: boolean): LiveHead {
  const w = (k: Key | LK) => say(k, ar, t);
  const none = (sub: string): LiveHead => ({ value: r || failed ? '—' : LW.lvLoading[ar ? 1 : 0], sub });
  switch (id) {
    case 'income': return r?.income ? { value: whole(r.income.now.netProfitMinor), sub: w('profitYear'), trend: r.months?.map((m) => m.net) } : none(w('profitYear'));
    case 'balance': return r?.balance ? { value: whole(r.balance.totalAssetsMinor), sub: w('totalAssets') } : none(w('totalAssets'));
    case 'cashflow': return r?.cashFlow ? { value: whole(r.cashFlow.closingCashMinor), sub: w('lvCashNow') } : none(w('lvCashNow'));
    case 'equity': return r?.equity ? { value: whole(r.equity.total.closingMinor), sub: w('totalEquity') } : none(w('totalEquity'));
    case 'tb': return { value: String(d.tbAll.filter((x) => x.isLeaf && x.closingMinor).length), sub: w('lvTbSub') };
    case 'aged': return r?.ageIn ? { value: whole(ageTotals(r.ageIn).late), sub: w('stOverdue') } : none(w('stOverdue'));
    case 'agedout': return r?.ageOut ? { value: whole(ageTotals(r.ageOut).total), sub: w('youOwe') } : none(w('youOwe'));
    case 'margin': {
      const g = r?.margin;
      if (g?.items.length) {
        const rev = g.items.reduce((s, x) => s + x.revenueMinor, 0), gp = g.items.reduce((s, x) => s + x.marginMinor, 0);
        return { value: rev ? `${share(gp, rev)}%` : '—', sub: w('grossMargin'), trend: r?.months?.map((m) => m.sales - m.cogs) };
      }
      if (!r?.months) return none(w('grossMargin'));
      const sales = r.months.reduce((s, m) => s + m.sales, 0), cogs = r.months.reduce((s, m) => s + m.cogs, 0);
      return { value: sales ? `${share(sales - cogs, sales)}%` : '—', sub: w('grossMargin'), trend: r.months.map((m) => m.sales - m.cogs) };
    }
    case 'bycustomer': return r?.sales?.customers ? { value: whole(r.sales.customers.reduce((s, x) => s + x.revenueMinor, 0)), sub: w('lvSalesYear') } : none(w('lvSalesYear'));
    case 'byitem': return r?.sales ? { value: whole(r.sales.items.reduce((s, x) => s + x.revenueMinor, 0)), sub: w('lvSalesYear') } : none(w('lvSalesYear'));
    case 'stockvalue': return r?.stock ? { value: whole(r.stock.reduce((s, x) => s + x.bookMinor, 0)), sub: w('lvInBooks') } : none(w('lvInBooks'));
    default: return { value: whole(d.vatMonths.reduce((s, v) => s + v.ledgerDueMinor, 0)), sub: w('vatDueCol'), trend: [...d.vatMonths].reverse().map((v) => v.ledgerDueMinor) };
  }
}

/** The headline of one report, for a cell or a card of the list. */
export function useLiveHead(id: LiveId, d: Data, t: Tt, ar: boolean): LiveHead {
  const { r, err } = useLiveReports();
  return liveHead(id, r, !!err, d, t, ar);
}
