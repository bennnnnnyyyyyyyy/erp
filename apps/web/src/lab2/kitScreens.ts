import type { Lab2Screen } from './parts';

// Lab 2 screens for the pages built with the page kits (modules/kit; Ben via erp-master, 30 Nov 2026: every page gets 5+ versions).
// Each page is its own screen (its own pick, comments, mixes and tweaks); the versions and part names are those of its kit.
// Order = the walk order Ben asked for: Sales, Purchasing, Inventory, Money, Accounting, Reports, Settings, People, the rest.

const LIST_VERSIONS = [
  { value: 'A', label: 'A: Dynamics list with a details pane' },
  { value: 'B', label: 'B: List and details side by side' },
  { value: 'C', label: 'C: Grouped' },
  { value: 'D', label: 'D: Cards' },
  { value: 'E', label: 'E: Dense grid with column filters' },
];
const LIST_PART_LABELS: { id: string; label: string }[] = [
  { id: 'title', label: 'Title' },
  { id: 'actions', label: 'Action bar' },
  { id: 'search', label: 'Search box' },
  { id: 'filters', label: 'Filter tabs' },
  { id: 'sample', label: 'Sample rows note' },
  { id: 'details', label: 'Details pane' },
  { id: 'table', label: 'The table' },
  { id: 'list', label: 'The list' },
  { id: 'groups', label: 'Groups' },
  { id: 'cards', label: 'Cards' },
  { id: 'colfilters', label: 'Column filters' },
  { id: 'totals', label: 'Totals line' },
];
const DOC_VERSIONS = [
  { value: 'A', label: 'A: Dynamics document with a details pane' },
  { value: 'B', label: 'B: Paper' },
  { value: 'C', label: 'C: Next step first' },
  { value: 'D', label: 'D: Timeline' },
  { value: 'E', label: 'E: Tabs under a fixed header' },
];
const DOC_PART_LABELS: { id: string; label: string }[] = [
  { id: 'back', label: 'Back link' },
  { id: 'title', label: 'Title' },
  { id: 'actions', label: 'Action bar' },
  { id: 'sample', label: 'Sample rows note' },
  { id: 'fields', label: 'General fields' },
  { id: 'lines', label: 'Lines' },
  { id: 'totals', label: 'Key figures' },
  { id: 'history', label: 'What happened' },
  { id: 'paper', label: 'Paper' },
  { id: 'path', label: 'Status path' },
  { id: 'next', label: 'Next step' },
  { id: 'details', label: 'Details pane' },
  { id: 'header', label: 'Fixed header' },
  { id: 'tabs', label: 'Tabs' },
];
/** A regular expression that matches the text exactly. */
const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const REPORT_VERSIONS = [
  { value: 'A', label: 'A: Dynamics report, folding groups' },
  { value: 'B', label: 'B: Read first' },
  { value: 'C', label: 'C: Chart first' },
  { value: 'D', label: 'D: Shares of the total' },
  { value: 'E', label: 'E: Paper report' },
];
const REPORT_PART_LABELS: { id: string; label: string }[] = [
  { id: 'title', label: 'Title' }, { id: 'period', label: 'Period and buttons' }, { id: 'figures', label: 'Figures strip' },
  { id: 'sample', label: 'Sample rows note' }, { id: 'groups', label: 'Groups' }, { id: 'read', label: 'The plain sentences' },
  { id: 'table', label: 'The table' }, { id: 'chart', label: 'Chart' }, { id: 'shares', label: 'Shares' }, { id: 'paper', label: 'Paper' },
];
const exact = (...paths: string[]) => new RegExp(`^(${paths.map(esc).join('|')})/?$`);

/** A list page in the list kit. */
function list(key: string, label: string, open: string, ...also: string[]): Lab2Screen {
  return { key, label, question: `kit-${key}`, open, match: exact(open, ...also), versions: LIST_VERSIONS, files: ['modules/kit/ListKit.tsx'], parts: LIST_PART_LABELS };
}

/** A page showing one document or record, opened at a sample record (`open`); `base` is the page's address before the id. */
function doc(key: string, label: string, base: string, open: string): Lab2Screen {
  const b = esc(base);
  return { key, label, question: `kit-${key}`, open, match: new RegExp(`^${b}/(?!new$)[^/]+/?$`), versions: DOC_VERSIONS, files: ['modules/kit/DocKit.tsx'], parts: DOC_PART_LABELS };
}

const FORM_VERSIONS = [
  { value: 'A', label: 'A: Grouped list' },
  { value: 'B', label: 'B: Two panes' },
  { value: 'C', label: 'C: Search first' },
  { value: 'D', label: 'D: Tabs by section' },
  { value: 'E', label: 'E: One question at a time' },
];
const FORM_PART_LABELS: { id: string; label: string }[] = [
  { id: 'title', label: 'Title' }, { id: 'sample', label: 'Sample values note' }, { id: 'fields', label: 'The fields' },
  { id: 'nav', label: 'Sections' }, { id: 'search', label: 'Search box' }, { id: 'save', label: 'Save bar' },
];
/** A settings page or form in the form kit. */
function form(key: string, label: string, open: string): Lab2Screen {
  return { key, label, question: `kit-${key}`, open, match: exact(open), versions: FORM_VERSIONS, files: ['modules/kit/FormKit.tsx'], parts: FORM_PART_LABELS };
}
/** A report page in the report kit. */
function report(key: string, label: string, open: string): Lab2Screen {
  return { key, label, question: `kit-${key}`, open, match: exact(open), versions: REPORT_VERSIONS, files: ['modules/kit/ReportKit.tsx'], parts: REPORT_PART_LABELS };
}

/** Kit screens whose picked version is built as a real page (real hooks and actions), so bellvox-app shows it on live data. Every other
 *  kit screen is in the sample build only: a pick there goes to the build queue (.temp/app-build-queue.md, written by the Lab release). */
export const KIT_LIVE: string[] = [];

export const KIT_SCREENS: Lab2Screen[] = [
  // Sales
  list('customers', 'Customers (Sell)', '/sales/customers'),
  list('salesinvoices', 'Sales invoices (Sell)', '/sales/invoices'),
  list('prices', 'Prices (Sell)', '/sales/prices'),
  list('onlineorders', 'Online orders (Sell)', '/sales/online-orders'),
  doc('salesinvoice', 'Sales invoice (Sell)', '/sales/invoices', '/sales/invoices/si1'),
  doc('printsend', 'Print or send (Sell)', '/sales/print/invoice', '/sales/print/invoice/si1'),
  // Purchasing
  list('purchaseorders', 'Purchase orders (Buy)', '/purchasing', '/purchasing/orders'),
  doc('purchaseorder', 'Purchase order (Buy)', '/purchasing/orders', '/purchasing/orders/po1'),
  list('suppliers', 'Suppliers (Buy)', '/purchasing/suppliers'),
  list('purchaseinvoices', 'Purchase invoices (Buy)', '/purchasing/invoices'),
  doc('purchaseinvoice', 'Purchase invoice (Buy)', '/purchasing/invoices', '/purchasing/invoices/pi1'),
  // Inventory
  list('stockonhand', 'Stock on hand (Stock)', '/inventory/stock'),
  doc('item', 'Item (Stock)', '/inventory/items', '/inventory/items/i1'),
  list('restock', 'Items to restock (Stock)', '/inventory/restock'),
  list('requests', 'Requests (Stock)', '/inventory/requests'),
  doc('request', 'Stock request (Stock)', '/inventory/requests', '/inventory/requests/r1'),
  list('transfers', 'Transfers (Stock)', '/inventory/transfers'),
  doc('transfer', 'Transfer (Stock)', '/inventory/transfers', '/inventory/transfers/t1'),
  list('counts', 'Counts (Stock)', '/inventory/counts'),
  doc('count', 'Stock count (Stock)', '/inventory/counts', '/inventory/counts/k1'),
  list('adjustments', 'Adjustments (Stock)', '/inventory/adjustments'),
  list('reorderlevels', 'Reorder levels (Stock)', '/inventory/reorder-levels'),
  list('itemgroups', 'Item groups (Stock)', '/inventory/item-groups'),
  list('batches', 'Batches and expiry (Stock)', '/inventory/batches'),
  list('ledger', 'Stock ledger (Stock)', '/inventory/ledger'),
  report('invoverview', 'Stock overview (Stock)', '/inventory'),
  report('stockforecast', 'Stock forecast (Stock)', '/inventory/forecast'),
  form('receive', 'Receive goods (Stock)', '/inventory/receive'),
  form('newtransfer', 'Move between warehouses (Stock)', '/inventory/transfers/new'),
  form('countstock', 'Count stock (Stock)', '/inventory/count'),
  form('invsettings', 'Inventory settings (Stock)', '/inventory/settings'),
  form('approvalpolicies', 'Approval policies (Stock)', '/inventory/approval-policies'),
  // Money
  list('expenses', 'Expenses (Money)', '/finance'),
  doc('expense', 'Expense (Money)', '/finance/expenses', '/finance/expenses/e2'),
  list('payments', 'Payments (Money)', '/finance/payments'),
  doc('payment', 'Payment (Money)', '/finance/payments', '/finance/payments/p1'),
  list('treasury', 'Cash and banks (Money)', '/treasury'),
  doc('treasuryaccount', 'Treasury account (Money)', '/treasury/accounts', '/treasury/accounts/ta1'),
  list('treasurytransfers', 'Transfers between accounts (Money)', '/treasury/transfers'),
  list('statements', 'Bank statements (Money)', '/treasury/statements'),
  doc('statement', 'Bank statement (Money)', '/treasury/statements', '/treasury/statements/bs1'),
  report('profitloss', 'Profit and loss (Money)', '/finance/overview'),
  report('statementofaccount', 'Statement of account (Money)', '/finance/statements'),
  report('moneyowed', 'Money owed (Money)', '/finance/owed'),
  report('productsales', 'Sales by product (Money)', '/finance/product-sales'),
  // Accounting
  list('entries', 'Journal (Accounting)', '/accounting/entries'),
  doc('entry', 'Journal entry, posted (Accounting)', '/accounting/entries', '/accounting/entries/je1'),
  list('journals', 'Manual journals (Accounting)', '/accounting/journals'),
  doc('journaldoc', 'Manual journal (Accounting)', '/accounting/journals', '/accounting/journals/mj1'),
  list('accounts', 'Chart of accounts (Accounting)', '/accounting/accounts'),
  doc('account', 'Account (Accounting)', '/accounting/accounts', '/accounting/accounts/1101'),
  report('incomestatement', 'Income statement (Accounting)', '/accounting/income-statement'),
  report('balancesheet', 'Balance sheet (Accounting)', '/accounting/balance-sheet'),
  report('stockvalue', 'Stock value (Accounting)', '/accounting/stock-value'),
  form('acctsetup', 'Accounting setup (Accounting)', '/accounting/setup'),
  // Reports
  list('schedules', 'Scheduled reports (Reports)', '/reports/schedules'),
  list('alerts', 'Alert rules (Reports)', '/alerts'),
  // Settings
  list('users', 'Users (Settings)', '/settings/users'),
  list('branches', 'Branches (Settings)', '/settings/branches'),
  list('apps', 'Apps (Settings)', '/settings/apps'),
  list('audit', 'Audit log (Settings)', '/settings/audit'),
  form('general', 'General (Settings)', '/settings'),
  form('mysettings', 'My settings (Settings)', '/settings/me'),
  form('licence', 'Licence (Settings)', '/settings/licence'),
  form('integrations', 'Integrations (Settings)', '/settings/integrations'),
  form('docsettings', 'Invoices and documents (Settings)', '/settings/documents'),
  form('einvoicing', 'E-invoicing (Settings)', '/settings/einvoicing'),
  form('import', 'Import from a file (Settings)', '/settings/import'),
  // People and approvals
  list('people', 'People (People)', '/hr'),
  list('tasks', 'Tasks (People)', '/tasks'),
  doc('task', 'Task (People)', '/tasks', '/tasks/tk1'),
  list('notifications', 'Notifications (People)', '/messaging'),
  list('outbox', 'Message outbox (People)', '/messaging/outbox'),
  form('connectphone', 'Connect WhatsApp and Telegram (People)', '/messaging/whatsapp'),
  // The rest
  list('tutorial', 'Tutorial (Set up)', '/start'),
  form('setupwizard', 'Set up your company (Set up)', '/start/setup'),
  list('guide', 'Guide (Help)', '/guide'),
];
