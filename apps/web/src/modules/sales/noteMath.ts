// Pure helpers for the credit and debit note form on the sales invoice page. The database is the judge (sql/037); these only let the
// screen offer sensible quantities and show the amount still owed.
import { vatLine, vatLineInclusive, vatTotals, type VatLine } from '@erp/shared';

export type NoteForMath = { kind: string; adjusts?: string; status: string; lines: { invoiceLineId: string; qty: number }[] };

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** Quantity of one invoice line already credited by approved notes or waiting for approval (rejected and cancelled notes free it again).
 *  A price-only note (sql/129) takes value, not goods, so it does not count here. */
export function creditedQty(notes: NoteForMath[], invoiceLineId: string): number {
  let sum = 0;
  for (const n of notes) {
    if (n.kind !== 'credit' || n.adjusts === 'price' || (n.status !== 'submitted' && n.status !== 'approved')) continue;
    for (const l of n.lines) if (l.invoiceLineId === invoiceLineId) sum += l.qty;
  }
  return round3(sum);
}

/** How much of an invoice line can still be credited: invoiced minus already credited or waiting, never below zero. */
export function creditableLeft(invoicedQty: number, notes: NoteForMath[], invoiceLineId: string): number {
  return Math.max(0, round3(invoicedQty - creditedQty(notes, invoiceLineId)));
}

/** A discount on the whole invoice spread over its lines in proportion to their value (qty x unit price), exactly as
 *  sal_submit_invoice_discount does it (sql/129): each line gets the whole part of its share, and the lines with the largest
 *  remainders get the piasters left over (ties: invoice order). Returns one part per line, in minor units. */
export function spreadDiscount(values: number[], amountMinor: number): number[] {
  const total = values.reduce((a, b) => a + b, 0);
  if (total <= 0 || amountMinor <= 0) return values.map(() => 0);
  const exact = values.map((v) => (amountMinor * v) / total);
  const parts = exact.map((e) => Math.floor(e));
  let rest = amountMinor - parts.reduce((a, b) => a + b, 0);
  const order = exact.map((e, i) => ({ i, frac: e - Math.floor(e) })).sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const o of order) {
    if (rest <= 0) break;
    parts[o.i] = (parts[o.i] ?? 0) + 1;
    rest -= 1;
  }
  return parts;
}

/** Money of a note from its lines, in minor units, rounded per the database (quantity times unit price). */
export function noteTotalMinor(lines: { qty: number; unitPriceMinor: number }[]): number {
  return lines.reduce((n, l) => n + Math.round(l.qty * l.unitPriceMinor), 0);
}

/** A note's net, VAT and gross from its lines: each line keeps its invoice line's VAT rate (sql/086); the database computes the same. */
export function noteVatTotals(lines: { qty: number; unitPriceMinor: number; taxRate?: number; priceIncludesVat?: boolean }[]): VatLine {
  // a line typed with VAT (sql/093) is split the same way on the note
  return vatTotals(lines.map((l) => (l.priceIncludesVat ? vatLineInclusive : vatLine)(l.qty, l.unitPriceMinor, l.taxRate ?? 0)));
}

/** What the customer owes on the invoice: its total less approved credit notes plus approved debit notes. */
export function netInvoiceMinor(totalMinor: number, creditedMinor: number, debitedMinor: number): number {
  return totalMinor - creditedMinor + debitedMinor;
}

/** Whether a waiting note should show Approve / Reject: the person holds the approve permission, the note is still waiting, and it
 *  is not their own unless they may approve their own (`ownOk`, lib/approvals.ts: the only owner or admin, or D1c; sql/063, 065, 077).
 *  UX audit 20 Nov: Approve showed on one's own credit note and the database refused it. */
export function canDecide(note: { status: string }, hasApprove: boolean, ownOk = true): boolean {
  return hasApprove && note.status === 'submitted' && ownOk;
}

/** Whether Cancel is offered: only while waiting, to the requester (owners and admins may also cancel, as the database allows). */
export function canCancel(note: { status: string; requesterId: string }, userId: string, hasApprove: boolean): boolean {
  return note.status === 'submitted' && (note.requesterId === userId || hasApprove);
}
