import { describe, expect, it } from 'vitest';
import { buildGeneralLedger, type LedgerEntry } from './accounting';

const entry = (id: string, number: string, entryDate: string, lines: [string, number, number, string?][]): LedgerEntry => ({
  id,
  number,
  entryDate,
  currency: 'EGP',
  sourceType: 'manual_journal',
  sourceId: id,
  event: 'posted',
  memo: `memo ${number}`,
  reversesEntryId: null,
  isBackfill: false,
  postedBy: null,
  approvedBy: null,
  createdAt: entryDate,
  totalMinor: 0,
  lines: lines.map(([accountId, debitMinor, creditMinor, memo], i) => ({
    lineNo: i + 1,
    accountId,
    debitMinor,
    creditMinor,
    partyType: null,
    partyId: null,
    itemId: null,
    warehouseId: null,
    memo: memo ?? null,
  })),
});

const accounts = [
  { id: 'cash', code: '1910', name: 'Cash', nameAr: 'النقدية' },
  { id: 'sales', code: '4110', name: 'Sales', nameAr: null },
  { id: 'cap', code: '2110', name: 'Capital', nameAr: null },
];

describe('general ledger', () => {
  const book = buildGeneralLedger({
    accounts,
    openings: [
      { accountId: 'cash', openingMinor: 1000 },
      { accountId: 'cap', openingMinor: -1000 },
    ],
    // given newest first, as the database might
    entries: [
      entry('e2', 'JE-000002', '2027-01-09', [['cash', 0, 300, 'paid back']]),
      entry('e1', 'JE-000001', '2027-01-05', [
        ['cash', 500, 0],
        ['sales', 0, 500],
      ]),
    ],
  });

  it('one block per account in code order, including accounts with only an opening balance', () => {
    expect(book.map((a) => a.code)).toEqual(['1910', '2110', '4110']);
    expect(book[1]).toMatchObject({ openingMinor: -1000, closingMinor: -1000, lines: [] });
  });

  it('lines oldest first with a running balance; a line memo wins over the entry memo', () => {
    const cash = book[0];
    expect(cash?.lines.map((l) => [l.entryNumber, l.balanceMinor, l.memo])).toEqual([
      ['JE-000001', 1500, 'memo JE-000001'],
      ['JE-000002', 1200, 'paid back'],
    ]);
    expect(cash).toMatchObject({ openingMinor: 1000, debitMinor: 500, creditMinor: 300, closingMinor: 1200, nameAr: 'النقدية' });
  });

  it('an account missing from the list still shows, under its id', () => {
    const b = buildGeneralLedger({ accounts: [], openings: [], entries: [entry('e', 'JE-1', '2027-01-01', [['x', 5, 0]])] });
    expect(b[0]).toMatchObject({ accountId: 'x', name: 'x', closingMinor: 5 });
  });
});
