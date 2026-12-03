import { lazy, type ComponentType } from 'react';
import { hasPermission, type SessionInfo } from '@erp/shared';
import { demoMode } from '../lib/demo';
import { newUi } from '../lib/uiMode';

// Each screen file is its own chunk, fetched the first time one of its pages is opened (system audit 2026-11-03, finding 11:
// the app shipped as a single 627 kB file). The Shell shows the loading skeleton while a chunk arrives.
const SCREEN_LOADERS: (() => Promise<unknown>)[] = [];
function lazyNamed<M, K extends keyof M>(load: () => Promise<M>, name: K): ComponentType {
  SCREEN_LOADERS.push(load);
  return lazy(() => load().then((m) => ({ default: m[name] as unknown as ComponentType })));
}
const AppsSettings = lazyNamed(() => import('./core/settings/AppsSettings'), 'AppsSettings');
const AuditLog = lazyNamed(() => import('./core/settings/AuditLog'), 'AuditLog');
const GeneralSettings = lazyNamed(() => import('./core/settings/GeneralSettings'), 'GeneralSettings');
const LicenceSettings = lazyNamed(() => import('./core/settings/LicenceSettings'), 'LicenceSettings');
const UsersSettings = lazyNamed(() => import('./core/settings/UsersSettings'), 'UsersSettings');
const MySettings = lazyNamed(() => import('./core/settings/MySettings'), 'MySettings');
const BatchesPage = lazyNamed(() => import('./inventory/Batches'), 'BatchesPage');
const ForecastPage = lazyNamed(() => import('./inventory/Forecast'), 'ForecastPage');
const GuidePage = lazyNamed(() => import('./help/Guide'), 'GuidePage');
const NewTransfer = lazyNamed(() => import('./inventory/Transfers'), 'NewTransfer');
const TransferPage = lazyNamed(() => import('./inventory/Transfers'), 'TransferPage');
const TransfersList = lazyNamed(() => import('./inventory/Transfers'), 'TransfersList');
const CountsList = lazyNamed(() => import('./inventory/Counts'), 'CountsList');
const CountPage = lazyNamed(() => import('./inventory/Counts'), 'CountPage');
const ReceiveGoods = lazyNamed(() => import('./inventory/ReceiveGoods'), 'ReceiveGoods');
const CountStock = lazyNamed(() => import('./inventory/CountStock'), 'CountStock');
const ItemGroupsPage = lazyNamed(() => import('./inventory/ItemGroups'), 'ItemGroupsPage');
const InventorySettingsPage = lazyNamed(() => import('./inventory/ItemGroups'), 'InventorySettingsPage');
const ItemPage = lazyNamed(() => import('./inventory/ItemPage'), 'ItemPage');
const InventoryOverview = lazyNamed(() => import('./inventory/Overview'), 'InventoryOverview');
const AdjustmentsPage = lazyNamed(() => import('./inventory/Inventory'), 'AdjustmentsPage');
const ApprovalPoliciesPage = lazyNamed(() => import('./inventory/Inventory'), 'ApprovalPoliciesPage');
const LedgerPage = lazyNamed(() => import('./inventory/Inventory'), 'LedgerPage');
const NewRequest = lazyNamed(() => import('./inventory/Inventory'), 'NewRequest');
const ReorderLevelsPage = lazyNamed(() => import('./inventory/Inventory'), 'ReorderLevelsPage');
const RequestPage = lazyNamed(() => import('./inventory/Inventory'), 'RequestPage');
const RequestsList = lazyNamed(() => import('./inventory/Inventory'), 'RequestsList');
const StockPage = lazyNamed(() => import('./inventory/Inventory'), 'StockPage');
const RestockPage = lazyNamed(() => import('./inventory/RestockPage'), 'RestockPage');
const NewPurchaseOrder = lazyNamed(() => import('./purchasing/PurchasingDemo'), 'NewPurchaseOrder');
const PurchaseOrderPage = lazyNamed(() => import('./purchasing/PurchasingDemo'), 'PurchaseOrderPage');
const PurchaseOrders = lazyNamed(() => import('./purchasing/PurchasingDemo'), 'PurchaseOrders');
const Suppliers = lazyNamed(() => import('./purchasing/PurchasingDemo'), 'Suppliers');
const SupplierInvoicePage = lazyNamed(() => import('./purchasing/SupplierInvoices'), 'SupplierInvoicePage');
const SupplierInvoices = lazyNamed(() => import('./purchasing/SupplierInvoices'), 'SupplierInvoices');
const NotificationsPage = lazyNamed(() => import('./messaging/Messaging'), 'NotificationsPage');
const OutboxPage = lazyNamed(() => import('./messaging/Messaging'), 'OutboxPage');
const ConnectPhonePage = lazyNamed(() => import('./messaging/ConnectPhone'), 'ConnectPhonePage');
const TaskPage = lazyNamed(() => import('./tasks/Tasks'), 'TaskPage');
const TasksPage = lazyNamed(() => import('./tasks/Tasks'), 'TasksPage');
const Customers = lazyNamed(() => import('./sales/SalesDemo'), 'Customers');
const NewSalesOrder = lazyNamed(() => import('./sales/SalesDemo'), 'NewSalesOrder');
const SalesOrderPage = lazyNamed(() => import('./sales/SalesDemo'), 'SalesOrderPage');
const SalesOrders = lazyNamed(() => import('./sales/SalesDemo'), 'SalesOrders');
// New UI screens (lib/uiMode.ts). Lazy, so the old UI never loads them. Their versions are decided by Ben and Grant (Design Lab).
const SalesOrdersNew = lazyNamed(() => import('./sales/SalesNew'), 'SalesOrdersNew');
const SalesOrderNew = lazyNamed(() => import('./sales/SalesNew'), 'SalesOrderNew');
const CustomerNew = lazyNamed(() => import('./sales/SalesNew'), 'CustomerNew');
const ApprovalsNew = lazyNamed(() => import('./inventory/ApprovalsNew'), 'ApprovalsNew');
const StockReportNew = lazyNamed(() => import('./inventory/StockReportNew'), 'StockReportNew');
const SettingsNew = lazyNamed(() => import('./core/SettingsNew'), 'SettingsNew');
const EmptyStartPreview = lazyNamed(() => import('../components/EmptyStart'), 'EmptyStartPreview');
// Dev server and Design Lab previews only: the empty start of a list, to compare its versions (the demo always has data).
const EMPTY_PREVIEW: AppPage[] = import.meta.env.DEV || import.meta.env.VITE_DESIGN_LAB === '1' || import.meta.env.VITE_LAB2 === '1'
  ? [{ path: '/empty-preview', label: 'Sales orders', component: EmptyStartPreview, nav: false, parent: '', newOnly: true }] : [];
const OnlineOrders = lazyNamed(() => import('./sales/OnlineOrders'), 'OnlineOrders');
const CustomerInvoicePage = lazyNamed(() => import('./sales/CustomerInvoices'), 'CustomerInvoicePage');
const CustomerInvoices = lazyNamed(() => import('./sales/CustomerInvoices'), 'CustomerInvoices');
const InvoicePrintPage = lazyNamed(() => import('./sales/print/InvoicePrintPage'), 'InvoicePrintPage');
const DocumentSettings = lazyNamed(() => import('./core/settings/DocumentSettings'), 'DocumentSettings');
const PricesPage = lazyNamed(() => import('./sales/Prices'), 'PricesPage');
// New UI: pages built with the page kits (modules/kit; every page in 5+ versions in Design Lab 2, 1 Dec 2026).
/** Page-kit screens (every page in versions, Design Lab 2) are only in the sample build for now: their next-step buttons are links or
 *  hints, not the real actions. A real build (the live new UI on bellvox-app) shows the working page for them inside the new frame,
 *  until Ben picks a kit version and its actions are wired (1 Dec 2026). */
const kitOnly = <C,>(c: C): C | undefined => (demoMode ? c : undefined);
const CustomersNew = kitOnly(lazyNamed(() => import('./kit/pagesSales'), 'CustomersNew'));
const SalesInvoicesNew = kitOnly(lazyNamed(() => import('./kit/pagesSales'), 'SalesInvoicesNew'));
const PricesNew = kitOnly(lazyNamed(() => import('./kit/pagesSales'), 'PricesNew'));
const OnlineOrdersNew = kitOnly(lazyNamed(() => import('./kit/pagesSales'), 'OnlineOrdersNew'));
const SalesInvoiceNew = kitOnly(lazyNamed(() => import('./kit/pagesSales'), 'SalesInvoiceNew'));
const PurchaseOrdersNew = kitOnly(lazyNamed(() => import('./kit/pagesPurchasing'), 'PurchaseOrdersNew'));
const SuppliersNew = kitOnly(lazyNamed(() => import('./kit/pagesPurchasing'), 'SuppliersNew'));
const PurchaseInvoicesNew = kitOnly(lazyNamed(() => import('./kit/pagesPurchasing'), 'PurchaseInvoicesNew'));
const PurchaseOrderDocNew = kitOnly(lazyNamed(() => import('./kit/pagesPurchasing'), 'PurchaseOrderDocNew'));
const PurchaseInvoiceDocNew = kitOnly(lazyNamed(() => import('./kit/pagesPurchasing'), 'PurchaseInvoiceDocNew'));
const StockOnHandNew = kitOnly(lazyNamed(() => import('./kit/pagesInventory'), 'StockOnHandNew'));
const RestockNew = kitOnly(lazyNamed(() => import('./kit/pagesInventory'), 'RestockNew'));
const ReorderLevelsNew = kitOnly(lazyNamed(() => import('./kit/pagesInventory'), 'ReorderLevelsNew'));
const RequestsNew = kitOnly(lazyNamed(() => import('./kit/pagesInventory'), 'RequestsNew'));
const RequestDocNew = kitOnly(lazyNamed(() => import('./kit/pagesInventory'), 'RequestDocNew'));
const TransfersNew = kitOnly(lazyNamed(() => import('./kit/pagesInventory'), 'TransfersNew'));
const TransferDocNew = kitOnly(lazyNamed(() => import('./kit/pagesInventory'), 'TransferDocNew'));
const CountsNew = kitOnly(lazyNamed(() => import('./kit/pagesInventory'), 'CountsNew'));
const CountDocNew = kitOnly(lazyNamed(() => import('./kit/pagesInventory'), 'CountDocNew'));
const AdjustmentsNew = kitOnly(lazyNamed(() => import('./kit/pagesInventory'), 'AdjustmentsNew'));
const ItemGroupsNew = kitOnly(lazyNamed(() => import('./kit/pagesInventory'), 'ItemGroupsNew'));
const BatchesNew = kitOnly(lazyNamed(() => import('./kit/pagesInventory'), 'BatchesNew'));
const LedgerNew = kitOnly(lazyNamed(() => import('./kit/pagesInventory'), 'LedgerNew'));
const ItemDocNew = kitOnly(lazyNamed(() => import('./kit/pagesInventory'), 'ItemDocNew'));
const ExpensesNew = kitOnly(lazyNamed(() => import('./kit/pagesMoney'), 'ExpensesNew'));
const ExpenseDocNew = kitOnly(lazyNamed(() => import('./kit/pagesMoney'), 'ExpenseDocNew'));
const PaymentsNew = kitOnly(lazyNamed(() => import('./kit/pagesMoney'), 'PaymentsNew'));
const PaymentDocNew = kitOnly(lazyNamed(() => import('./kit/pagesMoney'), 'PaymentDocNew'));
const TreasuryNew = kitOnly(lazyNamed(() => import('./kit/pagesMoney'), 'TreasuryNew'));
const TreasuryAccountDocNew = kitOnly(lazyNamed(() => import('./kit/pagesMoney'), 'TreasuryAccountDocNew'));
const TreasuryTransfersNew = kitOnly(lazyNamed(() => import('./kit/pagesMoney'), 'TreasuryTransfersNew'));
const StatementsNew = kitOnly(lazyNamed(() => import('./kit/pagesMoney'), 'StatementsNew'));
const StatementDocNew = kitOnly(lazyNamed(() => import('./kit/pagesMoney'), 'StatementDocNew'));
const EntriesNew = kitOnly(lazyNamed(() => import('./kit/pagesAccounting'), 'EntriesNew'));
const EntryDocNew = kitOnly(lazyNamed(() => import('./kit/pagesAccounting'), 'EntryDocNew'));
const JournalsNew = kitOnly(lazyNamed(() => import('./kit/pagesAccounting'), 'JournalsNew'));
const JournalDocNew = kitOnly(lazyNamed(() => import('./kit/pagesAccounting'), 'JournalDocNew'));
const AccountsNew = kitOnly(lazyNamed(() => import('./kit/pagesAccounting'), 'AccountsNew'));
const AccountDocNew = kitOnly(lazyNamed(() => import('./kit/pagesAccounting'), 'AccountDocNew'));
const SchedulesNew = kitOnly(lazyNamed(() => import('./kit/pagesCore'), 'SchedulesNew'));
const AlertsNew = kitOnly(lazyNamed(() => import('./kit/pagesCore'), 'AlertsNew'));
const UsersNew = kitOnly(lazyNamed(() => import('./kit/pagesCore'), 'UsersNew'));
const BranchesNew = kitOnly(lazyNamed(() => import('./kit/pagesCore'), 'BranchesNew'));
const AppsNew = kitOnly(lazyNamed(() => import('./kit/pagesCore'), 'AppsNew'));
const AuditNew = kitOnly(lazyNamed(() => import('./kit/pagesCore'), 'AuditNew'));
const PeopleNew = kitOnly(lazyNamed(() => import('./kit/pagesCore'), 'PeopleNew'));
const TasksNew = kitOnly(lazyNamed(() => import('./kit/pagesCore'), 'TasksNew'));
const TaskDocNew = kitOnly(lazyNamed(() => import('./kit/pagesCore'), 'TaskDocNew'));
const NotificationsNew = kitOnly(lazyNamed(() => import('./kit/pagesCore'), 'NotificationsNew'));
const OutboxNew = kitOnly(lazyNamed(() => import('./kit/pagesCore'), 'OutboxNew'));
const IncomeStatementNew = kitOnly(lazyNamed(() => import('./kit/pagesReports'), 'IncomeStatementNew'));
const ProfitLossNew = kitOnly(lazyNamed(() => import('./kit/pagesReports'), 'ProfitLossNew'));
const BalanceSheetNew = kitOnly(lazyNamed(() => import('./kit/pagesReports'), 'BalanceSheetNew'));
const MoneyOwedNew = kitOnly(lazyNamed(() => import('./kit/pagesReports'), 'MoneyOwedNew'));
const StatementOfAccountNew = kitOnly(lazyNamed(() => import('./kit/pagesReports'), 'StatementOfAccountNew'));
const ProductSalesNew = kitOnly(lazyNamed(() => import('./kit/pagesReports'), 'ProductSalesNew'));
const StockValueNew = kitOnly(lazyNamed(() => import('./kit/pagesReports'), 'StockValueNew'));
const StockForecastNew = kitOnly(lazyNamed(() => import('./kit/pagesReports'), 'StockForecastNew'));
const InventoryOverviewNew = kitOnly(lazyNamed(() => import('./kit/pagesReports'), 'InventoryOverviewNew'));
const GeneralSettingsNew = kitOnly(lazyNamed(() => import('./kit/pagesForms'), 'GeneralSettingsNew'));
const MySettingsNew = kitOnly(lazyNamed(() => import('./kit/pagesForms'), 'MySettingsNew'));
const LicenceNew = kitOnly(lazyNamed(() => import('./kit/pagesForms'), 'LicenceNew'));
const IntegrationsNew = kitOnly(lazyNamed(() => import('./kit/pagesForms'), 'IntegrationsNew'));
const DocumentSettingsNew = kitOnly(lazyNamed(() => import('./kit/pagesForms'), 'DocumentSettingsNew'));
const EInvoicingNew = kitOnly(lazyNamed(() => import('./kit/pagesForms'), 'EInvoicingNew'));
const InventorySettingsNew = kitOnly(lazyNamed(() => import('./kit/pagesForms'), 'InventorySettingsNew'));
const ApprovalPoliciesNew = kitOnly(lazyNamed(() => import('./kit/pagesForms'), 'ApprovalPoliciesNew'));
const AccountingSetupNew = kitOnly(lazyNamed(() => import('./kit/pagesForms'), 'AccountingSetupNew'));
const ConnectPhoneNew = kitOnly(lazyNamed(() => import('./kit/pagesForms'), 'ConnectPhoneNew'));
const ReceiveGoodsNew = kitOnly(lazyNamed(() => import('./kit/pagesForms'), 'ReceiveGoodsNew'));
const NewTransferNew = kitOnly(lazyNamed(() => import('./kit/pagesForms'), 'NewTransferNew'));
const CountStockNew = kitOnly(lazyNamed(() => import('./kit/pagesForms'), 'CountStockNew'));
const ImportNew = kitOnly(lazyNamed(() => import('./kit/pagesForms'), 'ImportNew'));
const SetupWizardNew = kitOnly(lazyNamed(() => import('./kit/pagesForms'), 'SetupWizardNew'));
const TutorialNew = kitOnly(lazyNamed(() => import('./kit/pagesGuides'), 'TutorialNew'));
const GuideNew = kitOnly(lazyNamed(() => import('./kit/pagesGuides'), 'GuideNew'));
const PrintSendNew = kitOnly(lazyNamed(() => import('./kit/pagesSales'), 'PrintSendNew'));
/** An app the old sample build hides: in the new UI's sample build (Design Lab 2) it shows only its page-kit screens. */
const labApp = (app: AppDef): AppDef[] =>
  !demoMode ? [app] : newUi ? [{ ...app, visible: undefined, pages: app.pages.filter((p) => p.newComponent).map((p) => ({ ...p, newOnly: true })) }] : [];
/** Pages the old sample build hides (no sample data). In the new UI's sample build (Design Lab 2) a page that has a page-kit screen is
 *  shown, new UI only, with the kit's own sample rows; the old UI's sample build is unchanged. */
const demoLab = <P extends { newComponent?: ComponentType; newOnly?: boolean }>(pages: P[]): P[] =>
  !demoMode ? pages : newUi ? pages.filter((p) => p.newComponent).map((p) => ({ ...p, newOnly: true })) : [];
const ExpensesPage = lazyNamed(() => import('./finance/Finance'), 'ExpensesPage');
const PaymentsPage = lazyNamed(() => import('./finance/Finance'), 'PaymentsPage');
const MoneyOwedPage = lazyNamed(() => import('./finance/HomeDetail'), 'MoneyOwedPage');
const ProductSalesPage = lazyNamed(() => import('./finance/HomeDetail'), 'ProductSalesPage');
const ExpensePage = lazyNamed(() => import('./finance/FinanceRecords'), 'ExpensePage');
const PaymentPage = lazyNamed(() => import('./finance/FinanceRecords'), 'PaymentPage');
const AlertsPage = lazyNamed(() => import('./alerts/Alerts'), 'AlertsPage');
const GettingStartedPage = lazyNamed(() => import('./help/GettingStarted'), 'GettingStartedPage');
const OnboardingPage = lazyNamed(() => import('./help/Onboarding'), 'OnboardingPage');
const ProfitOverviewPage = lazyNamed(() => import('./finance/ProfitOverview'), 'ProfitOverviewPage');
const TreasuryPage = lazyNamed(() => import('./treasury/Treasury'), 'TreasuryPage');
const TreasuryAccountPage = lazyNamed(() => import('./treasury/Treasury'), 'TreasuryAccountPage');
const TransfersPage = lazyNamed(() => import('./treasury/Treasury'), 'TransfersPage');
const BankStatementsPage = lazyNamed(() => import('./treasury/Statements'), 'BankStatementsPage');
const BankStatementPage = lazyNamed(() => import('./treasury/Statements'), 'BankStatementPage');
const StatementsPage = lazyNamed(() => import('./finance/Statements'), 'StatementsPage');
const VatSummaryPage = lazyNamed(() => import('./finance/VatSummary'), 'VatSummaryPage');
const WhtPage = lazyNamed(() => import('./finance/Wht'), 'WhtPage');
const AgeingPage = lazyNamed(() => import('./finance/Ageing'), 'AgeingPage');
const GrossMarginPage = lazyNamed(() => import('./finance/GrossMargin'), 'GrossMarginPage');
const ImportFromFile = lazyNamed(() => import('./core/settings/ImportFromFile'), 'ImportFromFile');
const PeoplePage = lazyNamed(() => import('./hr/People'), 'PeoplePage');
const ReportLibraryPage = lazyNamed(() => import('./reports/Library'), 'ReportLibraryPage');
const ReportBuilderPage = lazyNamed(() => import('./reports/Builder'), 'ReportBuilderPage');
const SalesForecastPage = lazyNamed(() => import('./reports/SalesForecast'), 'SalesForecastPage');
const ReportSchedulesPage = lazyNamed(() => import('./reports/Schedules'), 'ReportSchedulesPage');
const PhoneScanPage = lazyNamed(() => import('../components/PhoneScanner'), 'PhoneScanPage');
const IntegrationsSettings = lazyNamed(() => import('./core/settings/IntegrationsSettings'), 'IntegrationsSettings');
const BranchesSettings = lazyNamed(() => import('./core/settings/BranchesSettings'), 'BranchesSettings');
const EInvoicingSettings = lazyNamed(() => import('./core/settings/EInvoicingSettings'), 'EInvoicingSettings');
const AccountingSetupPage = lazyNamed(() => import('./accounting/SetupGuide'), 'AccountingSetupPage');
const StockValuePage = lazyNamed(() => import('./accounting/Setup'), 'StockValuePage');
const ChartPage = lazyNamed(() => import('./accounting/Setup'), 'ChartPage');
const EntriesPage = lazyNamed(() => import('./accounting/Ledger'), 'EntriesPage');
const EntryPage = lazyNamed(() => import('./accounting/Ledger'), 'EntryPage');
const JournalsPage = lazyNamed(() => import('./accounting/Ledger'), 'JournalsPage');
const JournalEditPage = lazyNamed(() => import('./accounting/Ledger'), 'JournalEditPage');
const JournalPage = lazyNamed(() => import('./accounting/Ledger'), 'JournalPage');
const TrialBalancePage = lazyNamed(() => import('./accounting/Ledger'), 'TrialBalancePage');
// New UI, Grant's accounting screens (24 Nov 2026): versions for Grant to sign off (lib/designLab.ts 'journal', 'tb', 'vatmonth').
const TrialBalanceNew = lazyNamed(() => import('./accounting/TrialBalanceNew'), 'TrialBalanceNew');
const JournalFormNew = lazyNamed(() => import('./accounting/JournalFormNew'), 'JournalFormNew');
const VatMonthNew = lazyNamed(() => import('./finance/VatMonthNew'), 'VatMonthNew');
// New UI, reports (24 Nov 2026): versions of the library and the sales forecast (lib/designLab.ts 'rlib', 'rfc').
const ReportLibraryNew = lazyNamed(() => import('./reports/LibraryNew'), 'ReportLibraryNew');
const SalesForecastNew = lazyNamed(() => import('./reports/ForecastNew'), 'SalesForecastNew');
const ReportBuilderNew = lazyNamed(() => import('./reports/BuilderNew'), 'ReportBuilderNew');
const AccountLinesPage = lazyNamed(() => import('./accounting/Ledger'), 'AccountLinesPage');
const IncomeStatementPage = lazyNamed(() => import('./accounting/Statements'), 'IncomeStatementPage');
const BalanceSheetPage = lazyNamed(() => import('./accounting/Statements'), 'BalanceSheetPage');
const StatementLinesPage = lazyNamed(() => import('./accounting/Statements'), 'StatementLinesPage');
const CashFlowPage = lazyNamed(() => import('./accounting/CashFlowEquity'), 'CashFlowPage');
const EquityChangesPage = lazyNamed(() => import('./accounting/CashFlowEquity'), 'EquityChangesPage');
const IncomeByMonthPage = lazyNamed(() => import('./accounting/IncomeByMonth'), 'IncomeByMonthPage');
const GeneralJournalPage = lazyNamed(() => import('./accounting/Books'), 'GeneralJournalPage');
const GeneralLedgerPage = lazyNamed(() => import('./accounting/Books'), 'GeneralLedgerPage');


// Apps shown as tiles on the home screen. Each belongs to a module (packages/shared/src/modules.ts);
// an app appears only when its module is enabled for the org and the user can open at least one page.

export type AppPage = {
  /** Relative to the app's basePath; '' is the app's first page. `:name` segments become params. */
  path: string;
  label: string;
  permission?: string;
  /** Shown when the user has at least one of these (used instead of `permission`). */
  anyPermission?: string[];
  component: ComponentType;
  /** false keeps the page out of the app menu (record pages). */
  nav?: boolean;
  /** Sidebar entry to highlight while on this page (its `path`). */
  parent?: string;
  /** Shown even before the app's module is switched on (its set-up pages; the module must list them in `openBeforeEnabled`). */
  beforeEnabled?: boolean;
  /** New UI (lib/uiMode.ts): this page's screen in the new UI. Without it the new UI shows `component` (the old screen) inside the new
   *  frame, so every page works in both UIs. The old UI never reads this field. */
  newComponent?: ComponentType;
  /** New UI only: a page that exists only in the new UI (it is left out of the page list when the new UI is off). */
  newOnly?: boolean;
  /** Extra rule for showing the page (for example only on a server that uses a licence). */
  visible?: (session: SessionInfo) => boolean;
};

export type AppDef = {
  key: string;
  module: string;
  name: string;
  description: string;
  /** Home-screen grouping (see packages/shared/src/modules.ts). */
  suite: 'Core' | 'Warehouse' | 'Sales & Purchasing' | 'Finance';
  basePath: string;
  pages: AppPage[];
  /** Extra rule for showing the app (for example only for companies that still show the tutorial). */
  visible?: (session: SessionInfo) => boolean;
};

// Inventory slice 1 (documentation/plans/INVENTORY_PLAN.md). Runs on the real API; in demo mode the same
// screens run on the in-browser sample data.
const READ = 'inventory.items.read';
const INVENTORY_APP: AppDef = {
  key: 'inventory',
  module: 'inventory',
  name: 'Inventory',
  description: demoMode ? 'Stock, requests, approvals and the ledger (demo data)' : 'Stock, requests, approvals, transfers and the stock ledger',
  suite: 'Warehouse',
  basePath: '/inventory',
  // Task-first menu (decision R1 A, 10 Nov 2026): Overview, then Do (receive, send out, move, count), Stock, History, and Settings and
  // planning (MENU_GROUPS below). Every old URL still opens the same page; only the menu names changed.
  pages: [
    { path: '', label: 'Overview', permission: READ, component: InventoryOverview, newComponent: InventoryOverviewNew },
    { path: '/receive', label: 'Receive goods', permission: READ, component: ReceiveGoods, newComponent: ReceiveGoodsNew },
    { path: '/stock', label: 'Stock on hand', permission: READ, component: StockPage, newComponent: StockOnHandNew },
    { path: '/report', label: 'Stock report', permission: READ, component: StockReportNew, newOnly: true },
    // What to buy now (Ben, 30 Nov 2026): every low stock link opens this, not the reorder settings.
    { path: '/restock', label: 'Items to restock', permission: READ, component: RestockPage, newComponent: RestockNew },
    { path: '/items/:id', label: 'Item', permission: READ, component: ItemPage, newComponent: ItemDocNew, nav: false, parent: '/stock' },
    { path: '/approvals', label: 'Approvals', permission: READ, component: ApprovalsNew, newOnly: true },
    { path: '/requests', label: 'Requests', permission: READ, component: RequestsList, newComponent: RequestsNew },
    // newComponent is the same component on the form pages below: the form shows its new-UI layouts itself (shared logic, lib/uiMode.ts).
    { path: '/requests/new', label: 'Send goods out', permission: 'inventory.request.create', component: NewRequest, newComponent: NewRequest },
    { path: '/requests/:id', label: 'Request', permission: READ, component: RequestPage, newComponent: RequestDocNew, nav: false, parent: '/requests' },
    { path: '/transfers', label: 'Transfers', permission: 'inventory.transfers.read', component: TransfersList, newComponent: TransfersNew },
    { path: '/transfers/new', label: 'Move between warehouses', permission: 'inventory.transfers.create', component: NewTransfer, newComponent: NewTransferNew },
    { path: '/transfers/:id', label: 'Transfer', permission: 'inventory.transfers.read', component: TransferPage, newComponent: TransferDocNew, nav: false, parent: '/transfers' },
    { path: '/count', label: 'Count stock', permission: 'inventory.adjustments.create', component: CountStock, newComponent: CountStockNew },
    // Stock counts (sql/042): the sample-data demo has no counts, so only in the real app.
    ...demoLab<AppPage>([
      { path: '/counts', label: 'Counts', permission: 'inventory.adjustments.read', component: CountsList, newComponent: CountsNew },
      { path: '/counts/:id', label: 'Stock count', permission: 'inventory.adjustments.read', component: CountPage, newComponent: CountDocNew, nav: false, parent: '/counts' },
    ]),
    { path: '/adjustments', label: 'Adjustments', permission: 'inventory.adjustments.read', component: AdjustmentsPage, newComponent: AdjustmentsNew },
    { path: '/reorder-levels', label: 'Reorder levels', permission: READ, component: ReorderLevelsPage, newComponent: ReorderLevelsNew },
    // Item groups and codes (sql/095): real API only; the sample-data build has no groups.
    ...demoLab<AppPage>([{ path: '/item-groups', label: 'Item groups', permission: READ, component: ItemGroupsPage, newComponent: ItemGroupsNew }]),
    ...demoLab<AppPage>([{ path: '/settings', label: 'Inventory settings', permission: READ, component: InventorySettingsPage, newComponent: InventorySettingsNew }]),
    ...demoLab<AppPage>([{ path: '/forecast', label: 'Stock forecast', permission: 'inventory.forecast.read', component: ForecastPage, newComponent: StockForecastNew }]),
    ...demoLab<AppPage>([{ path: '/batches', label: 'Batches and expiry', permission: 'inventory.batches.read', component: BatchesPage, newComponent: BatchesNew }]),
    { path: '/ledger', label: 'Stock ledger', permission: READ, component: LedgerPage, newComponent: LedgerNew },
    { path: '/approval-policies', label: 'Approval policies', permission: READ, component: ApprovalPoliciesPage, newComponent: ApprovalPoliciesNew },
  ],
};

const PURCHASING_APP: AppDef = {
  key: 'purchasing',
  module: 'purchasing',
  name: 'Purchasing',
  description: demoMode ? 'Suppliers and purchase orders; receiving adds stock (demo data)' : 'Suppliers, purchase orders, goods receipt and purchase invoices',
  suite: 'Sales & Purchasing',
  basePath: '/purchasing',
  pages: [
    { path: '', label: 'Purchase orders', component: PurchaseOrders, newComponent: PurchaseOrdersNew },
    { path: '/orders', label: 'Purchase orders', component: PurchaseOrders, newComponent: PurchaseOrdersNew, nav: false, parent: '' },
    { path: '/orders/new', label: 'New purchase order', component: NewPurchaseOrder, newComponent: NewPurchaseOrder, nav: false, parent: '' },
    { path: '/orders/:id', label: 'Purchase order', component: PurchaseOrderPage, newComponent: PurchaseOrderDocNew, nav: false, parent: '' },
    { path: '/suppliers', label: 'Suppliers', component: Suppliers, newComponent: SuppliersNew },
    // Real API only: the sample build has no purchase-invoice data (its page stayed on "Loading…"; found by the smoke test).
    ...demoLab<AppPage>([
      // sql/115: the phone page of the phone scanner (opened from the QR on the computer's order form). Not in the menu.
      { path: '/scan/:code', label: 'Phone scanner', permission: 'core.scanner.use', component: PhoneScanPage, nav: false, parent: '' },
      { path: '/invoices', label: 'Purchase invoices', permission: 'purchasing.invoices.read', component: SupplierInvoices, newComponent: PurchaseInvoicesNew },
      { path: '/invoices/:id', label: 'Purchase invoice', permission: 'purchasing.invoices.read', component: SupplierInvoicePage, newComponent: PurchaseInvoiceDocNew, nav: false, parent: '/invoices' },
    ]),
  ],
};

const DEMO_SALES_APP: AppDef = {
  key: 'sales',
  module: 'sales',
  name: 'Sales',
  description: 'Customers and sales orders that raise stock requests (demo data)',
  suite: 'Sales & Purchasing',
  basePath: '/sales',
  pages: [
    { path: '', label: 'Sales orders', component: SalesOrders, newComponent: SalesOrdersNew },
    { path: '/orders', label: 'Sales orders', component: SalesOrders, newComponent: SalesOrdersNew, nav: false, parent: '' },
    { path: '/orders/new', label: 'New sales order', component: NewSalesOrder, newComponent: NewSalesOrder, nav: false, parent: '' },
    { path: '/orders/:id', label: 'Sales order', component: SalesOrderPage, newComponent: SalesOrderNew, nav: false, parent: '' },
    { path: '/customers', label: 'Customers', component: Customers, newComponent: CustomersNew },
    { path: '/customers/:id', label: 'Customer', component: CustomerNew, nav: false, parent: '/customers', newOnly: true },
    // Design Lab 2 (new UI only, sample rows): the other sales pages in the page kits, so every page can be judged (1 Dec 2026).
    { path: '/invoices', label: 'Sales invoices', component: SalesInvoicesNew as ComponentType, newComponent: SalesInvoicesNew, newOnly: true },
    { path: '/invoices/:id', label: 'Sales invoice', component: SalesInvoiceNew as ComponentType, newComponent: SalesInvoiceNew, newOnly: true, nav: false, parent: '/invoices' },
    { path: '/prices', label: 'Prices', component: PricesNew as ComponentType, newComponent: PricesNew, newOnly: true },
    { path: '/online-orders', label: 'Online orders', component: OnlineOrdersNew as ComponentType, newComponent: OnlineOrdersNew, newOnly: true },
    ...EMPTY_PREVIEW,
    // Sample print data only (lib/demoPrint.ts), for the layout picture tests (e2e/print.e2e.ts). Not in the menu.
    { path: '/print/:type/:id', label: 'Print or send', component: InvoicePrintPage, newComponent: PrintSendNew, nav: false, parent: '' },
  ],
};

const SALES_APP: AppDef = {
  key: 'sales', module: 'sales', name: 'Sales', description: 'Sales orders, invoicing and customers',
  suite: 'Sales & Purchasing', basePath: '/sales', pages: [
    { path: '', label: 'Sales orders', permission: 'sales.orders.read', component: SalesOrders, newComponent: SalesOrdersNew },
    // The "← Sales orders" links (order page, new order form) go to /sales/orders: the same list (shortcut audit, 24 Nov 2026).
    { path: '/orders', label: 'Sales orders', permission: 'sales.orders.read', component: SalesOrders, newComponent: SalesOrdersNew, nav: false, parent: '' },
    { path: '/orders/new', label: 'New sales order', permission: 'sales.orders.create', component: NewSalesOrder, newComponent: NewSalesOrder, nav: false, parent: '' },
    { path: '/orders/:id', label: 'Sales order', permission: 'sales.orders.read', component: SalesOrderPage, newComponent: SalesOrderNew, nav: false, parent: '' },
    { path: '/customers', label: 'Customers', permission: 'sales.customers.read', component: Customers, newComponent: CustomersNew },
    { path: '/customers/:id', label: 'Customer', permission: 'sales.customers.read', component: CustomerNew, nav: false, parent: '/customers', newOnly: true },
    ...EMPTY_PREVIEW,
    // sql/115: the phone page of the phone scanner (opened from the QR on the computer's order form). Not in the menu.
    { path: '/scan/:code', label: 'Phone scanner', permission: 'core.scanner.use', component: PhoneScanPage, nav: false, parent: '' },
    // Customer groups, price lists and the markup (sql/097).
    { path: '/prices', label: 'Prices', permission: 'sales.prices.read', component: PricesPage, newComponent: PricesNew },
    // Moved from Settings (Ben, 9 Nov 2026): Settings connects an integration, the apps use it. Same permission as its API route.
    { path: '/online-orders', label: 'Online orders', permission: 'core.integrations.view', component: OnlineOrders, newComponent: OnlineOrdersNew },
    { path: '/invoices', label: 'Sales invoices', permission: 'sales.invoices.read', component: CustomerInvoices, newComponent: SalesInvoicesNew },
    { path: '/invoices/:id', label: 'Sales invoice', permission: 'sales.invoices.read', component: CustomerInvoicePage, newComponent: SalesInvoiceNew, nav: false, parent: '/invoices' },
    // Invoice printing (sql/103): a draft, an invoice or a note on A4; print, PDF, send.
    { path: '/print/:type/:id', label: 'Print or send', permission: 'sales.invoices.read', component: InvoicePrintPage, newComponent: PrintSendNew, nav: false, parent: '/invoices' },
  ],
};

// Slice 2 (documentation/plans/TASKS_AND_OUTBOX_PLAN.md). Real API only: the sample-data demo has no backend for these.
const TASKS_APP: AppDef = {
  key: 'tasks',
  module: 'tasks',
  name: 'Tasks',
  description: 'Task assignment, due dates and follow-up',
  suite: 'Warehouse',
  basePath: '/tasks',
  pages: [
    { path: '', label: 'Tasks', permission: 'tasks.tasks.read', component: TasksPage, newComponent: TasksNew },
    { path: '/:id', label: 'Task', permission: 'tasks.tasks.read', component: TaskPage, newComponent: TaskDocNew, nav: false, parent: '' },
  ],
};

const MESSAGING_APP: AppDef = {
  key: 'messaging',
  module: 'messaging',
  name: 'Messages',
  description: 'Notifications and message delivery status',
  suite: 'Warehouse',
  basePath: '/messaging',
  pages: [
    { path: '', label: 'Notifications', permission: 'messaging.notifications.read', component: NotificationsPage, newComponent: NotificationsNew },
    { path: '/whatsapp', label: 'Connect WhatsApp and Telegram', permission: 'messaging.notifications.read', component: ConnectPhonePage, newComponent: ConnectPhoneNew },
    { path: '/outbox', label: 'Message outbox', permission: 'messaging.outbox.manage', component: OutboxPage, newComponent: OutboxNew },
  ],
};

/** Pages the new UI's demo can show from its sample books (lib/demoAccounting.ts). */
const DEMO_BOOKS = new Set(['finance/vat', 'accounting', 'accounting/trial-balance', 'accounting/entries', 'accounting/entries/:id', 'accounting/journals',
  'accounting/journals/new', 'accounting/journals/:id', 'accounting/journals/:id/edit', 'accounting/accounts/:id']);
export const APPS: AppDef[] = [
  INVENTORY_APP,
  ...labApp(TASKS_APP),
  ...labApp(MESSAGING_APP),
  PURCHASING_APP,
  ...(demoMode ? [DEMO_SALES_APP] : [SALES_APP]),
  // Real API only (no sample-data version). Owner and admin only. In the new UI's demo, only the pages with sample books
  // (lib/demoAccounting.ts: Grant's accounting screens, 24 Nov); the old UI's demo has neither app.
  ...(demoMode && !newUi ? [] : [{
    key: 'finance', module: 'finance', name: 'Finance', description: 'Expenses, payments and profit and loss',
    suite: 'Finance', basePath: '/finance', pages: [
      { path: '', label: 'Expenses', permission: 'finance.reports.view', component: ExpensesPage, newComponent: ExpensesNew },
      { path: '/expenses/:id', label: 'Expense', permission: 'finance.reports.view', component: ExpensePage, newComponent: ExpenseDocNew, nav: false, parent: '' },
      { path: '/overview', label: 'Profit and loss', permission: 'finance.reports.view', component: ProfitOverviewPage, newComponent: ProfitLossNew },
      { path: '/payments', label: 'Payments', permission: 'finance.reports.view', component: PaymentsPage, newComponent: PaymentsNew },
      { path: '/payments/:id', label: 'Payment', permission: 'finance.reports.view', component: PaymentPage, newComponent: PaymentDocNew, nav: false, parent: '/payments' },
      { path: '/statements', label: 'Statement of account', permission: 'finance.statements.view', component: StatementsPage, newComponent: StatementOfAccountNew },
      { path: '/vat', label: 'VAT summary', permission: 'finance.reports.view', component: VatSummaryPage, newComponent: VatMonthNew },
      { path: '/wht', label: 'Withholding tax', permission: 'finance.reports.view', component: WhtPage },
      { path: '/ageing', label: 'Ageing', permission: 'finance.reports.view', component: AgeingPage },
      { path: '/gross-margin', label: 'Gross margin', permission: 'finance.reports.view', component: GrossMarginPage },
      // Home tile targets (UX audit 20 Nov, phase 0)
      { path: '/owed', label: 'Money owed', permission: 'finance.reports.view', component: MoneyOwedPage, newComponent: MoneyOwedNew },
      { path: '/product-sales', label: 'Sales by product', permission: 'finance.reports.view', component: ProductSalesPage, newComponent: ProductSalesNew },
    ].filter((p) => !demoMode || DEMO_BOOKS.has(`finance${p.path}`) || ('newComponent' in p && !!p.newComponent)),
  } satisfies AppDef]),
  // Accounting (documentation/plans/ACCOUNTING_PLAN.md section 6). Real API only. Owner and admin only. Set-up and the chart show
  // before accounting is on, so the company can prepare and switch on; the rest needs it on.
  ...(demoMode && !newUi ? [] : [{
    key: 'accounting', module: 'accounting', name: 'Accounting', description: 'Chart of accounts, journal, manual entries and trial balance',
    suite: 'Finance', basePath: '/accounting', pages: [
      { path: '', label: 'Trial balance', permission: 'accounting.ledger.view', component: TrialBalancePage, newComponent: TrialBalanceNew },
      { path: '/trial-balance', label: 'Trial balance', permission: 'accounting.ledger.view', component: TrialBalancePage, newComponent: TrialBalanceNew, nav: false, parent: '' },
      { path: '/income-statement', label: 'Income statement', permission: 'accounting.ledger.view', component: IncomeStatementPage, newComponent: IncomeStatementNew },
      { path: '/balance-sheet', label: 'Balance sheet', permission: 'accounting.ledger.view', component: BalanceSheetPage, newComponent: BalanceSheetNew },
      { path: '/income-by-month', label: 'Income statement by month', permission: 'accounting.ledger.view', component: IncomeByMonthPage },
      { path: '/cash-flow', label: 'Cash flow statement', permission: 'accounting.ledger.view', component: CashFlowPage },
      { path: '/equity-changes', label: 'Changes in equity', permission: 'accounting.ledger.view', component: EquityChangesPage },
      { path: '/general-journal', label: 'General journal', permission: 'accounting.ledger.view', component: GeneralJournalPage },
      { path: '/general-ledger', label: 'General ledger', permission: 'accounting.ledger.view', component: GeneralLedgerPage },
      { path: '/statement-lines', label: 'Statement lines', permission: 'accounting.ledger.view', component: StatementLinesPage, nav: false, parent: '/income-statement' },
      { path: '/entries', label: 'Journal', permission: 'accounting.ledger.view', component: EntriesPage, newComponent: EntriesNew },
      { path: '/entries/:id', label: 'Journal entry', permission: 'accounting.ledger.view', component: EntryPage, newComponent: EntryDocNew, nav: false, parent: '/entries' },
      { path: '/journals', label: 'Manual journals', permission: 'accounting.ledger.view', component: JournalsPage, newComponent: JournalsNew },
      { path: '/journals/new', label: 'New manual journal', permission: 'accounting.journal.create', component: JournalEditPage, newComponent: JournalFormNew, nav: false, parent: '/journals' },
      { path: '/journals/:id', label: 'Manual journal', permission: 'accounting.ledger.view', component: JournalPage, newComponent: JournalDocNew, nav: false, parent: '/journals' },
      { path: '/journals/:id/edit', label: 'Change draft', permission: 'accounting.journal.create', component: JournalEditPage, newComponent: JournalFormNew, nav: false, parent: '/journals' },
      { path: '/setup', label: 'Accounting setup', permission: 'accounting.ledger.view', component: AccountingSetupPage, newComponent: AccountingSetupNew, beforeEnabled: true },
      { path: '/accounts', label: 'Chart of accounts', permission: 'accounting.ledger.view', component: ChartPage, newComponent: AccountsNew, beforeEnabled: true },
      { path: '/accounts/:id', label: 'Account', permission: 'accounting.ledger.view', component: AccountLinesPage, newComponent: AccountDocNew, nav: false, parent: '/accounts' },
      // Decision D8 (9 Nov 2026): the stock value check has its own page; only the owner or head accountant can post from it.
      { path: '/stock-value', label: 'Stock value', permission: 'accounting.ledger.view', component: StockValuePage, newComponent: StockValueNew },
    ].filter((p) => !demoMode || DEMO_BOOKS.has(`accounting${p.path}`) || ('newComponent' in p && !!p.newComponent)),
  } satisfies AppDef]),
  // Treasury (documentation/plans/TREASURY_PLAN.md §6). Real API only. Owner and admin only; needs accounting on. In the new UI's sample
  // build (Design Lab 2) only its page-kit screens, with their sample rows.
  ...(demoMode && !newUi ? [] : [{
    key: 'treasury', module: 'treasury', name: 'Treasury', description: 'Cash boxes, bank accounts and transfers, by branch',
    suite: 'Finance', basePath: '/treasury', pages: [
      { path: '', label: 'Cash and banks', permission: 'treasury.accounts.view', component: TreasuryPage, newComponent: TreasuryNew },
      { path: '/accounts/:id', label: 'Treasury account', permission: 'treasury.accounts.view', component: TreasuryAccountPage, newComponent: TreasuryAccountDocNew, nav: false, parent: '' },
      { path: '/transfers', label: 'Transfers', permission: 'treasury.accounts.view', component: TransfersPage, newComponent: TreasuryTransfersNew },
      // Bank statements (sql/067; BANK_STATEMENT_IMPORT_PLAN.md).
      { path: '/statements', label: 'Bank statements', permission: 'treasury.statements.view', component: BankStatementsPage, newComponent: StatementsNew },
      { path: '/statements/:id', label: 'Bank statement', permission: 'treasury.statements.view', component: BankStatementPage, newComponent: StatementDocNew, nav: false, parent: '/statements' },
    ].filter((p) => !demoMode || p.newComponent),
  } satisfies AppDef]),
  // People (sql/102; HR_APP_INTEGRATION_PLAN.md): the staff directory from the HR & payroll app. Real API only. Every member reads it.
  ...labApp({
    key: 'hr', module: 'hr', name: 'People', description: 'Your staff from the HR and payroll app: who works where',
    suite: 'Core', basePath: '/hr', pages: [
      { path: '', label: 'People', permission: 'hr.people.read', component: PeoplePage, newComponent: PeopleNew },
    ],
  }),
  // Reports & Insights (REPORTS_INSIGHTS_PLAN.md). Ben, 24 Nov 2026 (Q1): after every business app, before the tutorial, Guide and
  // Settings. Step 1 is the library: links to the reports that exist, each shown only to people who may open it.
  {
    key: 'reports', module: 'reports', name: 'Reports & Insights', description: 'All your reports in one place, by area',
    suite: 'Core', basePath: '/reports', pages: [
      { path: '', label: 'Report library', permission: 'reports.library.read', component: ReportLibraryPage, newComponent: ReportLibraryNew },
      // Step 2 (sql/109): the report builder; a saved report opens in it. The sample-data build runs it on two made-up sources
      // (lib/demoReports.ts), so the builder can be looked at without a database.
      { path: '/new', label: 'New report', permission: 'reports.custom.read', component: ReportBuilderPage, newComponent: ReportBuilderNew },
      // Step 4 (sql/110): the sales forecast (the sample build has a made-up one, lib/demoReports.ts; the new UI's is richer).
      { path: '/forecast', label: 'Sales forecast', permission: 'reports.forecast.read', component: SalesForecastPage, newComponent: SalesForecastNew },
      // Step 6 (sql/112): scheduled reports (owners and admins).
      { path: '/schedules', label: 'Scheduled reports', permission: 'reports.schedules.manage', component: ReportSchedulesPage, newComponent: SchedulesNew },
      { path: '/:id', label: 'Report', permission: 'reports.custom.read', component: ReportBuilderPage, newComponent: ReportBuilderNew, nav: false, parent: '' },
      // Step 3: a ready-made report opens in the builder and runs at once.
      { path: '/template/:key', label: 'Report', permission: 'reports.custom.read', component: ReportBuilderPage, newComponent: ReportBuilderNew, nav: false, parent: '' },
    ],
  },
  // The getting-started tutorial: only in companies created through sign-up (flag set by sql/032), never in the sample companies
  // (in the new UI's sample build, Design Lab 2, its page-kit screens only).
  ...labApp({
    key: 'start', module: 'core', name: 'Getting started', description: 'Setup checklist for a new company',
    suite: 'Core', basePath: '/start', visible: (s: SessionInfo) => s.org?.showTutorial === true, pages: [
      { path: '', label: 'Tutorial', component: GettingStartedPage, newComponent: TutorialNew },
      { path: '/setup', label: 'Set up your company', component: OnboardingPage, newComponent: SetupWizardNew, nav: false, parent: '' },
    ],
  }),
  // Alert rules and teams (sql/028). Real API only. Owner and admin only.
  ...labApp({
    key: 'alerts', module: 'alerts', name: 'Alerts', description: 'Alerts for low stock, expiring batches and overdue receivables',
    suite: 'Warehouse', basePath: '/alerts', pages: [
      { path: '', label: 'Alert rules', permission: 'alerts.rules.view', component: AlertsPage, newComponent: AlertsNew },
    ],
  }),
  // The guide: shown in every organization, including the sample companies (unlike the getting-started tutorial).
  {
    key: 'guide',
    module: 'core',
    name: 'Guide',
    description: 'User guide and guided tour',
    suite: 'Core',
    basePath: '/guide',
    pages: [{ path: '', label: 'Guide', component: GuidePage, newComponent: GuideNew }],
  },
  {
    key: 'settings',
    module: 'core',
    name: 'Settings',
    description: 'Organization, users, apps and audit log',
    suite: 'Core',
    basePath: '/settings',
    // Staff see only "My settings"; company pages need the matching manage permission (decision D10, 9 Nov 2026: staff used to see
    // greyed-out company, user, app and audit pages). /settings opens the first page a person can see (resolveRoute).
    pages: [
      { path: '/all', label: 'All settings', component: SettingsNew, newOnly: true },
      { path: '', label: 'General', permission: 'core.org.manage', component: GeneralSettings, newComponent: GeneralSettingsNew },
      { path: '/me', label: 'My settings', component: MySettings, newComponent: MySettingsNew },
      // The licence (on-premises servers only, LICENCE_PLAN.md): owners and admins; never shown in the cloud.
      { path: '/licence', label: 'Licence', permission: 'core.org.manage', component: LicenceSettings, newComponent: LicenceNew, visible: (s: SessionInfo) => Boolean(s.licence && s.licence.state !== 'not_required') || (demoMode && newUi) },
      { path: '/users', label: 'Users', permission: 'core.users.manage', component: UsersSettings, newComponent: UsersNew },
      // Real API only: the sample-data demo has no branches (it stayed on the loading skeleton; found by the smoke test).
      ...demoLab<AppPage>([{ path: '/branches', label: 'Branches', permission: 'core.org.manage', component: BranchesSettings, newComponent: BranchesNew }]),
      // Integrations (INTEGRATIONS_PLAN.md wave 1). Real API only. Owner and admin only.
      ...demoLab<AppPage>([{ path: '/integrations', label: 'Integrations', permission: 'core.integrations.view', component: IntegrationsSettings, newComponent: IntegrationsNew }]),
      // Import items, customers and suppliers from a CSV or Excel file (Sheets option A). Each kind needs its own manage permission.
      ...demoLab<AppPage>([{ path: '/import', label: 'Import from a file', anyPermission: ['inventory.items.manage', 'sales.customers.manage', 'purchasing.suppliers.manage'], component: ImportFromFile, newComponent: ImportNew }]),
      // Invoice printing (sql/103): logo, letterhead, texts, language and digits of the company's documents. Real API only.
      ...demoLab<AppPage>([{ path: '/documents', label: 'Invoices and documents', permission: 'core.templates.manage', component: DocumentSettings, newComponent: DocumentSettingsNew }]),
      // The company's ETA tax registration and branch address (Ben, 25 Nov 2026): the API existed, no screen called it.
      ...demoLab<AppPage>([{ path: '/einvoicing', label: 'E-invoicing', permission: 'einvoicing.settings.read', component: EInvoicingSettings, newComponent: EInvoicingNew }]),
      { path: '/apps', label: 'Apps', permission: 'core.org.manage', component: AppsSettings, newComponent: AppsNew },
      { path: '/audit', label: 'Audit log', permission: 'core.org.manage', component: AuditLog, newComponent: AuditNew },
    ],
  },
];

export const SUITE_ORDER: AppDef['suite'][] = ['Warehouse', 'Sales & Purchasing', 'Finance', 'Core'];

/**
 * Menu groups for apps with many pages: the left list shows each group under its heading, after the single pages. Pages not listed are
 * single menu items. Keyed by app key, then by page path.
 */
export const MENU_GROUPS: Record<string, Record<string, string>> = {
  // Ben, 10 Nov 2026 (task-first Inventory, decision R1 A): Overview on top, then four groups. Order here is the order on screen.
  inventory: {
    '/receive': 'Do', '/requests/new': 'Do', '/transfers/new': 'Do', '/count': 'Do',
    '/stock': 'Stock', '/batches': 'Stock',
    '/requests': 'History', '/transfers': 'History', '/counts': 'History', '/adjustments': 'History', '/ledger': 'History',
    '/reorder-levels': 'Settings and planning', '/forecast': 'Settings and planning', '/approval-policies': 'Settings and planning',
    '/item-groups': 'Settings and planning', '/settings': 'Settings and planning',
  },
  // Ben, 10 Nov 2026 walkthrough: "the settings menu is stupidly arranged". Four clear groups; staff see only "Your account".
  settings: {
    '': 'Company', '/branches': 'Company', '/users': 'Company', '/documents': 'Company', '/einvoicing': 'Company', '/apps': 'Company', '/licence': 'Company',
    '/me': 'Your account',
    '/integrations': 'Connections', '/import': 'Connections',
    '/audit': 'Records',
  },
};

/**
 * Fetches every screen's code in the background (they are lazy chunks), so opening a page or a tour step later does not wait for a
 * download. Called once after sign-in, when the browser is idle.
 */
export function preloadScreens(): void {
  for (const load of SCREEN_LOADERS) void load().catch(() => undefined);
}

/** Apps this user can open, each with only the pages they are allowed to see. */
export function visibleApps(session: SessionInfo): AppDef[] {
  return APPS.filter((a) => (session.modules.includes(a.module) || a.pages.some((p) => p.beforeEnabled)) && (a.visible?.(session) ?? true))
    .map((a) => {
      const on = session.modules.includes(a.module);
      return { ...a, pages: a.pages.filter((p) => (newUi || !p.newOnly) && (on || p.beforeEnabled) && (!p.permission || hasPermission(session.permissions, p.permission)) && (!p.anyPermission || p.anyPermission.some((k) => hasPermission(session.permissions, k))) && (p.visible?.(session) ?? true)) };
    })
    .filter((a) => a.pages.length > 0);
}

function matchPath(pattern: string, rest: string): Record<string, string> | null {
  const a = pattern.split('/');
  const b = rest.split('/');
  if (a.length !== b.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    const p = a[i] ?? '';
    const v = b[i] ?? '';
    if (p.startsWith(':')) params[p.slice(1)] = decodeURIComponent(v);
    else if (p !== v) return null;
  }
  return params;
}

export type Route = { app: AppDef; page: AppPage | null; params: Record<string, string> };

export function resolveRoute(path: string, apps: AppDef[]): Route | null {
  const clean = path.replace(/\/+$/, '') || '/';
  const app = apps.find((a) => clean === a.basePath || clean.startsWith(`${a.basePath}/`));
  if (!app) return null;
  const rest = clean.slice(app.basePath.length);
  // Exact paths win over patterns, so /inventory/items beats /inventory/items/:id.
  const exact = app.pages.find((p) => p.path === rest);
  if (exact) return { app, page: exact, params: {} };
  // The app's own address when its first page is not open to this person (accounting before switch-on shows only its set-up pages):
  // open the first page they can see.
  if (rest === '') {
    const first = app.pages.find((p) => p.nav !== false && !p.path.includes(':'));
    if (first) return { app, page: first, params: {} };
  }
  for (const page of app.pages) {
    const params = page.path.includes(':') ? matchPath(page.path, rest) : null;
    if (params) return { app, page, params };
  }
  return { app, page: null, params: {} };
}
