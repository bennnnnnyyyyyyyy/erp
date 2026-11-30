import type { Account, LedgerEntry, ManualJournal } from '@erp/shared';
import { api } from '../../lib/api';
import { currentLanguage } from '../../lib/i18n';
import { docScreen } from './DocKit';
import { T, listScreen } from './ListKit';

// Accounting lists and documents in the page kits (new UI, Design Lab 2). The sample build's books (lib/demoAccounting.ts) serve them.

const aname = (a?: Pick<Account, 'name' | 'nameAr'>) => (a ? (currentLanguage() === 'ar' && a.nameAr ? a.nameAr : a.name) : '');
const accounts = () => api<Account[]>('/v1/accounting/accounts').catch(() => [] as Account[]);
type Line = { lineNo: number; accountId: string; account?: string; debitMinor: number; creditMinor: number; memo?: string | null; currency?: string };
const withAccounts = async <D extends { currency: string; lines?: Line[] }>(d: D): Promise<D> => {
  const acc = await accounts();
  return { ...d, lines: (d.lines ?? []).map((l) => { const a = acc.find((x) => x.id === l.accountId); return { ...l, account: a ? `${a.code} ${aname(a)}` : l.accountId, currency: d.currency }; }) };
};
const lineCols = [
  { key: 'dr', label: T('Debit'), get: (l: Line) => l.debitMinor || null, kind: 'money' as const, currency: (l: Line) => l.currency ?? 'EGP' },
  { key: 'cr', label: T('Credit'), get: (l: Line) => l.creditMinor || null, kind: 'money' as const, currency: (l: Line) => l.currency ?? 'EGP' },
  { key: 'memo', label: T('Note'), get: (l: Line) => l.memo ?? '' },
];

// ---------------------------------------------------------------- the journal (every posted entry)
const sampleEntry: LedgerEntry = {
  id: 'je1', number: 'JE-0101', entryDate: '2026-11-12', currency: 'EGP', sourceType: 'sales_invoice', sourceId: 'si1', event: 'issued', memo: 'INV-1112', reversesEntryId: null,
  isBackfill: false, postedBy: 'u1', approvedBy: null, createdAt: '2026-11-12T10:20:00Z', totalMinor: 30780000,
  lines: [
    { lineNo: 1, accountId: '1201', debitMinor: 30780000, creditMinor: 0, partyType: 'customer', partyId: 'c1', itemId: null, warehouseId: null, memo: null },
    { lineNo: 2, accountId: '4101', debitMinor: 0, creditMinor: 27000000, partyType: null, partyId: null, itemId: null, warehouseId: null, memo: null },
    { lineNo: 3, accountId: '2201', debitMinor: 0, creditMinor: 3780000, partyType: null, partyId: null, itemId: null, warehouseId: null, memo: null },
  ],
};
const SOURCE: Record<string, string> = { sales_invoice: T('Sales invoice'), supplier_invoice: T('Purchase invoice'), payment: T('Payment'), expense: T('Expense'), manual_journal: T('Manual journal'), stock_move: T('Stock movement'), treasury_transfer: T('Transfer') };
export const EntriesNew = listScreen<LedgerEntry>({
  key: 'entries', section: T('Accounting'), title: T('Journal'), load: () => api<LedgerEntry[]>('/v1/accounting/entries'), sample: [sampleEntry],
  id: (r) => r.id, open: (r) => `/accounting/entries/${r.id}`, name: (r) => r.number, nameLabel: T('Entry'), sub: (r) => r.memo ?? '',
  cols: [
    { key: 'date', label: T('Date'), get: (r) => r.entryDate, kind: 'date' },
    { key: 'src', label: T('From'), get: (r) => SOURCE[r.sourceType] ?? r.sourceType },
    { key: 'total', label: T('Total'), get: (r) => r.totalMinor, kind: 'money', currency: (r) => r.currency },
  ],
  group: (r) => SOURCE[r.sourceType] ?? r.sourceType,
});
export const EntryDocNew = docScreen<LedgerEntry & { lines?: Line[] }, Line>({
  key: 'entry', section: T('Accounting'), kind: T('Journal entry'),
  load: async (id) => withAccounts(await api<LedgerEntry & { lines?: Line[] }>(`/v1/accounting/entries/${id}`)), sample: sampleEntry as LedgerEntry & { lines?: Line[] },
  title: (d) => d.number, sub: (d) => d.memo ?? '', back: { to: '/accounting/entries', label: T('Journal') },
  fields: [
    { key: 'date', label: T('Date'), get: (d) => d.entryDate, kind: 'date' },
    { key: 'src', label: T('From'), get: (d) => SOURCE[d.sourceType] ?? d.sourceType },
    { key: 'cur', label: T('Currency'), get: (d) => d.currency, kind: 'code' },
    { key: 'memo', label: T('Note'), get: (d) => d.memo ?? '' },
  ],
  key3: [{ key: 'total', label: T('Total'), get: (d) => d.totalMinor, kind: 'money', currency: (d) => d.currency }, { key: 'lines', label: T('Lines'), get: (d) => d.lines?.length ?? 0, kind: 'num' }],
  lines: { label: T('Account'), get: (d) => d.lines ?? [], name: (l) => l.account ?? l.accountId, cols: lineCols },
  history: (d) => [{ at: d.createdAt, text: T('Posted') }],
});

// ---------------------------------------------------------------- manual journals
type MJ = ManualJournal & { lines?: Line[] };
const JST = { draft: T('Waiting for approval'), posted: T('Posted'), rejected: T('Rejected'), cancelled: T('Cancelled') };
const JTONE = { draft: 'watch', posted: 'good', rejected: 'bad', cancelled: 'plain' } as const;
const sampleMJ: MJ = {
  id: 'mj1', number: 'MJ-0004', kind: 'manual', entryDate: '2026-11-30', currency: 'EGP', memo: 'Depreciation, November', status: 'draft', direct: false, createdBy: 'u2', decidedBy: null, decidedAt: null,
  decisionComment: null, entryId: null, totalMinor: 1250000, createdAt: '2026-11-30T15:00:00Z',
  lines: [{ lineNo: 1, accountId: '5301', debitMinor: 1250000, creditMinor: 0 }, { lineNo: 2, accountId: '1599', debitMinor: 0, creditMinor: 1250000 }],
};
export const JournalsNew = listScreen<ManualJournal>({
  key: 'journals', section: T('Accounting'), title: T('Manual journals'), load: () => api<ManualJournal[]>('/v1/accounting/journals'), sample: [sampleMJ],
  id: (r) => r.id, open: (r) => `/accounting/journals/${r.id}`, name: (r) => r.number, nameLabel: T('Journal'), sub: (r) => r.memo,
  cols: [
    { key: 'date', label: T('Date'), get: (r) => r.entryDate, kind: 'date' },
    { key: 'kind', label: T('Kind'), get: (r) => (r.kind === 'opening' ? T('Opening balances') : T('Manual journal')) },
    { key: 'total', label: T('Total'), get: (r) => r.totalMinor, kind: 'money', currency: (r) => r.currency },
  ],
  state: { get: (r) => r.status, label: JST, tone: JTONE },
  newTo: '/accounting/journals/new', newLabel: T('New manual journal'),
});
export const JournalDocNew = docScreen<MJ, Line>({
  key: 'journaldoc', section: T('Accounting'), kind: T('Manual journal'),
  load: async (id) => withAccounts(await api<MJ>(`/v1/accounting/journals/${id}`)), sample: sampleMJ,
  title: (d) => d.number, sub: (d) => d.memo, back: { to: '/accounting/journals', label: T('Manual journals') },
  fields: [
    { key: 'date', label: T('Date'), get: (d) => d.entryDate, kind: 'date' },
    { key: 'kind', label: T('Kind'), get: (d) => (d.kind === 'opening' ? T('Opening balances') : T('Manual journal')) },
    { key: 'cur', label: T('Currency'), get: (d) => d.currency, kind: 'code' },
    { key: 'decided', label: T('Decided on'), get: (d) => d.decidedAt?.slice(0, 10) ?? '', kind: 'date' },
    { key: 'comment', label: T('Comment'), get: (d) => d.decisionComment ?? '' },
  ],
  key3: [{ key: 'total', label: T('Total'), get: (d) => d.totalMinor, kind: 'money', currency: (d) => d.currency }, { key: 'lines', label: T('Lines'), get: (d) => d.lines?.length ?? 0, kind: 'num' }],
  lines: { label: T('Account'), get: (d) => d.lines ?? [], name: (l) => l.account ?? l.accountId, cols: lineCols },
  state: { get: (d) => d.status, label: JST, tone: JTONE, path: ['draft', 'posted'] },
  history: (d) => [...(d.decidedAt ? [{ at: d.decidedAt, text: d.status === 'rejected' ? T('Rejected') : T('Posted') }] : []), { at: d.createdAt, text: T('Journal saved for approval') }],
  next: (d) => (d.status === 'draft' ? { label: T('Approve or reject'), hint: T('Someone other than the person who wrote it approves.') } : null),
});

// ---------------------------------------------------------------- chart of accounts and one account
const KIND: Record<string, string> = { asset: T('Assets'), liability: T('Liabilities'), equity: T('Equity'), revenue: T('Revenue'), expense: T('Expenses') };
const sampleAccounts: Account[] = [
  { id: '1101', code: '1101', name: 'Cash on hand', nameAr: null, parentId: '11', kind: 'asset', active: true, isLeaf: true },
  { id: '1201', code: '1201', name: 'Trade receivables', nameAr: null, parentId: '12', kind: 'asset', active: true, isLeaf: true },
  { id: '2101', code: '2101', name: 'Trade payables', nameAr: null, parentId: '21', kind: 'liability', active: true, isLeaf: true },
  { id: '4101', code: '4101', name: 'Sales', nameAr: null, parentId: '41', kind: 'revenue', active: true, isLeaf: true },
];
export const AccountsNew = listScreen<Account>({
  key: 'accounts', section: T('Accounting'), title: T('Chart of accounts'), load: () => api<Account[]>('/v1/accounting/accounts'), sample: sampleAccounts,
  id: (r) => r.id, open: (r) => `/accounting/accounts/${r.id}`, name: (r) => `${r.code} ${aname(r)}`, nameLabel: T('Account'),
  cols: [
    { key: 'kind', label: T('Kind'), get: (r) => KIND[r.kind] ?? r.kind },
    { key: 'leaf', label: T('Takes entries'), get: (r) => (r.isLeaf ? T('Yes') : T('No')) },
  ],
  state: { get: (r) => (r.active ? 'on' : 'off'), label: { on: T('Active'), off: T('Inactive') }, tone: { on: 'good', off: 'plain' } },
  group: (r) => KIND[r.kind] ?? r.kind,
});
export const AccountDocNew = docScreen<Account & { currency: string; lines?: Line[] }, Line>({
  key: 'account', section: T('Accounting'), kind: T('Account'),
  load: async (id) => { const a = (await accounts()).find((x) => x.id === id); if (!a) throw new Error('not_found'); return { ...a, currency: 'EGP' }; },
  sample: { ...(sampleAccounts[0] as Account), currency: 'EGP' },
  title: (d) => `${d.code} ${aname(d)}`, back: { to: '/accounting/accounts', label: T('Chart of accounts') },
  fields: [
    { key: 'code', label: T('Code'), get: (d) => d.code, kind: 'code' },
    { key: 'kind', label: T('Kind'), get: (d) => KIND[d.kind] ?? d.kind },
    { key: 'leaf', label: T('Takes entries'), get: (d) => (d.isLeaf ? T('Yes') : T('No')) },
    { key: 'active', label: T('Status'), get: (d) => (d.active ? T('Active') : T('Inactive')) },
  ],
  next: (d) => ({ label: T('See its lines'), to: `/accounting/statement-lines?account=${d.id}` }),
});
