import type { TreasuryAccount, TreasuryTransfer } from '@erp/shared';
import { api } from '../../lib/api';
import { currentLanguage } from '../../lib/i18n';
import { docScreen } from './DocKit';
import { T, listScreen } from './ListKit';

// Money pages (finance and treasury) in the page kits (new UI, Design Lab 2). The sample build has no money data: these pages show
// their own sample rows there, marked "Sample rows".

type Named = { id: string; name: string; nameAr?: string | null };
const nm = (x?: Named) => (x ? (currentLanguage() === 'ar' && x.nameAr ? x.nameAr : x.name) : '');

// ---------------------------------------------------------------- expenses
type Expense = { id: string; number: string; date: string; categoryId: string; category?: string; supplierId: string | null; supplier?: string; amountMinor: number; currency: string; note: string | null; status: 'recorded' | 'void'; netMinor?: number; taxMinor?: number; createdAt?: string };
const sampleExpenses: Expense[] = [
  { id: 'e1', number: 'EXP-0031', date: '2026-11-29', categoryId: 'c1', category: 'Rent', supplierId: null, amountMinor: 16500000, currency: 'EGP', note: 'Warehouse rent, December', status: 'recorded', createdAt: '2026-11-29T10:00:00Z' },
  { id: 'e2', number: 'EXP-0030', date: '2026-11-27', categoryId: 'c2', category: 'Electricity', supplierId: null, amountMinor: 1840000, currency: 'EGP', note: 'November bill', status: 'recorded', netMinor: 1614000, taxMinor: 226000, createdAt: '2026-11-27T10:00:00Z' },
  { id: 'e3', number: 'EXP-0029', date: '2026-11-20', categoryId: 'c3', category: 'Transport', supplierId: 's3', supplier: 'Suez Logistics', amountMinor: 420000, currency: 'EGP', note: null, status: 'void', createdAt: '2026-11-20T10:00:00Z' },
];
const withCats = async (rows: Expense[]) => {
  const cats = await api<Named[]>('/v1/finance/categories').catch(() => [] as Named[]);
  return rows.map((e) => ({ ...e, category: nm(cats.find((c) => c.id === e.categoryId)) }));
};
const EXP = { recorded: T('Recorded'), void: T('Void') };
export const ExpensesNew = listScreen<Expense>({
  key: 'expenses', section: T('Money'), title: T('Expenses'),
  load: async () => withCats(await api<Expense[]>('/v1/finance/expenses')), sample: sampleExpenses,
  id: (r) => r.id, open: (r) => `/finance/expenses/${r.id}`, name: (r) => r.number, nameLabel: T('Expense'), sub: (r) => r.note ?? '',
  cols: [
    { key: 'cat', label: T('Category'), get: (r) => r.category ?? '' },
    { key: 'date', label: T('Date'), get: (r) => r.date, kind: 'date' },
    { key: 'amount', label: T('Amount'), get: (r) => r.amountMinor, kind: 'money', currency: (r) => r.currency },
  ],
  state: { get: (r) => r.status, label: EXP, tone: { recorded: 'good', void: 'bad' } },
});
export const ExpenseDocNew = docScreen<Expense>({
  key: 'expense', section: T('Money'), kind: T('Expense'),
  load: async (id) => (await withCats([await api<Expense>(`/v1/finance/expenses/${id}`)]))[0] as Expense, sample: sampleExpenses[1] as Expense,
  title: (d) => d.number, sub: (d) => d.note ?? '', back: { to: '/finance', label: T('Expenses') },
  fields: [
    { key: 'cat', label: T('Category'), get: (d) => d.category ?? '' },
    { key: 'date', label: T('Date'), get: (d) => d.date, kind: 'date' },
    { key: 'net', label: T('Before VAT'), get: (d) => d.netMinor ?? null, kind: 'money', currency: (d) => d.currency },
    { key: 'tax', label: T('VAT'), get: (d) => d.taxMinor ?? null, kind: 'money', currency: (d) => d.currency },
    { key: 'note', label: T('Note'), get: (d) => d.note ?? '' },
  ],
  key3: [{ key: 'amount', label: T('Amount'), get: (d) => d.amountMinor, kind: 'money', currency: (d) => d.currency }, { key: 'date', label: T('Date'), get: (d) => d.date, kind: 'date' }],
  state: { get: (d) => d.status, label: EXP, tone: { recorded: 'good', void: 'bad' }, path: ['recorded'] },
  history: (d) => [{ at: d.createdAt ?? d.date, text: T('Expense recorded') }],
  next: (d) => (d.status === 'recorded' ? { label: T('Record a payment'), to: '/finance/payments' } : null),
});

// ---------------------------------------------------------------- payments
type Payment = { id: string; number: string; direction: 'in' | 'out'; amountMinor: number; currency: string; paidOn: string; method: string; targetNumber?: string | null; note: string | null; status: 'recorded' | 'void'; createdAt?: string };
const samplePayments: Payment[] = [
  { id: 'p1', number: 'PAY-0052', direction: 'in', amountMinor: 18240000, currency: 'EGP', paidOn: '2026-11-30', method: 'bank', targetNumber: 'INV-1111', note: null, status: 'recorded', createdAt: '2026-11-30T09:00:00Z' },
  { id: 'p2', number: 'PAY-0051', direction: 'out', amountMinor: 1413600, currency: 'EGP', paidOn: '2026-11-28', method: 'bank', targetNumber: 'NP-55120', note: 'Delta Plastics', status: 'recorded', createdAt: '2026-11-28T09:00:00Z' },
  { id: 'p3', number: 'PAY-0050', direction: 'out', amountMinor: 16500000, currency: 'EGP', paidOn: '2026-11-29', method: 'cash', targetNumber: 'EXP-0031', note: 'Rent', status: 'recorded', createdAt: '2026-11-29T11:00:00Z' },
];
const METHOD: Record<string, string> = { bank: T('Bank'), cash: T('Cash'), cheque: T('Cheque'), card: T('Card') };
export const PaymentsNew = listScreen<Payment>({
  key: 'payments', section: T('Money'), title: T('Payments'), load: () => api<Payment[]>('/v1/finance/payments'), sample: samplePayments,
  id: (r) => r.id, open: (r) => `/finance/payments/${r.id}`, name: (r) => r.number, nameLabel: T('Payment'), sub: (r) => r.targetNumber ?? r.note ?? '',
  cols: [
    { key: 'date', label: T('Paid on'), get: (r) => r.paidOn, kind: 'date' },
    { key: 'method', label: T('Method'), get: (r) => METHOD[r.method] ?? r.method },
    { key: 'amount', label: T('Amount'), get: (r) => r.amountMinor, kind: 'money', currency: (r) => r.currency },
  ],
  state: { get: (r) => r.direction, label: { in: T('Money in'), out: T('Money out') }, tone: { in: 'good', out: 'plain' } },
});
export const PaymentDocNew = docScreen<Payment>({
  key: 'payment', section: T('Money'), kind: T('Payment'), load: (id) => api<Payment>(`/v1/finance/payments/${id}`), sample: samplePayments[0] as Payment,
  title: (d) => d.number, sub: (d) => d.targetNumber ?? '', back: { to: '/finance/payments', label: T('Payments') },
  fields: [
    { key: 'dir', label: T('Direction'), get: (d) => (d.direction === 'in' ? T('Money in') : T('Money out')) },
    { key: 'date', label: T('Paid on'), get: (d) => d.paidOn, kind: 'date' },
    { key: 'method', label: T('Method'), get: (d) => METHOD[d.method] ?? d.method },
    { key: 'for', label: T('For'), get: (d) => d.targetNumber ?? '' },
    { key: 'note', label: T('Note'), get: (d) => d.note ?? '' },
  ],
  key3: [{ key: 'amount', label: T('Amount'), get: (d) => d.amountMinor, kind: 'money', currency: (d) => d.currency }],
  state: { get: (d) => d.status, label: EXP, tone: { recorded: 'good', void: 'bad' }, path: ['recorded'] },
  history: (d) => [{ at: d.createdAt ?? d.paidOn, text: T('Payment recorded') }],
});

// ---------------------------------------------------------------- cash and banks
const KIND = { cash: T('Cash'), bank: T('Bank'), clearing: T('Clearing') };
const sampleAccounts: TreasuryAccount[] = [
  { id: 'ta1', code: '1102', name: 'CIB current account', nameAr: null, kind: 'bank', currency: 'EGP', branchId: null, ledgerAccountId: 'a1102', bankName: 'CIB', bankAccountNo: '100012345678', active: true, balanceMinor: 40940000 },
  { id: 'ta2', code: '1101', name: 'Cash on hand', nameAr: null, kind: 'cash', currency: 'EGP', branchId: null, ledgerAccountId: 'a1101', bankName: null, bankAccountNo: null, active: true, balanceMinor: 5000000 },
  { id: 'ta3', code: '1103', name: 'NBE USD account', nameAr: null, kind: 'bank', currency: 'USD', branchId: null, ledgerAccountId: 'a1103', bankName: 'National Bank of Egypt', bankAccountNo: '200098765432', active: true, balanceMinor: 1250000 },
];
export const TreasuryNew = listScreen<TreasuryAccount>({
  key: 'treasury', section: T('Money'), title: T('Cash and banks'), load: () => api<TreasuryAccount[]>('/v1/treasury/accounts'), sample: sampleAccounts,
  id: (r) => r.id, open: (r) => `/treasury/accounts/${r.id}`, name: (r) => nm(r), nameLabel: T('Account'), sub: (r) => r.bankName ?? '',
  cols: [
    { key: 'code', label: T('Code'), get: (r) => r.code, kind: 'code' },
    { key: 'no', label: T('Account number'), get: (r) => r.bankAccountNo ?? '', kind: 'code' },
    { key: 'cur', label: T('Currency'), get: (r) => r.currency, kind: 'code' },
    { key: 'bal', label: T('Balance'), get: (r) => r.balanceMinor, kind: 'money', currency: (r) => r.currency },
  ],
  state: { get: (r) => r.kind, label: KIND, tone: { cash: 'plain', bank: 'plain', clearing: 'watch' } },
});
export const TreasuryAccountDocNew = docScreen<TreasuryAccount>({
  key: 'treasuryaccount', section: T('Money'), kind: T('Treasury account'),
  load: async (id) => { const a = (await api<TreasuryAccount[]>('/v1/treasury/accounts')).find((x) => x.id === id); if (!a) throw new Error('not_found'); return a; },
  sample: sampleAccounts[0] as TreasuryAccount,
  title: (d) => nm(d), sub: (d) => d.bankName ?? '', back: { to: '/treasury', label: T('Cash and banks') },
  fields: [
    { key: 'kind', label: T('Kind'), get: (d) => KIND[d.kind] },
    { key: 'code', label: T('Code'), get: (d) => d.code, kind: 'code' },
    { key: 'bank', label: T('Bank'), get: (d) => d.bankName ?? '' },
    { key: 'no', label: T('Account number'), get: (d) => d.bankAccountNo ?? '', kind: 'code' },
    { key: 'cur', label: T('Currency'), get: (d) => d.currency, kind: 'code' },
  ],
  key3: [{ key: 'bal', label: T('Balance'), get: (d) => d.balanceMinor, kind: 'money', currency: (d) => d.currency }],
  next: () => ({ label: T('Import a bank statement'), to: '/treasury/statements' }),
});
type Tf = TreasuryTransfer & { from?: string; to?: string };
const sampleTf: Tf[] = [
  { id: 'tf1', number: 'TRS-0009', fromAccountId: 'ta1', toAccountId: 'ta2', from: 'CIB current account', to: 'Cash on hand', amountMinor: 2000000, currency: 'EGP', transferDate: '2026-11-28', note: 'Petty cash', status: 'recorded', entryId: null, createdBy: 'u1', createdAt: '2026-11-28T09:00:00Z' },
  { id: 'tf2', number: 'TRS-0008', fromAccountId: 'ta2', toAccountId: 'ta1', from: 'Cash on hand', to: 'CIB current account', amountMinor: 5500000, currency: 'EGP', transferDate: '2026-11-22', note: 'Deposit sales cash', status: 'recorded', entryId: null, createdBy: 'u1', createdAt: '2026-11-22T09:00:00Z' },
];
export const TreasuryTransfersNew = listScreen<Tf>({
  key: 'treasurytransfers', section: T('Money'), title: T('Transfers between accounts'),
  load: async () => {
    const [rows, accts] = await Promise.all([api<Tf[]>('/v1/treasury/transfers'), api<TreasuryAccount[]>('/v1/treasury/accounts').catch(() => [] as TreasuryAccount[])]);
    return rows.map((t) => ({ ...t, from: nm(accts.find((a) => a.id === t.fromAccountId)), to: nm(accts.find((a) => a.id === t.toAccountId)) }));
  },
  sample: sampleTf,
  id: (r) => r.id, name: (r) => r.number, nameLabel: T('Transfer'), sub: (r) => r.note ?? '',
  cols: [
    { key: 'from', label: T('From'), get: (r) => r.from ?? '' },
    { key: 'to', label: T('To'), get: (r) => r.to ?? '' },
    { key: 'date', label: T('Date'), get: (r) => r.transferDate, kind: 'date' },
    { key: 'amount', label: T('Amount'), get: (r) => r.amountMinor, kind: 'money', currency: (r) => r.currency },
  ],
  state: { get: (r) => r.status, label: EXP, tone: { recorded: 'good', void: 'bad' } },
});

// ---------------------------------------------------------------- bank statements
type Stmt = { id: string; account: string; period: string; fileName: string; lines: number; matched: number; createdAt: string; rows?: { id: string; date: string; text: string; amountMinor: number; matched: boolean }[] };
const sampleStmts: Stmt[] = [
  { id: 'bs1', account: 'CIB current account', period: 'November 2026', fileName: 'cib-nov-2026.xlsx', lines: 42, matched: 39, createdAt: '2026-11-30T08:00:00Z',
    rows: [{ id: 'x1', date: '2026-11-30', text: 'Transfer from Sphinx Retail', amountMinor: 18240000, matched: true }, { id: 'x2', date: '2026-11-29', text: 'Bank charges', amountMinor: -3500, matched: false }, { id: 'x3', date: '2026-11-28', text: 'Delta Plastics', amountMinor: -1413600, matched: true }] },
  { id: 'bs2', account: 'CIB current account', period: 'October 2026', fileName: 'cib-oct-2026.xlsx', lines: 51, matched: 51, createdAt: '2026-11-02T08:00:00Z', rows: [] },
];
export const StatementsNew = listScreen<Stmt>({
  key: 'statements', section: T('Money'), title: T('Bank statements'), load: () => api<Stmt[]>('/v1/treasury/statements/imports'), sample: sampleStmts,
  id: (r) => r.id, open: (r) => `/treasury/statements/${r.id}`, name: (r) => r.period, nameLabel: T('Period'), sub: (r) => r.account,
  cols: [
    { key: 'file', label: T('File'), get: (r) => r.fileName },
    { key: 'lines', label: T('Lines'), get: (r) => r.lines, kind: 'num' },
    { key: 'matched', label: T('Matched'), get: (r) => r.matched, kind: 'num' },
  ],
  state: { get: (r) => (r.matched >= r.lines ? 'done' : 'open'), label: { done: T('All matched'), open: T('To match') }, tone: { done: 'good', open: 'watch' } },
});
type StmtRow = NonNullable<Stmt['rows']>[number];
export const StatementDocNew = docScreen<Stmt, StmtRow>({
  key: 'statement', section: T('Money'), kind: T('Bank statement'), load: (id) => api<Stmt>(`/v1/treasury/statements/imports/${id}`), sample: sampleStmts[0] as Stmt,
  title: (d) => d.period, sub: (d) => d.account, back: { to: '/treasury/statements', label: T('Bank statements') },
  fields: [
    { key: 'acct', label: T('Account'), get: (d) => d.account },
    { key: 'file', label: T('File'), get: (d) => d.fileName },
    { key: 'date', label: T('Imported on'), get: (d) => d.createdAt.slice(0, 10), kind: 'date' },
  ],
  key3: [{ key: 'lines', label: T('Lines'), get: (d) => d.lines, kind: 'num' }, { key: 'matched', label: T('Matched'), get: (d) => d.matched, kind: 'num' }, { key: 'left', label: T('To match'), get: (d) => d.lines - d.matched, kind: 'num' }],
  lines: { label: T('Statement line'), get: (d) => d.rows ?? [], name: (l) => l.text, cols: [
    { key: 'date', label: T('Date'), get: (l) => l.date, kind: 'date' },
    { key: 'amount', label: T('Amount'), get: (l) => l.amountMinor, kind: 'money' },
    { key: 'm', label: T('Matched'), get: (l) => (l.matched ? T('Yes') : T('No')) },
  ] },
  state: { get: (d) => (d.matched >= d.lines ? 'done' : 'open'), label: { open: T('To match'), done: T('All matched') }, tone: { done: 'good', open: 'watch' }, path: ['open', 'done'] },
  history: (d) => [{ at: d.createdAt, text: T('Statement imported') }],
  next: (d) => (d.matched < d.lines ? { label: T('Match the rest'), hint: T('Match each bank line to a payment, or record it.') } : null),
});
