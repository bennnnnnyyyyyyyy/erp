import { cashRows } from '../../data';
import type { TrialBalanceRow } from '@erp/shared';
import { type Payment, payments } from '../../areas/money';
import { type Bill, bills } from '../../areas/purchasing';
import { type Invoice, invoices } from '../../areas/sales';
import { type Data, SAMPLE } from '../../data';
import { liveDocOf } from '../../live/money';

// Money section, new versions: figures worked out from the sample data. The sample build keeps no bank statements; so a few bank
// facts are fixed sample values here (marked), and "on the bank statement" is worked out by a plain rule: a cheque takes up to 15
// days to clear, a transfer up to 2 days. No real bank, company or person.

export const DAY = 86_400_000;
export type { Payment };
export const allPayments = (d: Data) => payments(d);
export const sum = <T>(xs: T[], f: (x: T) => number) => xs.reduce((s, x) => s + f(x), 0);
export const signed = (p: Payment) => (p.dir === 'in' ? p.amountMinor : -p.amountMinor);
export const daysAgo = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / DAY);
export const dayKey = (iso: string) => {
  const x = new Date(iso);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

/** Cash and bank accounts (bx/data.ts cashRows: the sample chart, or on real data the treasury accounts' ledger accounts). */
export const accountsOf = (d: Data) => cashRows(d);
export const isCash = (r: TrialBalanceRow) => r.code === '1101';
export const accName = (r: TrialBalanceRow | undefined, code: string, ar: boolean) => (r ? (ar ? r.nameAr ?? r.name : r.name) : code);
export const accountOfCode = (d: Data, code: string) => d.tbAll.find((r) => r.code === code);

/** The document a payment settles (a sales invoice or a supplier bill), in one shape. */
/** openMinor: what is still owed on it (an invoice can be partly paid; a bill is open in full or paid). */
export type Doc = { id: string; number: string; to: string; date: string; due: string; totalMinor: number; openMinor: number; status: 'paid' | 'unpaid' | 'overdue'; partyId: string };
const invDoc = (i: Invoice): Doc => ({ id: i.id, number: i.number, to: `/bx/sales/invoices/${i.id}`, date: i.date, due: i.due, totalMinor: i.subMinor + i.vatMinor, openMinor: i.openMinor, status: i.status, partyId: i.customerId });
const billDoc = (b: Bill): Doc => ({ id: b.id, number: b.number, to: `/bx/buy/bills/${b.id}`, date: b.date, due: b.due, totalMinor: b.subMinor + b.vatMinor, openMinor: b.openMinor, status: b.status, partyId: b.supplierId });
const docIdOf = (p: Payment) => p.id.replace(/^p(in|out)-/, '');
export function docOf(d: Data, p: Payment): Doc | undefined {
  // On real data a payment's id is its own; the document comes from its link (bx/live/money.ts).
  if (!SAMPLE) return liveDocOf(d, p);
  const id = docIdOf(p);
  if (p.dir === 'in') { const i = invoices(d).find((x) => x.id === id); return i ? invDoc(i) : undefined; }
  const b = bills(d).find((x) => x.id === id);
  return b ? billDoc(b) : undefined;
}
/** All the documents of the payment's customer or supplier (to show which this payment pays, and which are still open). */
export function partyDocs(d: Data, p: Payment): Doc[] {
  const doc = docOf(d, p);
  if (!doc) return [];
  if (!SAMPLE) return p.dir === 'in' ? [doc] : bills(d).filter((b) => b.supplierId === doc.partyId).map(billDoc);
  return p.dir === 'in' ? invoices(d).filter((i) => i.customerId === doc.partyId).map(invDoc) : bills(d).filter((b) => b.supplierId === doc.partyId).map(billDoc);
}

/** Sample bank facts (no real bank): the last four digits of the account, when it was last matched, a fee the bank took that is not
 * in the books yet. */
const BANK_FACTS: Record<string, { last4: string; matchedDaysAgo: number; feeMinor: number; feeDaysAgo: number }> = {
  '1102': { last4: '4821', matchedDaysAgo: 24, feeMinor: 35_000, feeDaysAgo: 2 },
};
export type BankOnly = { id: string; date: string; amountMinor: number };
/** A payment is on the bank statement once it has cleared: a cheque after 15 days, a transfer after 2 days (sample rule). */
export const cleared = (p: Payment) => (p.method === 'cheque' ? daysAgo(p.date) >= 15 : daysAgo(p.date) >= 2);

export function bankState(d: Data, r: TrialBalanceRow) {
  const cash = isCash(r);
  const f = BANK_FACTS[r.code] ?? { last4: r.code.slice(-4), matchedDaysAgo: 40, feeMinor: 0, feeDaysAgo: 0 };
  const ps = allPayments(d).filter((p) => p.accountCode === r.code);
  const matchedAt = new Date(Date.now() - f.matchedDaysAgo * DAY).toISOString();
  const since = ps.filter((p) => p.date > matchedAt);
  const uncleared = cash ? [] : ps.filter((p) => !cleared(p));
  const unclearedNet = sum(uncleared, signed);
  const bankOnly: BankOnly[] = cash || !f.feeMinor ? [] : [{ id: 'fee', date: new Date(Date.now() - f.feeDaysAgo * DAY).toISOString(), amountMinor: -f.feeMinor }];
  const bankSays = cash ? null : r.closingMinor - unclearedNet + sum(bankOnly, (x) => x.amountMinor);
  const toMatch = cash ? 0 : since.length + bankOnly.length;
  return { cash, last4: f.last4, matchedAt, ps, since, uncleared, unclearedNet, bankOnly, bankSays, diff: bankSays === null ? 0 : r.closingMinor - bankSays, toMatch };
}
export type BankState = ReturnType<typeof bankState>;

/** Money in and out per week (the last n weeks, oldest first) for a set of payments. */
export function weekly(ps: Payment[], n: number) {
  const now = Date.now();
  return Array.from({ length: n }, (_, k) => {
    const end = now - (n - 1 - k) * 7 * DAY, start = end - 7 * DAY;
    const xs = ps.filter((p) => { const t = new Date(p.date).getTime(); return t > start && t <= end; });
    return { end: new Date(end).toISOString(), in: sum(xs.filter((p) => p.dir === 'in'), (p) => p.amountMinor), out: sum(xs.filter((p) => p.dir === 'out'), (p) => p.amountMinor) };
  });
}

/** Cash expected by day: today's money in bank and cash, plus invoices due to be paid to us, minus bills we must pay. */
export type Flow = { id: string; number: string; to: string; partyId: string; dir: 'in' | 'out'; due: string; amountMinor: number; late: boolean };
export function flows(d: Data): Flow[] {
  const now = Date.now();
  const ins: Flow[] = invoices(d).filter((i) => i.status !== 'paid').map((i) => ({ id: i.id, number: i.number, to: `/bx/sales/invoices/${i.id}`, partyId: i.customerId, dir: 'in', due: i.due, amountMinor: i.openMinor, late: new Date(i.due).getTime() < now }));
  const outs: Flow[] = bills(d).filter((b) => b.status !== 'paid').map((b) => ({ id: b.id, number: b.number, to: `/bx/buy/bills/${b.id}`, partyId: b.supplierId, dir: 'out', due: b.due, amountMinor: b.openMinor, late: new Date(b.due).getTime() < now }));
  return [...ins, ...outs].sort((a, b) => a.due.localeCompare(b.due));
}
export function forecast(d: Data, days: number, lateToday: boolean) {
  const start = sum(accountsOf(d), (r) => r.closingMinor);
  const fs = flows(d);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  let bal = start;
  const rows = Array.from({ length: days }, (_, k) => {
    const day = new Date(today.getTime() + k * DAY);
    const key = dayKey(day.toISOString());
    const xs = fs.filter((x) => (x.late ? lateToday && k === 0 : dayKey(x.due) === key));
    const inM = sum(xs.filter((x) => x.dir === 'in'), (x) => x.amountMinor), outM = sum(xs.filter((x) => x.dir === 'out'), (x) => x.amountMinor);
    bal += inM - outM;
    return { day: day.toISOString(), items: xs, in: inM, out: outM, close: bal };
  });
  const late = fs.filter((x) => x.late);
  return { start, rows, late, end: bal, low: Math.min(start, ...rows.map((r) => r.close)) };
}

/** Download rows as a CSV file (a real action: the file is made in the browser). */
export function downloadCsv(name: string, head: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const text = [head, ...rows].map((r) => r.map(esc).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([`﻿${text}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
