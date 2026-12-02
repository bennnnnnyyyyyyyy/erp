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

/** The same day one year earlier (the comparison default), clamped at month end: 2028-02-29 → 2027-02-28. */
export function sameDateLastYear(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const last = new Date(Date.UTC(y - 1, m, 0)).getUTCDate();
  return `${y - 1}-${String(m).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}
