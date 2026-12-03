// Accounting (documentation/plans/ACCOUNTING_PLAN.md; database sql/045-049). Shapes shared by the API and the web app.

/** The account roles posting uses (sql/045 `acc_account_roles`). Every one must point at an account before switch-on (sql/047). */
export const ACCOUNT_ROLES = [
  'inventory',
  'receivables',
  'cash',
  'bank',
  'card_clearing',
  'cheque_in_clearing',
  'cheque_out_clearing',
  'other_clearing',
  'opening_balance',
  'payables',
  'grni',
  'expense_payables',
  'expense_default',
  'stock_adjustment',
  'internal_use',
  'price_variance',
  'cogs',
  'sales_revenue',
  'sales_returns',
  // VAT (sql/086): seeded as 2871 and 1811, not needed for switch-on (a posting needs them only when a document carries VAT).
  'output_vat',
  'input_vat',
  // VAT settlement (sql/091): seeded as 2872.
  'vat_settlement',
  // Grant's accounts (sql/127): 413 Sales discounts allowed (price-only credit notes), 2873 Withholding tax payable and
  // 1813 Withholding tax deducted by customers. Not needed for switch-on.
  'sales_discounts',
  'wht_payable',
  'wht_receivable',
] as const;
export type AccountRole = (typeof ACCOUNT_ROLES)[number];

export type AccountKind = 'asset' | 'liability' | 'equity' | 'expense' | 'revenue';
export const ACCOUNT_KINDS: readonly AccountKind[] = ['asset', 'liability', 'equity', 'expense', 'revenue'];

export type Account = {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  parentId: string | null;
  kind: AccountKind;
  active: boolean;
  /** No sub-accounts: only these take entry lines and roles. */
  isLeaf: boolean;
};

export type SwitchOnPreview = {
  accountingOn: boolean;
  chartAccounts: number;
  missingRoles: AccountRole[];
  uncostedReceipts: number;
  issuesWithoutCost: number;
  documents: {
    stockMoves: number;
    customerInvoices: number;
    supplierInvoices: number;
    expenses: number;
    payments: number;
    approvedNotes: number;
  };
};

export type SwitchOnResult = {
  documents: number;
  entries: number;
  debitsMinor: number;
  creditsMinor: number;
  chartSeeded: number;
  ms: number;
};

export type UncostedReceipt = {
  moveId: number;
  postedAt: string;
  itemId: string;
  sku: string;
  itemName: string;
  warehouseName: string;
  qty: number;
  ref: string | null;
  currentAvgCostMinor: number | null;
};

export type FiscalYear = { id: string; name: string; startsOn: string; endsOn: string; status: 'open' | 'closed' };

export type JournalLineInput = {
  accountId: string;
  debitMinor?: number;
  creditMinor?: number;
  partyType?: 'customer' | 'supplier';
  partyId?: string;
  memo?: string;
};

export type JournalStatus = 'draft' | 'posted' | 'rejected' | 'cancelled';

export type ManualJournal = {
  id: string;
  number: string;
  kind: 'manual' | 'opening';
  entryDate: string;
  currency: string;
  memo: string;
  status: JournalStatus;
  direct: boolean;
  createdBy: string;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionComment: string | null;
  entryId: string | null;
  totalMinor: number;
  createdAt: string;
  lines?: (JournalLineInput & { lineNo: number; debitMinor: number; creditMinor: number })[];
};

export type LedgerEntry = {
  id: string;
  number: string;
  entryDate: string;
  currency: string;
  sourceType: string;
  sourceId: string;
  event: string;
  memo: string | null;
  reversesEntryId: string | null;
  isBackfill: boolean;
  postedBy: string | null;
  approvedBy: string | null;
  createdAt: string;
  totalMinor: number;
  lines?: {
    lineNo: number;
    accountId: string;
    debitMinor: number;
    creditMinor: number;
    partyType: 'customer' | 'supplier' | null;
    partyId: string | null;
    itemId: string | null;
    warehouseId: string | null;
    memo: string | null;
  }[];
};

export type TrialBalanceRow = {
  accountId: string;
  code: string;
  name: string;
  nameAr: string | null;
  kind: AccountKind;
  parentId: string | null;
  isLeaf: boolean;
  currency: string;
  openingMinor: number;
  debitMinor: number;
  creditMinor: number;
  closingMinor: number;
};

/** sql/049 `acc_account_lines`: an opening row, then each line with the running balance. */
export type AccountLine = {
  isOpening: boolean;
  lineId: number | null;
  entryId: string | null;
  entryNumber: string | null;
  entryDate: string;
  sourceType: string | null;
  sourceId: string | null;
  event: string | null;
  memo: string | null;
  /** The sub-account's code when a group account is opened. */
  accountCode: string | null;
  partyType: 'customer' | 'supplier' | null;
  partyId: string | null;
  debitMinor: number;
  creditMinor: number;
  balanceMinor: number;
};

/** Debits equal credits, at least two lines, each line one side above zero. The database checks the same (sql/048). */
export function journalProblem(lines: readonly JournalLineInput[]): 'too_few_lines' | 'bad_line' | 'unbalanced' | null {
  if (lines.length < 2) return 'too_few_lines';
  let dr = 0;
  let cr = 0;
  for (const l of lines) {
    const d = l.debitMinor ?? 0;
    const c = l.creditMinor ?? 0;
    if (!l.accountId || !Number.isInteger(d) || !Number.isInteger(c) || d < 0 || c < 0 || d > 0 === c > 0) return 'bad_line';
    dr += d;
    cr += c;
  }
  return dr === cr ? null : 'unbalanced';
}

// ---------------------------------------------------------------- financial statements (sql/085, FINANCIAL_STATEMENTS_PLAN.md)

export const INCOME_LINES = ['revenue', 'cost_of_sales', 'other_income', 'operating_expenses', 'finance_costs', 'income_tax'] as const;
export const ASSET_LINES = ['non_current_assets', 'inventory', 'receivables', 'cash', 'other_current_assets'] as const;
export const CLAIM_LINES = ['equity', 'non_current_liabilities', 'current_liabilities'] as const;
export const STATEMENT_LINES = [...INCOME_LINES, ...ASSET_LINES, ...CLAIM_LINES] as const;
export type FinancialLine = (typeof STATEMENT_LINES)[number];

/** English labels (the web app translates them). */
export const STATEMENT_LINE_LABELS: Record<FinancialLine, string> = {
  revenue: 'Revenue',
  cost_of_sales: 'Cost of sales',
  other_income: 'Other income',
  operating_expenses: 'Operating expenses',
  finance_costs: 'Finance costs',
  income_tax: 'Income tax',
  non_current_assets: 'Non-current assets',
  inventory: 'Inventory',
  receivables: 'Customers and other receivables',
  cash: 'Cash and cash equivalents',
  other_current_assets: 'Other current assets',
  equity: 'Equity',
  non_current_liabilities: 'Non-current liabilities',
  current_liabilities: 'Current liabilities',
};

/** One account (or, with accountId null, a computed equity row) on a statement, in its natural sign. */
export type StatementRow = {
  line: FinancialLine;
  accountId: string | null;
  code: string | null;
  name: string;
  nameAr: string | null;
  amountMinor: number;
};

export type StatementSection = { line: FinancialLine; rows: StatementRow[]; totalMinor: number };

function sections(rows: StatementRow[], lines: readonly FinancialLine[]): StatementSection[] {
  return lines.map((line) => {
    const mine = rows.filter((r) => r.line === line);
    return { line, rows: mine, totalMinor: mine.reduce((s, r) => s + r.amountMinor, 0) };
  });
}

export type IncomeStatement = {
  sections: StatementSection[];
  grossProfitMinor: number;
  operatingProfitMinor: number;
  profitBeforeTaxMinor: number;
  netProfitMinor: number;
};

/** EAS 1 layout: revenue − cost of sales = gross profit; + other income − operating expenses = operating profit;
 *  − finance costs = profit before tax; − income tax = net profit. */
export function buildIncomeStatement(rows: StatementRow[]): IncomeStatement {
  const s = sections(rows, INCOME_LINES);
  const t = (line: FinancialLine) => s.find((x) => x.line === line)?.totalMinor ?? 0;
  const gross = t('revenue') - t('cost_of_sales');
  const operating = gross + t('other_income') - t('operating_expenses');
  const beforeTax = operating - t('finance_costs');
  return {
    sections: s,
    grossProfitMinor: gross,
    operatingProfitMinor: operating,
    profitBeforeTaxMinor: beforeTax,
    netProfitMinor: beforeTax - t('income_tax'),
  };
}

export type BalanceSheet = {
  assets: StatementSection[];
  claims: StatementSection[];
  totalAssetsMinor: number;
  totalEquityMinor: number;
  totalLiabilitiesMinor: number;
  /** Total assets − (equity + liabilities). Zero when the books balance; any other value is shown, never hidden. */
  differenceMinor: number;
};

export function buildBalanceSheet(rows: StatementRow[]): BalanceSheet {
  const assets = sections(rows, ASSET_LINES);
  const claims = sections(rows, CLAIM_LINES);
  const sum = (xs: StatementSection[]) => xs.reduce((s, x) => s + x.totalMinor, 0);
  const totalAssets = sum(assets);
  const totalEquity = claims.find((x) => x.line === 'equity')?.totalMinor ?? 0;
  const totalLiabilities = sum(claims) - totalEquity;
  return {
    assets,
    claims,
    totalAssetsMinor: totalAssets,
    totalEquityMinor: totalEquity,
    totalLiabilitiesMinor: totalLiabilities,
    differenceMinor: totalAssets - totalEquity - totalLiabilities,
  };
}

// ---------------------------------------------------------------- cash flow and changes in equity (Grant's report list, 3 Dec 2026)
// Both come from two balance sheets: the day before the period and its last day. Nothing new is stored.

/** The day before an ISO date: 2027-03-01 → 2027-02-28. */
export function dayBefore(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

/** One account's movement on a cash flow line: what it added to cash (+) or took from it (−). */
export type CashFlowRow = { accountId: string | null; code: string | null; name: string; nameAr: string | null; amountMinor: number };
export type CashFlowLine = { line: FinancialLine; rows: CashFlowRow[]; totalMinor: number };
export type CashFlow = {
  /** Profit for the period (the change in the profit not yet closed). */
  netProfitMinor: number;
  operating: CashFlowLine[];
  operatingTotalMinor: number;
  investing: CashFlowLine[];
  investingTotalMinor: number;
  financing: CashFlowLine[];
  financingTotalMinor: number;
  netChangeMinor: number;
  openingCashMinor: number;
  closingCashMinor: number;
  /** Opening cash + net change − closing cash. Zero when the books balance; any other value is shown, never hidden. */
  differenceMinor: number;
};

const OPERATING_LINES = ['receivables', 'inventory', 'other_current_assets', 'current_liabilities'] as const;
const rowId = (r: StatementRow) => `${r.line}|${r.accountId ?? r.name}`;

/** Each account's change between the two balance sheets, in its natural sign (closing − opening). */
function changes(opening: StatementRow[], closing: StatementRow[]): StatementRow[] {
  const out = new Map<string, StatementRow>();
  for (const r of closing) out.set(rowId(r), { ...r });
  for (const r of opening) {
    const x = out.get(rowId(r));
    if (x) x.amountMinor -= r.amountMinor;
    else out.set(rowId(r), { ...r, amountMinor: -r.amountMinor });
  }
  return [...out.values()].filter((r) => r.amountMinor !== 0).sort((a, b) => (a.code ?? '~').localeCompare(b.code ?? '~'));
}

const isProfitRow = (r: StatementRow) => r.line === 'equity' && r.accountId === null;

/**
 * The cash flow statement, indirect method (EAS 4): the profit for the period, then what each balance sheet line's change did to
 * cash. More assets took cash (−); more liabilities or equity brought it (+). Operating: receivables, inventory, other current
 * assets and current liabilities. Investing: non-current assets. Financing: non-current liabilities and equity accounts.
 * Non-cash items such as depreciation show where their accounts sit (a statement line); there is no separate add-back yet.
 */
export function buildCashFlow(opening: StatementRow[], closing: StatementRow[]): CashFlow {
  const delta = changes(opening, closing);
  const total = (rows: StatementRow[], line: FinancialLine) => rows.filter((r) => r.line === line).reduce((s, r) => s + r.amountMinor, 0);
  const lineOf = (line: FinancialLine): CashFlowLine => {
    const asset = (ASSET_LINES as readonly string[]).includes(line);
    const rows = delta
      .filter((r) => r.line === line && !isProfitRow(r))
      .map((r) => ({
        accountId: r.accountId,
        code: r.code,
        name: r.name,
        nameAr: r.nameAr,
        amountMinor: asset ? -r.amountMinor : r.amountMinor,
      }));
    return { line, rows, totalMinor: rows.reduce((s, r) => s + r.amountMinor, 0) };
  };
  const sum = (ls: CashFlowLine[]) => ls.reduce((s, l) => s + l.totalMinor, 0);
  const netProfit = delta.filter(isProfitRow).reduce((s, r) => s + r.amountMinor, 0);
  const operating = OPERATING_LINES.map(lineOf);
  const investing = [lineOf('non_current_assets')];
  const financing = [lineOf('non_current_liabilities'), lineOf('equity')];
  const operatingTotal = netProfit + sum(operating);
  const net = operatingTotal + sum(investing) + sum(financing);
  const openingCash = total(opening, 'cash');
  const closingCash = total(closing, 'cash');
  return {
    netProfitMinor: netProfit,
    operating,
    operatingTotalMinor: operatingTotal,
    investing,
    investingTotalMinor: sum(investing),
    financing,
    financingTotalMinor: sum(financing),
    netChangeMinor: net,
    openingCashMinor: openingCash,
    closingCashMinor: closingCash,
    differenceMinor: openingCash + net - closingCash,
  };
}

/** One part of equity: an equity account, or (accountId null) the profit not yet closed into an account. */
export type EquityChangeRow = {
  accountId: string | null;
  code: string | null;
  name: string;
  nameAr: string | null;
  openingMinor: number;
  profitMinor: number;
  otherMinor: number;
  closingMinor: number;
};
export type EquityChanges = { rows: EquityChangeRow[]; total: Omit<EquityChangeRow, 'accountId' | 'code' | 'name' | 'nameAr'> };

/**
 * The statement of changes in equity (EAS 1): each equity account and the profit not yet closed, from the opening to the closing
 * balance. The period's profit is the change in the profit not yet closed; every equity account's change (capital paid in, drawings,
 * reserves) is "other changes". Until year-end closing exists, profit stays in the "not yet closed" part.
 */
export function buildEquityChanges(opening: StatementRow[], closing: StatementRow[]): EquityChanges {
  const eq = (rows: StatementRow[]) => rows.filter((r) => r.line === 'equity');
  const open = eq(opening);
  const close = eq(closing);
  const accounts = new Map<string, EquityChangeRow>();
  const blank = (r: StatementRow): EquityChangeRow => ({
    accountId: r.accountId,
    code: r.code,
    name: r.name,
    nameAr: r.nameAr,
    openingMinor: 0,
    profitMinor: 0,
    otherMinor: 0,
    closingMinor: 0,
  });
  const profit: EquityChangeRow = {
    accountId: null,
    code: null,
    name: 'Profit not yet closed',
    nameAr: 'أرباح لم تُقفل بعد',
    openingMinor: 0,
    profitMinor: 0,
    otherMinor: 0,
    closingMinor: 0,
  };
  for (const r of open) {
    if (r.accountId === null) profit.openingMinor += r.amountMinor;
    else {
      const x = accounts.get(r.accountId) ?? blank(r);
      x.openingMinor += r.amountMinor;
      accounts.set(r.accountId, x);
    }
  }
  for (const r of close) {
    if (r.accountId === null) profit.closingMinor += r.amountMinor;
    else {
      const x = accounts.get(r.accountId) ?? blank(r);
      x.closingMinor += r.amountMinor;
      accounts.set(r.accountId, x);
    }
  }
  for (const x of accounts.values()) x.otherMinor = x.closingMinor - x.openingMinor;
  profit.profitMinor = profit.closingMinor - profit.openingMinor;
  const rows = [...[...accounts.values()].sort((a, b) => (a.code ?? '').localeCompare(b.code ?? '')), profit];
  const add = (k: 'openingMinor' | 'profitMinor' | 'otherMinor' | 'closingMinor') => rows.reduce((s, r) => s + r[k], 0);
  return {
    rows,
    total: {
      openingMinor: add('openingMinor'),
      profitMinor: add('profitMinor'),
      otherMinor: add('otherMinor'),
      closingMinor: add('closingMinor'),
    },
  };
}

// ---------------------------------------------------------------- general journal and general ledger printouts (3 Dec 2026)

/** The books for a period, for printing: every entry with its lines (oldest first), the accounts, and each account's opening balance. */
export type BooksAnswer = {
  currency: string;
  from: string;
  to: string;
  accounts: { id: string; code: string; name: string; nameAr: string | null }[];
  /** Debit minus credit before `from`, per detail account (accounts with no opening balance are left out). */
  openings: { accountId: string; openingMinor: number }[];
  entries: LedgerEntry[];
};

export type LedgerBookLine = {
  entryId: string;
  entryNumber: string;
  lineNo: number;
  entryDate: string;
  memo: string | null;
  debitMinor: number;
  creditMinor: number;
  /** Running balance after this line, debit minus credit. */
  balanceMinor: number;
};
export type LedgerBookAccount = {
  accountId: string;
  code: string;
  name: string;
  nameAr: string | null;
  openingMinor: number;
  debitMinor: number;
  creditMinor: number;
  closingMinor: number;
  lines: LedgerBookLine[];
};

/** The general ledger: each account with an opening balance or lines in the period, in code order, lines oldest first with a running
 *  balance (debit minus credit, as the account lines page). A line's own memo wins over its entry's. */
export function buildGeneralLedger(books: Pick<BooksAnswer, 'accounts' | 'openings' | 'entries'>): LedgerBookAccount[] {
  const out = new Map<string, LedgerBookAccount>();
  const info = new Map(books.accounts.map((a) => [a.id, a]));
  const get = (id: string) => {
    let x = out.get(id);
    if (!x) {
      const a = info.get(id);
      x = {
        accountId: id,
        code: a?.code ?? '',
        name: a?.name ?? id,
        nameAr: a?.nameAr ?? null,
        openingMinor: 0,
        debitMinor: 0,
        creditMinor: 0,
        closingMinor: 0,
        lines: [],
      };
      out.set(id, x);
    }
    return x;
  };
  for (const o of books.openings) if (o.openingMinor) get(o.accountId).openingMinor = o.openingMinor;
  const entries = [...books.entries].sort((a, b) => a.entryDate.localeCompare(b.entryDate) || a.number.localeCompare(b.number));
  for (const e of entries)
    for (const l of e.lines ?? []) {
      const x = get(l.accountId);
      x.debitMinor += l.debitMinor;
      x.creditMinor += l.creditMinor;
      x.lines.push({
        entryId: e.id,
        entryNumber: e.number,
        lineNo: l.lineNo,
        entryDate: e.entryDate,
        memo: l.memo ?? e.memo,
        debitMinor: l.debitMinor,
        creditMinor: l.creditMinor,
        balanceMinor: 0,
      });
    }
  for (const x of out.values()) {
    let run = x.openingMinor;
    for (const l of x.lines) {
      run += l.debitMinor - l.creditMinor;
      l.balanceMinor = run;
    }
    x.closingMinor = run;
  }
  return [...out.values()].sort((a, b) => a.code.localeCompare(b.code));
}

// ---------------------------------------------------------------- comparisons (Grant's report list, report 5, 3 Dec 2026)

const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const utc = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return { y, m, d };
};
const monthEnd = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** The period just before this one, of the same length: whole months give the months before (March 2027 → February 2027, Q2 → Q1);
 *  any other period gives the same number of days just before it. */
export function previousPeriod(from: string, to: string): { from: string; to: string } {
  const f = utc(from);
  const t = utc(to);
  if (f.d === 1 && t.d === monthEnd(t.y, t.m)) {
    const months = (t.y - f.y) * 12 + (t.m - f.m) + 1;
    const start = new Date(Date.UTC(f.y, f.m - 1 - months, 1));
    return { from: isoDay(start), to: dayBefore(from) };
  }
  const days = Math.round((Date.UTC(t.y, t.m - 1, t.d) - Date.UTC(f.y, f.m - 1, f.d)) / 86_400_000) + 1;
  return { from: isoDay(new Date(Date.UTC(f.y, f.m - 1, f.d - days))), to: dayBefore(from) };
}

/** The change from `prior` to `now` as a percentage of `prior`, rounded to one decimal; null when there is nothing to compare with. */
export function changePercent(now: number, prior: number): number | null {
  if (!prior) return null;
  return Math.round(((now - prior) / Math.abs(prior)) * 1000) / 10;
}

/** The twelve months of a year: [{ month: '2027-01', from: '2027-01-01', to: '2027-01-31' }, ...]. */
export function monthsOfYear(year: number): { month: string; from: string; to: string }[] {
  return Array.from({ length: 12 }, (_, i) => {
    const m = String(i + 1).padStart(2, '0');
    return { month: `${year}-${m}`, from: `${year}-${m}-01`, to: `${year}-${m}-${String(monthEnd(year, i + 1)).padStart(2, '0')}` };
  });
}

/** The same day one year earlier (the comparison default), clamped at month end: 2028-02-29 → 2027-02-28. */
export function sameDateLastYear(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const last = new Date(Date.UTC(y - 1, m, 0)).getUTCDate();
  return `${y - 1}-${String(m).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}
