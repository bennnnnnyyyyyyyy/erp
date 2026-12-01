import type { TrialBalanceRow } from '@erp/shared';
import type { ReactNode } from 'react';
import { COST, CUSTOMER_FACTS, type Data, itemOf, onHand } from '../data';
import type { H, ListCfg, Tone } from '../kit/BxList';
import { Facts, type RecCfg } from '../kit/BxRecord';
import { whole } from '../Shell';
import { withVat } from '../ui';
import type { Key } from '../words';

// Reports area of the new ERP screens (bx): a list of the reports, each opening as a record page (key figures, then the report in
// folding sections). Every figure comes from the sample data already loaded (ledger, orders, stock); nothing is typed in.

type Report = { id: string; title: Key; group: 'money' | 'sales' | 'stock'; about: Key };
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

export const reportsList: ListCfg<Report> = {
  key: 'bxreports', title: 'reports', area: 'reports', areaTo: '/bx/reports',
  rows: () => REPORTS, id: (r) => r.id, search: (r, h) => `${h.t(r.title)} ${h.t(r.about)}`,
  cols: [
    { k: 'title', label: 'report', get: (r, h) => h.t(r.title), sort: (r, h) => h.t(r.title) },
    { k: 'about', label: 'whatItShows', get: (r, h) => h.t(r.about), muted: true },
  ],
  status: { get: (r) => r.group, label: (s, h) => h.t(GROUP[s]![0]), tone: (s) => GROUP[s]![1], order: ['money', 'sales', 'stock'] },
  facts: (r, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{h.t(GROUP[r.group]![0])}</p><h2 className="bx-h2">{h.t(r.title)}</h2></div></header>
      <p className="bx-small">{h.t(r.about)}</p>
    </>
  ),
  open: (r) => `/bx/reports/${r.id}`,
  actions: [{ label: 'buildReport', icon: 'plus', primary: true, to: '/bx/soon/buildReport' }],
};

export const reportRecord: RecCfg<Report> = {
  key: 'bxreport', area: 'reports', areaTo: '/bx/reports', list: 'reports', listTo: '/bx/reports',
  find: (_d, id) => REPORTS.find((r) => r.id === id), all: () => REPORTS, id: (r) => r.id,
  kicker: 'report', title: (r, h) => h.t(r.title),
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
  side: (r, h) => [{ title: 'aboutFigures', body: <p className="bx-small">{h.t(r.about)} {h.t('aboutFiguresBody')}</p> }],
};
