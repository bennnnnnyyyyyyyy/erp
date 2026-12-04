// A module is a sellable unit of functionality. The API and the web app both read this
// registry, and `org_modules` decides which ones each organization has switched on.

export type ModuleManifest = {
  key: string;
  name: string;
  description: string;
  /** Core modules are always on and cannot be disabled per organization. */
  core: boolean;
  /** Other modules that must be enabled first. */
  dependsOn: string[];
  /** Permission keys this module defines, as `<module>.<action>`. */
  permissions: string[];
  /** Extra keys the built-in member role gets (members otherwise get only `.read` keys). */
  memberGrants?: string[];
  /** Suite on the home screen and in Settings → Apps. */
  suite: 'Core' | 'Warehouse' | 'Team and messages' | 'Sales & Purchasing' | 'Finance';
  /**
   * Switched on only by its own set-up flow, never by the plain Apps toggle (accounting: `acc_switch_on`, which posts the history
   * first; the database refuses any other way with USE_SWITCH_ON, and it can never be switched off).
   */
  switchOnOnly?: boolean;
  /** Route prefixes (under `/v1/<key>`) that work before the module is on: its set-up screens. */
  openBeforeEnabled?: string[];
};

export const MODULES: readonly ModuleManifest[] = [
  {
    key: 'core',
    name: 'Core',
    description: 'Your company, people, roles, settings and a record of every change.',
    core: true,
    dependsOn: [],
    permissions: [
      'core.org.read',
      'core.org.manage',
      'core.users.read',
      'core.users.manage',
      'core.audit.read',
      'core.branches.manage',
      // Integrations (INTEGRATIONS_PLAN.md, sql/053): owners and admins only (neither key ends in ".read").
      'core.integrations.view',
      'core.integrations.manage',
      // Invoice printing (sql/103): logo, letterhead and document settings. Owners and admins (the database checks the role again).
      'core.templates.manage',
      // Attachments (sql/108): files on records. Everyone in the company reads them; members, admins and owners add them.
      'core.attachments.read',
      'core.attachments.add',
      // Notes on records (sql/113): whoever can see the record reads its notes; members, admins and owners add them.
      'core.notes.read',
      'core.notes.add',
      // The phone as a barcode scanner for the computer's order form (sql/115): members, admins and owners.
      'core.scanner.use',
    ],
    memberGrants: ['core.attachments.add', 'core.notes.add', 'core.scanner.use'],
    suite: 'Core',
  },
  // Permissions follow documentation/plans/INVENTORY_PLAN.md section 4. The database re-checks the role for
  // every change (sql/006); these keys give the API an early, clear refusal.
  {
    key: 'inventory',
    name: 'Inventory',
    description: 'Items, warehouses, how much stock you have, and a manager approving before goods leave.',
    core: false,
    dependsOn: [],
    permissions: [
      'inventory.items.read',
      'inventory.items.manage',
      // Item groups and the item code rule (sql/095): owners and admins.
      'inventory.groups.manage',
      // Supplier and customer item codes (sql/099): owners and admins (Ben, 18 Nov).
      'inventory.party_codes.manage',
      'inventory.warehouses.manage',
      'inventory.reorder.manage',
      'inventory.approval_policies.manage',
      'inventory.adjustments.read',
      'inventory.adjustments.create',
      'inventory.adjustments.approve',
      'inventory.request.create',
      'inventory.request.approve',
      'inventory.stock.issue',
      'inventory.batches.read',
      'inventory.forecast.read',
      'inventory.batches.receive',
      'inventory.batches.manage',
      // The stock value estimate (sql/137): owners and admins (not ".read": it shows costs). Screen only, never posted.
      'inventory.value.view',
      'inventory.transfers.read',
      'inventory.transfers.create',
      'inventory.transfers.approve',
      'inventory.transfers.dispatch',
      'inventory.transfers.receive',
    ],
    memberGrants: [
      'inventory.items.manage',
      'inventory.request.create',
      'inventory.stock.issue',
      'inventory.adjustments.create',
      'inventory.batches.receive',
      'inventory.transfers.create',
      'inventory.transfers.dispatch',
      'inventory.transfers.receive',
    ],
    suite: 'Warehouse',
  },
  // Slice 2 (documentation/plans/TASKS_AND_OUTBOX_PLAN.md).
  {
    key: 'tasks',
    name: 'Tasks',
    description: 'Give jobs to people with a due time, and follow them up.',
    core: false,
    dependsOn: [],
    permissions: ['tasks.tasks.read', 'tasks.tasks.create', 'tasks.tasks.update'],
    memberGrants: ['tasks.tasks.update'],
    suite: 'Team and messages',
  },
  {
    key: 'messaging',
    name: 'Messaging',
    description: 'Sends reminders and notifications to your team, in the app and to email or chat apps.',
    core: false,
    dependsOn: [],
    permissions: ['messaging.notifications.read', 'messaging.outbox.manage'],
    suite: 'Team and messages',
  },
  {
    key: 'purchasing',
    name: 'Purchasing',
    description: 'Suppliers, purchase orders and receiving goods into stock.',
    core: false,
    dependsOn: ['inventory'],
    permissions: [
      'purchasing.suppliers.read',
      'purchasing.suppliers.manage',
      'purchasing.orders.read',
      'purchasing.orders.create',
      'purchasing.orders.receive',
      'purchasing.orders.manage',
      'purchasing.orders.approve', // sql/069: owners and admins; never one's own order unless the only one
      'purchasing.invoices.read',
      'purchasing.invoices.record',
      // supplier credit and debit notes (sql/094): members request, owners and admins decide (never their own unless the only one)
      'purchasing.notes.read',
      'purchasing.notes.create',
      'purchasing.notes.approve',
      // Each supplier's last cost (sql/097): owners and admins (not ".read", so members do not get it; costs reveal margins).
      'purchasing.prices.view',
      // Scanning a bill with the company's AI (sql/108): owners and admins, like recording a bill (Ben, 23 Nov 2026).
      'purchasing.bills.scan',
    ],
    memberGrants: ['purchasing.orders.receive', 'purchasing.notes.create'],
    suite: 'Sales & Purchasing',
  },
  {
    key: 'sales',
    name: 'Sales',
    description: 'Customer orders and invoices; goods leave the warehouse only after a manager approves.',
    core: false,
    dependsOn: ['inventory'],
    permissions: [
      'sales.customers.read',
      'sales.customers.manage',
      'sales.orders.read',
      'sales.orders.create',
      'sales.orders.fulfill',
      'sales.orders.manage',
      'sales.invoices.read',
      'sales.invoices.manage',
      // Invoice printing (sql/103): send by WhatsApp or email, make or switch off the customer link. Members too.
      'sales.invoices.send',
      'sales.notes.read',
      'sales.notes.create',
      'sales.notes.approve',
      // Sales prices and price lists (sql/097): everyone reads; owners and admins change them.
      'sales.prices.read',
      'sales.prices.manage',
    ],
    memberGrants: ['sales.orders.create', 'sales.orders.fulfill', 'sales.notes.create', 'sales.invoices.send'],
    suite: 'Sales & Purchasing',
  },
  {
    // documentation/plans/ETA_EINVOICING_PLAN.md. Off until an organization switches it on (it is not part of the default apps).
    // Tax settings are read by everyone and changed by owner/admin only. Sending to ETA (later slices) gets its own keys.
    key: 'einvoicing',
    name: 'E-invoicing (Egypt)',
    description: 'Tax settings and codes for sending your invoices to the Egyptian Tax Authority.',
    core: false,
    dependsOn: ['sales', 'inventory'],
    permissions: ['einvoicing.settings.read', 'einvoicing.settings.manage'],
    suite: 'Finance',
  },
  {
    // Owner/admin only on purpose: neither key ends in ".read", so members and viewers never get them by default.
    key: 'finance',
    name: 'Finance',
    description: 'Expenses and payments: money in, money out, and what is still owed.',
    core: false,
    dependsOn: ['inventory'],
    // finance.statements.view: customer, supplier and item statements of account (TREASURY_PLAN.md S1, sql/052).
    permissions: ['finance.reports.view', 'finance.entries.manage', 'finance.statements.view'],
    suite: 'Finance',
  },
  {
    // Owner/admin only (no ".read" key): the rules decide who hears what.
    key: 'alerts',
    name: 'Alerts',
    description: 'Warns the right people when stock is low, goods are about to expire, an invoice is late or the month is losing money.',
    core: false,
    dependsOn: ['messaging'],
    permissions: ['alerts.rules.view', 'alerts.rules.manage'],
    suite: 'Team and messages',
  },
  {
    // documentation/plans/ACCOUNTING_PLAN.md section 4. No key ends in ".read", so members and viewers get nothing (the database also
    // refuses them). Owners and admins get every key here; the database narrows the chart, direct posting and reversal to the owner and
    // the head accountant, and switch-on to the owner.
    key: 'accounting',
    name: 'Accounting',
    description: 'Your books: chart of accounts, entries made automatically from every document, manual journals and the trial balance.',
    core: false,
    dependsOn: [],
    permissions: [
      'accounting.ledger.view',
      'accounting.chart.manage',
      'accounting.journal.create',
      'accounting.journal.approve',
      'accounting.journal.post_direct',
      'accounting.module.switch_on',
    ],
    suite: 'Finance',
    switchOnOnly: true,
    // Preparing to switch on: chart, roles, fiscal years, category and reason accounts, uncosted receipts, the switch itself.
    openBeforeEnabled: ['/setup', '/accounts', '/roles', '/fiscal-years', '/category-accounts', '/issue-reasons'],
  },
  {
    // documentation/plans/TREASURY_PLAN.md (sql/051). Needs accounting on: balances come from the ledger (the database refuses the
    // switch otherwise). Owners and admins only; the database narrows managing accounts to the owner and the head accountant.
    key: 'treasury',
    name: 'Treasury',
    description: 'Cash boxes and bank accounts, payments through them, transfers between them and their balances.',
    core: false,
    dependsOn: ['accounting', 'finance'],
    permissions: [
      'treasury.accounts.view',
      'treasury.accounts.manage',
      'treasury.transfers.create',
      // Bank statements (sql/067). Reconcile is narrowed further by the company setting (who may reconcile).
      'treasury.statements.view',
      'treasury.statements.import',
      'treasury.statements.reconcile',
    ],
    suite: 'Finance',
  },
  {
    // documentation/plans/HR_APP_INTEGRATION_PLAN.md (sql/102). The staff directory read from the HR & payroll app. Every member
    // reads the directory (Ben, 20 Nov); owners and admins link employees to ERP members and map branches.
    key: 'hr',
    name: 'People',
    description: 'The staff directory from your HR and payroll app: who works where, linked to the people who use the ERP.',
    core: false,
    dependsOn: [],
    permissions: ['hr.people.read', 'hr.people.manage'],
    suite: 'Team and messages',
  },
  {
    // documentation/plans/REPORTS_INSIGHTS_PLAN.md. Step 1: the report library (links to the reports that already exist; each one keeps
    // its own permission). Later steps add the builder, the sales forecast and scheduled reports, each with its own keys.
    key: 'reports',
    name: 'Reports & Insights',
    description: 'All your reports in one place: sales, buying, stock, money and tax.',
    core: false,
    dependsOn: [],
    permissions: [
      'reports.library.read',
      // Step 2, the report builder (sql/109): everyone runs reports on the sources they may use; members save private reports; owners
      // and admins save company reports. The database checks the role and each source again.
      'reports.custom.read',
      'reports.custom.create',
      'reports.custom.manage',
      // Step 4, the sales forecast (sql/110): everyone who may read sales invoices (the database checks the sales module again).
      'reports.forecast.read',
      // Step 6, scheduled reports (sql/112): owners and admins make, pause and delete them (the database checks the role again).
      'reports.schedules.manage',
    ],
    memberGrants: ['reports.custom.create'],
    suite: 'Core',
  },
];

export function findModule(key: string): ModuleManifest | undefined {
  return MODULES.find((m) => m.key === key);
}

export function allPermissionKeys(): string[] {
  return MODULES.flatMap((m) => m.permissions);
}
