import type { TrialBalanceRow } from '@erp/shared';
import { api } from '../../lib/api';
import { currentLanguage, tr } from '../../lib/i18n';
import { T } from './ListKit';
import { type ReportRow, reportScreen } from './ReportKit';

// Report pages in the report kit (new UI, Design Lab 2). The income statement and balance sheet come from the trial balance, profit and
// loss from the finance figures. Pages marked `labOnly` are not wired to their real data yet: in the sample build they show sample
// rows; in the real app they say so (their old page still works in the old UI).

const labOnly = () => Promise.reject(new Error('This new version is in the Design Lab only for now; the old page has the real figures.'));
const nm = (r: { name: string; nameAr?: string | null }) => (currentLanguage() === 'ar' && r.nameAr ? r.nameAr : r.name);
const tb = (p: { from: string; to: string }) => api<TrialBalanceRow[]>(`/v1/accounting/trial-balance?from=${p.from}&to=${p.to}`);
const sum = (rows: ReportRow[], g?: string) => rows.filter((x) => !g || x.group === g).reduce((s, x) => s + x.value, 0);

// ---------------------------------------------------------------- income statement and profit and loss
const sampleIncome: ReportRow[] = [
  { id: '4101', label: 'Sales', group: 'Revenue', value: 24150000 },
  { id: '5101', label: 'Cost of goods sold', group: 'Expenses', value: -14973000 },
  { id: '5201', label: 'Salaries', group: 'Expenses', value: -4950000 },
  { id: '5202', label: 'Rent', group: 'Expenses', value: -1650000 },
  { id: '5203', label: 'Bank charges', group: 'Expenses', value: -38500 },
];
const incomeFigures = (rows: ReportRow[]) => {
  const rev = sum(rows, 'Revenue'); const exp = sum(rows, 'Expenses'); const net = rev + exp;
  return [{ label: T('Revenue'), value: rev }, { label: T('Expenses'), value: -exp }, { label: net >= 0 ? T('Profit') : T('Loss'), value: Math.abs(net), tone: net >= 0 ? 'good' as const : 'bad' as const }];
};
const incomeSentences = (rows: ReportRow[], f: (v: number) => string) => {
  const rev = sum(rows, 'Revenue'); const exp = -sum(rows, 'Expenses'); const net = rev - exp;
  const big = [...rows].filter((x) => x.group === 'Expenses').sort((a, b) => a.value - b.value)[0];
  return [
    `${tr('Revenue')}: ${f(rev)}. ${tr('Expenses')}: ${f(exp)}.`,
    net >= 0 ? `${tr('Profit')}: ${f(net)}.` : `${tr('Loss')}: ${f(-net)}.`,
    ...(big ? [`${tr('Biggest cost')}: ${big.label} (${f(-big.value)}).`] : []),
  ];
};
export const IncomeStatementNew = reportScreen({
  key: 'incomestatement', section: T('Accounting'), title: T('Income statement'), valueLabel: T('Amount'), money: true,
  load: async (p) => (await tb(p)).filter((r) => r.isLeaf && (r.kind === 'revenue' || r.kind === 'expense') && (r.debitMinor || r.creditMinor))
    .map((r) => ({ id: r.accountId, label: `${r.code} ${nm(r)}`, group: r.kind === 'revenue' ? 'Revenue' : 'Expenses', value: r.creditMinor - r.debitMinor })),
  sample: sampleIncome, figures: incomeFigures, sentences: incomeSentences,
});
type Month = { month: string; revenue: number; cogs: number; expenses: number; net: number };
export const ProfitLossNew = reportScreen({
  key: 'profitloss', section: T('Money'), title: T('Profit and loss'), valueLabel: T('Amount'), money: true,
  load: async () => {
    const s = await api<{ months: Month[] }>('/v1/finance/insights');
    const m = s.months[s.months.length - 1];
    return m ? [
      { id: 'rev', label: T('Sales'), group: 'Revenue', value: m.revenue },
      { id: 'cogs', label: T('Cost of goods sold'), group: 'Expenses', value: -m.cogs },
      { id: 'exp', label: T('Other expenses'), group: 'Expenses', value: -m.expenses },
    ] : [];
  },
  sample: [
    { id: 'rev', label: 'Sales', group: 'Revenue', value: 41250000 },
    { id: 'cogs', label: 'Cost of goods sold', group: 'Expenses', value: -26800000 },
    { id: 'exp', label: 'Other expenses', group: 'Expenses', value: -8330000 },
  ],
  figures: incomeFigures, sentences: incomeSentences,
});

// ---------------------------------------------------------------- balance sheet
const KIND: Record<string, string> = { asset: 'Assets', liability: 'Liabilities', equity: 'Equity' };
export const BalanceSheetNew = reportScreen({
  key: 'balancesheet', section: T('Accounting'), title: T('Balance sheet'), valueLabel: T('Balance'), money: true, asAtToday: true,
  load: async (p) => {
    const rows = await tb({ from: '2000-01-01', to: p.to });
    const profit = -rows.filter((r) => r.isLeaf && (r.kind === 'revenue' || r.kind === 'expense')).reduce((s, r) => s + r.closingMinor, 0);
    return [
      ...rows.filter((r) => r.isLeaf && KIND[r.kind] && r.closingMinor).map((r) => ({ id: r.accountId, label: `${r.code} ${nm(r)}`, group: KIND[r.kind] as string, value: r.kind === 'asset' ? r.closingMinor : -r.closingMinor })),
      ...(profit ? [{ id: 'profit', label: T('Profit so far'), group: 'Equity', value: profit }] : []),
    ];
  },
  sample: [
    { id: '1101', label: '1101 Cash on hand', group: 'Assets', value: 5000000 }, { id: '1102', label: '1102 Bank, CIB current account', group: 'Assets', value: 40940000 },
    { id: '1201', label: '1201 Trade receivables', group: 'Assets', value: 21735000 }, { id: '1301', label: '1301 Goods for sale', group: 'Assets', value: 42270000 },
    { id: '2101', label: '2101 Trade payables', group: 'Liabilities', value: 6480000 }, { id: '2201', label: '2201 Output VAT', group: 'Liabilities', value: 3780000 },
    { id: '3101', label: '3101 Capital', group: 'Equity', value: 75000000 }, { id: 'profit', label: 'Profit so far', group: 'Equity', value: 24685000 },
  ],
  figures: (rows) => [{ label: T('Assets'), value: sum(rows, 'Assets') }, { label: T('Liabilities'), value: sum(rows, 'Liabilities') }, { label: T('Equity'), value: sum(rows, 'Equity') }],
  sentences: (rows, f) => [`${tr('Assets')} ${f(sum(rows, 'Assets'))} = ${tr('Liabilities')} ${f(sum(rows, 'Liabilities'))} + ${tr('Equity')} ${f(sum(rows, 'Equity'))}.`],
});

// ---------------------------------------------------------------- money owed, statement of account, sales by product
export const MoneyOwedNew = reportScreen({
  key: 'moneyowed', section: T('Money'), title: T('Money owed'), valueLabel: T('Amount'), money: true, asAtToday: true, load: labOnly,
  cols: [{ key: 'late', label: T('Late'), get: (r) => (r.late as number) ?? null, kind: 'money' }],
  sample: [
    { id: 'c1', label: 'Al-Ahram Distribution', group: 'Customers owe you', value: 8200000, late: 0 },
    { id: 'c2', label: 'Sphinx Retail Group', group: 'Customers owe you', value: 6400000, late: 2100000 },
    { id: 'c3', label: 'Delta Pharmacies', group: 'Customers owe you', value: 4040000, late: 3220000 },
    { id: 's1', label: 'Nile Packaging Co.', group: 'You owe suppliers', value: 2850000, late: 0 },
    { id: 's2', label: 'Delta Plastics', group: 'You owe suppliers', value: 6860000, late: 0 },
  ],
  figures: (rows) => [{ label: T('Customers owe you'), value: sum(rows, 'Customers owe you') }, { label: T('You owe suppliers'), value: sum(rows, 'You owe suppliers') }, { label: T('Late'), value: rows.reduce((s, x) => s + ((x.late as number) ?? 0), 0), tone: 'bad' }],
  sentences: (rows, f) => {
    const late = [...rows].filter((x) => ((x.late as number) ?? 0) > 0).sort((a, b) => (b.late as number) - (a.late as number));
    return [`${tr('Customers owe you')}: ${f(sum(rows, 'Customers owe you'))}. ${tr('You owe suppliers')}: ${f(sum(rows, 'You owe suppliers'))}.`, ...(late[0] ? [`${tr('Most late')}: ${late[0].label} (${f(late[0].late as number)}).`] : [])];
  },
});
export const StatementOfAccountNew = reportScreen({
  key: 'statementofaccount', section: T('Money'), title: T('Statement of account'), valueLabel: T('Amount'), money: true, load: labOnly,
  cols: [{ key: 'date', label: T('Date'), get: (r) => (r.date as string) ?? '', kind: 'date' }],
  sample: [
    { id: 'x1', label: 'INV-1109', group: 'Al-Ahram Distribution', value: 22110000, date: '2026-10-20' },
    { id: 'x2', label: 'PAY-0047 (payment)', group: 'Al-Ahram Distribution', value: -14000000, date: '2026-11-05' },
    { id: 'x3', label: 'INV-1112', group: 'Al-Ahram Distribution', value: 30780000, date: '2026-11-12' },
  ],
  figures: (rows) => [{ label: T('Invoiced'), value: rows.filter((x) => x.value > 0).reduce((s, x) => s + x.value, 0) }, { label: T('Paid'), value: -rows.filter((x) => x.value < 0).reduce((s, x) => s + x.value, 0) }, { label: T('Balance'), value: sum(rows) }],
  sentences: (rows, f) => [`${tr('Balance')}: ${f(sum(rows))}.`],
});
export const ProductSalesNew = reportScreen({
  key: 'productsales', section: T('Money'), title: T('Sales by product'), valueLabel: T('Sales'), money: true, load: labOnly,
  cols: [{ key: 'qty', label: T('Quantity'), get: (r) => (r.qty as number) ?? null, kind: 'num' }],
  sample: [
    { id: 'i1', label: 'Pallet wrap 23 micron', value: 18450000, qty: 410 }, { id: 'i2', label: 'Stretch film hand roll', value: 12600000, qty: 420 },
    { id: 'i3', label: 'Carton 40x30', value: 6300000, qty: 2100 }, { id: 'i4', label: 'Safety gloves', value: 2900000, qty: 580 },
  ],
  figures: (rows) => [{ label: T('Sales'), value: sum(rows) }, { label: T('Products'), value: rows.length, money: false }],
  sentences: (rows, f) => { const top = [...rows].sort((a, b) => b.value - a.value)[0]; return top ? [`${tr('Best seller')}: ${top.label} (${f(top.value)}).`, `${tr('Sales')}: ${f(sum(rows))}.`] : []; },
});

// ---------------------------------------------------------------- stock value, stock forecast, inventory overview
export const StockValueNew = reportScreen({
  key: 'stockvalue', section: T('Accounting'), title: T('Stock value'), valueLabel: T('Value'), money: true, asAtToday: true, load: labOnly,
  cols: [{ key: 'qty', label: T('On hand'), get: (r) => (r.qty as number) ?? null, kind: 'num' }],
  sample: [
    { id: 'i1', label: 'Safety gloves', group: 'Main warehouse, Cairo', value: 2100000, qty: 420 }, { id: 'i2', label: 'Packing tape', group: 'Main warehouse, Cairo', value: 270000, qty: 18 },
    { id: 'i3', label: 'Carton 40x30', group: 'Alexandria store', value: 1900000, qty: 950 },
  ],
  figures: (rows) => [{ label: T('Stock value'), value: sum(rows) }, { label: T('Items'), value: rows.length, money: false }],
  sentences: (rows, f) => [`${tr('Stock value')}: ${f(sum(rows))}.`],
});
export const StockForecastNew = reportScreen({
  key: 'stockforecast', section: T('Stock'), title: T('Stock forecast'), valueLabel: T('Days of stock left'), load: labOnly, asAtToday: true,
  cols: [{ key: 'use', label: T('Used per day'), get: (r) => (r.perDay as number) ?? null, kind: 'num' }],
  sample: [
    { id: 'i2', label: 'Packing tape', value: 4, perDay: 4 }, { id: 'i1', label: 'Safety gloves', value: 21, perDay: 17 },
    { id: 'i3', label: 'Carton 40x30', value: 95, perDay: 10 },
  ],
  figures: (rows) => [{ label: T('Run out within a week'), value: rows.filter((x) => x.value <= 7).length, tone: 'bad' }, { label: T('Items'), value: rows.length }],
  sentences: (rows) => { const soon = rows.filter((x) => x.value <= 7); return soon.length ? [`${tr('Run out within a week')}: ${soon.map((x) => x.label).join(', ')}.`] : [tr('Nothing runs out within a week.')]; },
});
export const InventoryOverviewNew = reportScreen({
  key: 'invoverview', section: T('Stock'), title: T('Overview'), valueLabel: T('Count'), asAtToday: true,
  load: async () => {
    const [stock, items] = await Promise.all([api<{ itemId: string; available: number }[]>('/v1/inventory/stock'), api<{ id: string; reorderLevel: number | null }[]>('/v1/inventory/items')]);
    const low = items.filter((i) => i.reorderLevel !== null && stock.filter((s) => s.itemId === i.id).reduce((n, s) => n + s.available, 0) <= (i.reorderLevel ?? 0)).length;
    const reqs = await api<{ status: string }[]>('/v1/inventory/requests').catch(() => [] as { status: string }[]);
    return [
      { id: 'items', label: T('Items'), group: 'Stock', value: items.length },
      { id: 'low', label: T('Items low'), group: 'Stock', value: low },
      { id: 'wait', label: T('Requests to approve'), group: 'Requests', value: reqs.filter((r) => r.status === 'submitted').length },
      { id: 'out', label: T('Approved, not sent out'), group: 'Requests', value: reqs.filter((r) => r.status === 'approved').length },
    ];
  },
  sample: [
    { id: 'items', label: 'Items', group: 'Stock', value: 12 }, { id: 'low', label: 'Items low', group: 'Stock', value: 3 },
    { id: 'wait', label: 'Requests to approve', group: 'Requests', value: 2 }, { id: 'out', label: 'Approved, not sent out', group: 'Requests', value: 1 },
  ],
  figures: (rows) => rows.slice(0, 4).map((x) => ({ label: x.label, value: x.value, tone: x.id === 'low' && x.value ? 'bad' as const : undefined })),
  sentences: (rows) => rows.filter((x) => x.value > 0).map((x) => `${x.label}: ${x.value}.`),
});
