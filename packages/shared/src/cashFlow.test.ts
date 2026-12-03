import { describe, expect, it } from 'vitest';
import { buildCashFlow, buildEquityChanges, dayBefore, type FinancialLine, type StatementRow } from './accounting';

const row = (line: FinancialLine, id: string | null, amountMinor: number, code: string | null = id): StatementRow => ({
  line,
  accountId: id,
  code,
  name: id ?? 'Profit for the year to date',
  nameAr: null,
  amountMinor,
});

// Opening: cash 1000, inventory 400, capital 1400. In the period: goods costing 300 sold for 500 on credit; 200 collected; a machine
// bought for 600 cash; a long-term loan of 1000; drawings of 100 paid in cash; goods of 250 bought on credit.
const opening = [row('cash', '1910', 1000), row('inventory', '1610', 400), row('equity', '2110', 1400)];
const closing = [
  row('cash', '1910', 1500),
  row('receivables', '1710', 300),
  row('inventory', '1610', 350),
  row('non_current_assets', '1210', 600),
  row('equity', '2110', 1400),
  row('equity', '2190', -100),
  row('non_current_liabilities', '2510', 1000),
  row('current_liabilities', '2810', 250),
  row('equity', null, 200),
];

describe('cash flow statement (indirect method)', () => {
  const cf = buildCashFlow(opening, closing);
  it('starts from the profit and adds each line change with the cash sign', () => {
    expect(cf.netProfitMinor).toBe(200);
    const op = Object.fromEntries(cf.operating.map((l) => [l.line, l.totalMinor]));
    expect(op).toEqual({ receivables: -300, inventory: 50, other_current_assets: 0, current_liabilities: 250 });
    expect(cf.operatingTotalMinor).toBe(200);
    expect(cf.investingTotalMinor).toBe(-600);
    expect(cf.financingTotalMinor).toBe(900);
    expect(cf.financing.find((l) => l.line === 'equity')?.rows).toEqual([
      { accountId: '2190', code: '2190', name: '2190', nameAr: null, amountMinor: -100 },
    ]);
  });
  it('the net change takes opening cash to closing cash', () => {
    expect(cf.netChangeMinor).toBe(500);
    expect(cf.openingCashMinor).toBe(1000);
    expect(cf.closingCashMinor).toBe(1500);
    expect(cf.differenceMinor).toBe(0);
  });
  it('shows a difference when the books do not balance', () => {
    expect(buildCashFlow(opening, [...closing, row('receivables', '1720', 7)]).differenceMinor).toBe(-7);
  });
  it('an account present only at the start counts as fully gone', () => {
    const c = buildCashFlow([row('cash', '1910', 0), row('receivables', '1710', 90)], [row('cash', '1910', 90)]);
    expect(c.operatingTotalMinor).toBe(90);
    expect(c.differenceMinor).toBe(0);
  });
});

describe('statement of changes in equity', () => {
  const ec = buildEquityChanges(opening, closing);
  it('one row per equity account and the profit not yet closed', () => {
    expect(ec.rows.map((r) => [r.code, r.openingMinor, r.profitMinor, r.otherMinor, r.closingMinor])).toEqual([
      ['2110', 1400, 0, 0, 1400],
      ['2190', 0, 0, -100, -100],
      [null, 0, 200, 0, 200],
    ]);
    expect(ec.total).toEqual({ openingMinor: 1400, profitMinor: 200, otherMinor: -100, closingMinor: 1500 });
  });
  it('the two computed profit rows count together', () => {
    const e = buildEquityChanges([row('equity', null, 50), { ...row('equity', null, 30), name: 'earlier' }], [row('equity', null, 120)]);
    expect(e.rows).toHaveLength(1);
    expect(e.total).toEqual({ openingMinor: 80, profitMinor: 40, otherMinor: 0, closingMinor: 120 });
  });
});

describe('dayBefore', () => {
  it('crosses month and year ends', () => {
    expect(dayBefore('2027-03-01')).toBe('2027-02-28');
    expect(dayBefore('2028-03-01')).toBe('2028-02-29');
    expect(dayBefore('2028-01-01')).toBe('2027-12-31');
  });
});
