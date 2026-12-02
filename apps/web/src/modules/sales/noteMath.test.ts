import { describe, expect, it } from 'vitest';
import { canCancel, canDecide, creditableLeft, creditedQty, netInvoiceMinor, noteTotalMinor, noteVatTotals, spreadDiscount, type NoteForMath } from './noteMath';

const note = (kind: string, status: string, qty: number, id = 'L1'): NoteForMath => ({ kind, status, lines: [{ invoiceLineId: id, qty }] });

describe('credit note quantities', () => {
  it('counts approved and waiting credit notes, not rejected, cancelled or debit ones', () => {
    const notes = [note('credit', 'approved', 2), note('credit', 'submitted', 1.5), note('credit', 'rejected', 4), note('credit', 'cancelled', 4), note('debit', 'approved', 9), note('credit', 'approved', 3, 'L2')];
    expect(creditedQty(notes, 'L1')).toBe(3.5);
    expect(creditableLeft(10, notes, 'L1')).toBe(6.5);
  });
  it('never goes below zero and avoids float noise', () => {
    expect(creditableLeft(1, [note('credit', 'approved', 2)], 'L1')).toBe(0);
    expect(creditableLeft(0.3, [note('credit', 'approved', 0.1), note('credit', 'approved', 0.2)], 'L1')).toBe(0);
  });
});

describe('note money', () => {
  it('totals lines and nets the invoice', () => {
    expect(noteTotalMinor([{ qty: 2.5, unitPriceMinor: 1001 }, { qty: 1, unitPriceMinor: 500 }])).toBe(3003);
    expect(netInvoiceMinor(10000, 2500, 400)).toBe(7900);
  });
});

describe('who sees which button', () => {
  it('offers approve only while waiting and with the permission', () => {
    expect(canDecide({ status: 'submitted' }, true)).toBe(true);
    expect(canDecide({ status: 'submitted' }, false)).toBe(false);
    expect(canDecide({ status: 'approved' }, true)).toBe(false);
    // UX audit 20 Nov: not on your own note unless you may approve your own (lib/approvals.ts)
    expect(canDecide({ status: 'submitted' }, true, false)).toBe(false);
  });
  it('offers cancel to the requester or a decider, only while waiting', () => {
    expect(canCancel({ status: 'submitted', requesterId: 'u1' }, 'u1', false)).toBe(true);
    expect(canCancel({ status: 'submitted', requesterId: 'u1' }, 'u2', false)).toBe(false);
    expect(canCancel({ status: 'submitted', requesterId: 'u1' }, 'u2', true)).toBe(true);
    expect(canCancel({ status: 'rejected', requesterId: 'u1' }, 'u1', true)).toBe(false);
  });
});

describe('note VAT (sql/086)', () => {
  it("keeps each line's invoice VAT rate and rounds per line, as the database does", () => {
    expect(noteVatTotals([{ qty: 1, unitPriceMinor: 333, taxRate: 14 }, { qty: 1, unitPriceMinor: 200, taxRate: 5 }])).toEqual({ netMinor: 533, taxMinor: 57, grossMinor: 590 });
  });
  it('is the plain total when the invoice had no VAT', () => {
    expect(noteVatTotals([{ qty: 2, unitPriceMinor: 12550 }])).toEqual({ netMinor: 25100, taxMinor: 0, grossMinor: 25100 });
  });
});

describe('price-only notes and a discount on the whole invoice (sql/129)', () => {
  it('does not count a price-only note as goods credited', () => {
    const priceOnly: NoteForMath = { kind: 'credit', adjusts: 'price', status: 'approved', lines: [{ invoiceLineId: 'L1', qty: 5 }] };
    expect(creditedQty([priceOnly, note('credit', 'approved', 2)], 'L1')).toBe(2);
    expect(creditableLeft(5, [priceOnly], 'L1')).toBe(5);
  });

  it('spreads a discount as the database does (test 126 P4 and P5)', () => {
    expect(spreadDiscount([1665, 1050], 272)).toEqual([167, 105]);
    expect(spreadDiscount([1665, 1050], 100)).toEqual([61, 39]);
    expect(spreadDiscount([100, 100, 100], 100)).toEqual([34, 33, 33]);
    expect(spreadDiscount([1665, 1050], 0)).toEqual([0, 0]);
    const parts = spreadDiscount([333, 777, 1], 999);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(999);
  });
});
