import type { LedgerEntry, TrialBalanceRow } from '@erp/shared';
import type { ReactNode } from 'react';
import { type Data, PEOPLE } from '../../data';
import { Icon, type IconName } from '../../icons';
import { useW } from '../kit';
import { leavesUnder } from './shared';
import { W } from './words';
import { A2W } from './wordsA2';
import './a2.css';

// Helpers for the accounting round 2 versions (A2: journal entries G-I, a journal entry G-I, accounts G-H). Only the A2 files use them.

/** The section's words and the A2 words in one dictionary (A2 keys never repeat a words.ts key). */
export const A2D = { ...W, ...A2W };
export const useA2 = () => useW(A2D);
export type K2 = keyof typeof A2D;
export type T2 = ReturnType<typeof useA2>['t'];

/** Journals by kind of source document (as entries F groups them). Anything else falls in the general journal. */
export type JKey = 'sales' | 'buy' | 'bank' | 'stock' | 'exp' | 'misc';
export const JOURNALS: { k: JKey; w: K2; src: string[] }[] = [
  { k: 'sales', w: 'jSales', src: ['customer_invoice'] }, { k: 'buy', w: 'jPurchases', src: ['supplier_invoice'] }, { k: 'bank', w: 'jBank', src: ['payment'] },
  { k: 'stock', w: 'jStock', src: ['stock_move'] }, { k: 'exp', w: 'jExpenses', src: ['expense'] }, { k: 'misc', w: 'jMisc', src: ['manual_journal', 'vat_close'] },
];
export const journalOf = (src: string) => JOURNALS.find((j) => j.src.includes(src)) ?? JOURNALS[5]!;
export const byHand = (e: Pick<LedgerEntry, 'sourceType'>) => e.sourceType === 'manual_journal';

/** Where the documents behind an entry live: the list page of that kind of document (and the words for the link). */
const SRC_PAGE: Record<string, [string, K2]> = {
  customer_invoice: ['/bx/sales/invoices', 'pgInvoices'], supplier_invoice: ['/bx/buy/bills', 'pgBills'], payment: ['/bx/money/payments', 'pgPayments'],
  stock_move: ['/bx/stock/items', 'pgItems'], expense: ['/bx/money/bank', 'pgBank'], manual_journal: ['/bx/acc/entries', 'pgJournals'], vat_close: ['/bx/acc/vat', 'pgVat'],
};
export const srcPage = (s: string): [string, K2] => SRC_PAGE[s] ?? SRC_PAGE.manual_journal!;

// ---- months
export const ymNow = () => new Date().toISOString().slice(0, 7);
export const addYm = (ym: string, n: number) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y!, m! - 1 + n, 15)).toISOString().slice(0, 7); };
/** Whole-per-cent change, or null when there is nothing to compare with. */
export const pctChange = (now: number, before: number) => (before ? Math.round(((now - before) / Math.abs(before)) * 100) : null);
export const sumOf = (es: LedgerEntry[]) => es.reduce((s, e) => s + e.totalMinor, 0);

export const person = (id: string | null, ar: boolean, someone: string) => (id && PEOPLE[id] ? (ar ? PEOPLE[id]!.nameAr : PEOPLE[id]!.name) : id ? someone : '—');

/** An account's balance on its normal side (an asset or expense as a debit, the others as a credit): positive when normal. */
export const natural = (r: Pick<TrialBalanceRow, 'kind' | 'closingMinor'>) => (r.kind === 'liability' || r.kind === 'equity' || r.kind === 'revenue' ? -r.closingMinor : r.closingMinor);
/** The leaves under a row, kept or not by a test (the row itself when it is a leaf). */
export const leavesOf = (d: Data, r: TrialBalanceRow) => (r.isLeaf ? [r] : leavesUnder(d, r.accountId));

/** An icon that sits in a line of text (bx.css makes icons block, so it gets its own inline box). */
export const Ic = ({ name, size = 14 }: { name: IconName; size?: number }) => <span className="xa2-ic" aria-hidden="true"><Icon name={name} size={size} /></span>;

/** A sample-only note: the action beside it saves nothing. */
export const SampleNote = ({ children }: { children: ReactNode }) => <p className="xa2-sample" role="note"><Ic name="alert" />{children}</p>;
