// Design Lab 2 (plan: .temp/2026-11-30-design-lab-2-plan.md, Ben's go 30 Nov 2026). The screens that are in Lab 2 and their named
// parts. A part's name is fixed: it is written in the screen as data-part="<screen>.<part>", and comments, pins and choices are
// stored against it, so they stay on the same part when the screen is rebuilt or the part moves. lab2/parts.test.ts checks that
// every name listed here is on its screen and that the screen has no unlisted name.
// Renaming a part: add the old name to `moved` so its comments follow. Removing one: its comments show under "Parts that no longer exist".

export type Lab2Part = { id: string; label: string };
export type Lab2Screen = {
  /** The Design Lab key: the screen reads its version from data-d-<key> (lib/labChoice.ts). */
  key: string;
  label: string;
  /** The question on the team page that this screen answers. */
  question: string;
  /** The page to open, and the pages that show this screen. */
  open: string;
  match: RegExp;
  /** Shown through ?preview=<name> (screens that normally need a sign-in, such as sign in and create company). */
  preview?: string;
  /** Part of every page (the menu): offered on any page, after the page's own screen. */
  everywhere?: boolean;
  /** Only visible at phone width: the Lab opens it in the phone frame. */
  phoneOnly?: boolean;
  versions: { value: string; label: string }[];
  /** The screen's source files (for the check in parts.test.ts). */
  files: string[];
  parts: Lab2Part[];
  /** Old part name -> new part name. */
  moved?: Record<string, string>;
};

export const LAB2_SCREENS: Lab2Screen[] = [
  // Ben's order, 30 Nov 2026: the screens he had voted on (votes reset and archived), home and menu first.
  {
    key: 'empty',
    label: 'Empty start (setup intro)',
    question: 'emptypage',
    open: '/sales/empty-preview',
    match: /^\/sales\/empty-preview\/?$/,
    versions: [
      { value: 'A', label: 'A: Numbered steps' },
      { value: 'B', label: 'B: One sentence, one button' },
      { value: 'C', label: 'C: Show the shape' },
      { value: 'D', label: 'D: A picture of the result' },
      { value: 'E', label: 'E: Choose how to start (tiles)' },
      { value: 'F', label: 'F: Say it' },
    ],
    files: ['components/EmptyStart.tsx'],
    parts: [
      { id: 'title', label: 'Title' },
      { id: 'sentence', label: 'Sentence' },
      { id: 'steps', label: 'Ways to start' },
      { id: 'main', label: 'Main button' },
      { id: 'example', label: 'Example of the result' },
      { id: 'ask', label: '"What do you want to do?" box' },
    ],
  },
  {
    key: 'home',
    label: 'Home page',
    question: 'homepage',
    open: '/',
    match: /^\/$/,
    versions: [
      { value: 'A', label: 'A: Attention list (things that need you)' },
      { value: 'B', label: 'B: Role center (actions, figures, counts)' },
      { value: 'C', label: 'C: My work + figures, split' },
      { value: 'D', label: 'D: Briefing in sentences' },
      { value: 'E', label: 'E: Board by urgency' },
      { value: 'F', label: 'F: My blocks (arrange your own)' },
    ],
    files: ['modules/core/HomeNew.tsx', 'modules/core/HomeMore.tsx'],
    parts: [
      { id: 'greeting', label: 'Greeting and date' },
      { id: 'quick', label: 'Quick actions' },
      { id: 'todos', label: 'Things that need you' },
      { id: 'figures', label: 'Figures' },
      { id: 'counts.stock', label: 'Stock counts' },
      { id: 'counts.money', label: 'Money counts' },
      { id: 'recent', label: 'Continue where you left off' },
      { id: 'sample', label: 'Sample figures note' },
      { id: 'customise', label: 'Arrange my home page' },
    ],
  },
  {
    key: 'frame',
    label: 'Menu',
    question: 'menu',
    open: '/',
    match: /^\//,
    everywhere: true,
    versions: [
      { value: 'A', label: 'A: Areas on top (Business Central)' },
      { value: 'B', label: 'B: Left menu, Home / Recent / Pinned' },
      { value: 'C', label: 'C: Search first + icon rail' },
      { value: 'D', label: 'D: Search first + Dynamics navigation pane' },
      { value: 'E', label: 'E: Site map and breadcrumb' },
      { value: 'F', label: 'F: Dock at the bottom' },
    ],
    files: ['components/frame/Frame.tsx'],
    parts: [
      { id: 'bar', label: 'Top bar' },
      { id: 'brand', label: 'Logo' },
      { id: 'search', label: 'Page search' },
      { id: 'account', label: 'Bell and account' },
      { id: 'areas', label: 'Areas on top' },
      { id: 'quick', label: 'Quick links of the area' },
      { id: 'dropdown', label: 'Area drop-down' },
      { id: 'left', label: 'Left menu' },
      { id: 'left.fold', label: 'Fold button' },
      { id: 'left.pinned', label: 'Pinned' },
      { id: 'left.recent', label: 'Recent' },
      { id: 'left.sections', label: 'Sections' },
      { id: 'rail', label: 'Icon rail' },
      { id: 'flyout', label: 'Rail fly-out' },
      { id: 'nav', label: 'Navigation pane' },
      { id: 'nav.favorites', label: 'Favorites' },
      { id: 'nav.recent', label: 'Recent' },
      { id: 'nav.workspaces', label: 'Workspaces' },
      { id: 'nav.modules', label: 'Modules' },
      { id: 'crumbs', label: 'Breadcrumb' },
      { id: 'all-pages', label: '"All pages" button' },
      { id: 'sitemap', label: 'All pages (site map)' },
      { id: 'dock', label: 'Dock' },
      { id: 'dock.panel', label: 'Dock panel' },
    ],
  },
  {
    key: 'phone',
    label: 'Phone menu',
    question: 'phonemenu',
    open: '/',
    match: /^\//,
    everywhere: true,
    phoneOnly: true,
    versions: [
      { value: 'A', label: 'A: Drawer from the menu button' },
      { value: 'B', label: 'B: Bottom tab bar' },
      { value: 'C', label: 'C: Swipe rows of sections and pages' },
      { value: 'D', label: 'D: Round button and sheet' },
      { value: 'E', label: 'E: Section title under the bar' },
      { value: 'F', label: 'F: Icon grid of every page' },
    ],
    files: ['components/frame/Frame.tsx'],
    parts: [
      { id: 'menu-button', label: 'Menu button (☰)' },
      { id: 'tabs', label: 'Bottom tabs' },
      { id: 'sheet', label: 'Sheet of pages' },
      { id: 'swipe', label: 'Swipe rows' },
      { id: 'swipe.sections', label: 'Row of sections' },
      { id: 'swipe.pages', label: 'Row of pages' },
      { id: 'fab', label: 'Round menu button' },
      { id: 'fab.sheet', label: 'Menu sheet' },
      { id: 'title', label: 'Section title' },
      { id: 'title.list', label: 'Sections list' },
      { id: 'grid', label: 'Icon grid' },
    ],
  },
  {
    key: 'signin',
    label: 'Sign in',
    question: 'signin',
    open: '/?preview=sign-in',
    match: /^\/$/,
    preview: 'sign-in',
    versions: [
      { value: 'A', label: 'A: Split' },
      { value: 'B', label: 'B: One step at a time' },
      { value: 'C', label: 'C: Red stage' },
      { value: 'D', label: 'D: Chat, one question at a time' },
      { value: 'E', label: 'E: Account card' },
      { value: 'F', label: 'F: Bottom sheet' },
    ],
    files: ['components/SignInNew.tsx'],
    parts: [
      { id: 'logo', label: 'Logo' },
      { id: 'language', label: 'Language switch' },
      { id: 'title', label: 'Title or question' },
      { id: 'form', label: 'Form' },
      { id: 'email', label: 'Email box' },
      { id: 'password', label: 'Password box' },
      { id: 'submit', label: 'Main button' },
      { id: 'switch', label: 'Create an account / Back to sign in' },
      { id: 'brand', label: 'Brand panel' },
      { id: 'tabs', label: 'Sign in / Create account tabs' },
      { id: 'tagline', label: 'Tagline' },
    ],
  },
  {
    key: 'createco',
    label: 'Create company',
    question: 'createco',
    open: '/?preview=create-company',
    match: /^\/$/,
    preview: 'create-company',
    versions: [
      { value: 'A', label: 'A: Wizard, steps at the side (Dynamics)' },
      { value: 'B', label: 'B: One question at a time' },
      { value: 'C', label: 'C: One page with a live preview' },
      { value: 'D', label: 'D: One sentence' },
      { value: 'E', label: 'E: Name first, defaults folded' },
      { value: 'F', label: 'F: Set-up checklist' },
    ],
    files: ['components/CreateCompanyNew.tsx'],
    parts: [
      { id: 'top', label: 'Top bar' },
      { id: 'title', label: 'Title' },
      { id: 'steps', label: 'Steps' },
      { id: 'form', label: 'Form' },
      { id: 'questions', label: 'Questions' },
      { id: 'language', label: 'Language cards' },
      { id: 'review', label: 'Review' },
      { id: 'actions', label: 'Buttons' },
      { id: 'preview', label: 'Live preview' },
    ],
  },
  {
    key: 'list',
    label: 'List page (Sales orders)',
    question: 'listpage',
    open: '/sales/orders',
    match: /^\/sales\/orders\/?$/,
    versions: [
      { value: 'A', label: 'A: Dynamics list' },
      { value: 'B', label: 'B: List and detail side by side' },
      { value: 'C', label: 'C: Grouped by status' },
      { value: 'D', label: 'D: Board by status' },
      { value: 'E', label: 'E: Dense grid with column filters' },
      { value: 'F', label: 'F: Feed by day' },
    ],
    files: ['modules/sales/SalesNew.tsx', 'modules/sales/SalesListMore.tsx'],
    parts: [
      { id: 'actions', label: 'Action bar' },
      { id: 'actions.new', label: '"New" button' },
      { id: 'search', label: 'Search box' },
      { id: 'views', label: 'View picker' },
      { id: 'table', label: 'Table' },
      { id: 'side', label: 'Selected order' },
      { id: 'board', label: 'Board' },
      { id: 'grid', label: 'Dense grid' },
      { id: 'grid.filters', label: 'Column filters' },
      { id: 'grid.totals', label: 'Totals line' },
      { id: 'feed', label: 'Feed by day' },
    ],
  },
  {
    key: 'doc',
    label: 'Document page (a sales order)',
    question: 'docpage',
    open: '/sales/orders/o1',
    match: /^\/sales\/orders\/(?!new$)[^/]+$/,
    versions: [
      { value: 'A', label: 'A: Dynamics document' },
      { value: 'B', label: 'B: Paper' },
      { value: 'C', label: 'C: Next step first' },
      { value: 'D', label: 'D: Timeline' },
      { value: 'E', label: 'E: Tabs under a fixed header' },
      { value: 'F', label: 'F: Stacked, buttons at the bottom' },
    ],
    files: ['modules/sales/SalesNew.tsx', 'modules/sales/SalesDocMore.tsx'],
    parts: [
      { id: 'back', label: 'Back link' },
      { id: 'title', label: 'Title' },
      { id: 'actions', label: 'Buttons' },
      { id: 'next', label: 'Next step' },
      { id: 'progress', label: 'Progress' },
      { id: 'general', label: 'General' },
      { id: 'lines', label: 'Lines' },
      { id: 'customer', label: 'Customer panel' },
      { id: 'tabs', label: 'Tabs' },
    ],
  },
  {
    key: 'record',
    label: 'Record page (a customer)',
    question: 'recordpage',
    open: '/sales/customers/c1',
    match: /^\/sales\/customers\/[^/]+$/,
    versions: [
      { value: 'A', label: 'A: Dynamics card' },
      { value: 'B', label: 'B: Overview with tabs' },
      { value: 'C', label: 'C: Sheet with related lists' },
      { value: 'D', label: 'D: Contact card' },
      { value: 'E', label: 'E: Customer at a glance' },
      { value: 'F', label: 'F: List beside the record' },
    ],
    files: ['modules/sales/SalesNew.tsx', 'modules/sales/SalesRecordMore.tsx'],
    parts: [
      { id: 'back', label: 'Back link' },
      { id: 'title', label: 'Title' },
      { id: 'tabs', label: 'Tabs' },
      { id: 'stats', label: 'Figures' },
      { id: 'details', label: 'Details' },
      { id: 'orders', label: 'Orders' },
      { id: 'contact', label: 'Call / WhatsApp / Email' },
      { id: 'chart', label: 'Ordered per month' },
      { id: 'status', label: 'Orders by status' },
      { id: 'list', label: 'Customer list' },
    ],
  },
  {
    key: 'form',
    label: 'Form page (a new sales order)',
    question: 'formpage',
    open: '/sales/orders/new',
    match: /^\/sales\/orders\/new$/,
    versions: [
      { value: 'A', label: 'A: Document entry (Dynamics)' },
      { value: 'B', label: 'B: Guided steps' },
      { value: 'C', label: 'C: Quick entry' },
      { value: 'D', label: 'D: Catalogue and cart' },
      { value: 'E', label: 'E: Fill in the paper' },
      { value: 'F', label: 'F: Paste lines' },
    ],
    files: ['modules/trade/OrderFormNew.tsx', 'modules/trade/OrderFormMore.tsx'],
    parts: [
      { id: 'title', label: 'Title' },
      { id: 'actions', label: 'Save button' },
      { id: 'steps', label: 'Steps' },
      { id: 'general', label: 'Customer and warehouse' },
      { id: 'lines', label: 'Lines' },
      { id: 'quick', label: '"Add an item" box' },
      { id: 'totals', label: 'Total' },
      { id: 'catalogue', label: 'Item tiles' },
      { id: 'cart', label: 'Cart' },
      { id: 'paste', label: 'Paste box' },
      { id: 'check', label: 'What was understood' },
    ],
  },
  {
    key: 'report',
    label: 'Report page (Stock report)',
    question: 'reportpage',
    open: '/inventory/report',
    match: /^\/inventory\/report\/?$/,
    versions: [
      { value: 'A', label: 'A: Dynamics report' },
      { value: 'B', label: 'B: Read first' },
      { value: 'C', label: 'C: Chart first' },
      { value: 'D', label: 'D: Matrix of items and warehouses' },
      { value: 'E', label: 'E: What to do' },
      { value: 'F', label: 'F: Paper report' },
    ],
    files: ['modules/inventory/StockReportNew.tsx', 'modules/inventory/StockReportMore.tsx'],
    parts: [
      { id: 'title', label: 'Title' },
      { id: 'filters', label: 'Filters' },
      { id: 'figures', label: 'Figures' },
      { id: 'summary', label: 'Plain-words summary' },
      { id: 'chart', label: 'Bars' },
      { id: 'groups', label: 'Warehouse groups' },
      { id: 'matrix', label: 'Matrix' },
      { id: 'actions-list', label: 'What to do' },
      { id: 'paper', label: 'Paper report' },
      { id: 'print', label: 'Print button' },
    ],
  },
  {
    key: 'settings',
    label: 'Settings',
    question: 'settingspage',
    open: '/settings/all',
    match: /^\/settings\/all\/?$/,
    versions: [
      { value: 'A', label: 'A: Grouped list' },
      { value: 'B', label: 'B: Two panes' },
      { value: 'C', label: 'C: Search first' },
      { value: 'D', label: 'D: Tabs by group' },
      { value: 'E', label: 'E: "I want to…"' },
      { value: 'F', label: 'F: Most used first, then A to Z' },
    ],
    files: ['modules/core/SettingsNew.tsx'],
    parts: [
      { id: 'title', label: 'Title' },
      { id: 'list', label: 'Settings list' },
      { id: 'pane', label: 'Open settings page' },
      { id: 'search', label: 'Search box' },
      { id: 'tabs', label: 'Group tabs' },
      { id: 'most', label: 'Most used' },
    ],
  },
  {
    key: 'approvals',
    label: 'Approvals',
    question: 'approvalspage',
    open: '/inventory/approvals',
    match: /^\/inventory\/approvals\/?$/,
    versions: [
      { value: 'A', label: 'A: Workspace, request beside the list' },
      { value: 'B', label: 'B: One at a time' },
      { value: 'C', label: 'C: Decide in the list' },
      { value: 'D', label: 'D: By person, several at once' },
      { value: 'E', label: 'E: Board' },
      { value: 'F', label: 'F: Oldest first' },
    ],
    files: ['modules/inventory/ApprovalsNew.tsx', 'modules/inventory/ApprovalsMore.tsx'],
    parts: [
      { id: 'title', label: 'Title' },
      { id: 'figures', label: 'Figures' },
      { id: 'filters', label: 'Filter tabs' },
      { id: 'list', label: 'List' },
      { id: 'side', label: 'Selected request' },
      { id: 'card', label: 'Request card' },
      { id: 'decide', label: 'Approve and reject' },
      { id: 'skip', label: 'Skip for now' },
      { id: 'all-requests', label: '"All stock requests" link' },
      { id: 'bulk', label: 'Approve several at once' },
      { id: 'board', label: 'Board' },
    ],
  },
  {
    key: 'rbuild',
    label: 'Report builder',
    question: 'repbuild',
    open: '/reports/demo-report-r1',
    match: /^\/reports\/(new|template\/[^/]+|(?!forecast$|schedules$)[^/]+)$/,
    versions: [
      { value: 'A', label: 'A: Sentence and command bar' },
      { value: 'B', label: 'B: Sentence and a Refine pane' },
      { value: 'C', label: 'C: Answer first' },
    ],
    files: ['modules/reports/BuilderNew.tsx'],
    parts: [
      { id: 'back', label: 'Back link' },
      { id: 'title', label: 'Title' },
      { id: 'actions', label: 'Actions' },
      { id: 'actions.save', label: 'Save button' },
      { id: 'actions.excel', label: 'Excel button' },
      { id: 'actions.pdf', label: 'PDF button' },
      { id: 'actions.print', label: 'Print button' },
      { id: 'actions.alert', label: '"Alert me when" button' },
      { id: 'data', label: 'Data picker' },
      { id: 'sentence', label: 'The sentence (Show … by … for …)' },
      { id: 'dates', label: 'From and to dates' },
      { id: 'chips', label: 'Chips (filters and extras)' },
      { id: 'editor', label: 'Open chip editor' },
      { id: 'chart-type', label: 'Chart type switch' },
      { id: 'chart', label: 'Chart' },
      { id: 'period', label: 'Period line' },
      { id: 'figures', label: 'Big totals' },
      { id: 'table', label: 'Table' },
      { id: 'table.col.*', label: 'Table column' },
      { id: 'totals', label: 'Totals table' },
      { id: 'empty', label: '"No rows" help' },
      { id: 'save-form', label: 'Save form' },
      { id: 'refine', label: 'Refine pane' },
      { id: 'refine.filters', label: 'Refine: Only include' },
      { id: 'refine.also', label: 'Refine: Also show' },
      { id: 'refine.split2', label: 'Refine: Split again' },
      { id: 'refine.order', label: 'Refine: Order and rows' },
    ],
  },
  {
    key: 'rlib',
    label: 'Report library',
    question: 'replib',
    open: '/reports',
    match: /^\/reports\/?$/,
    versions: [
      { value: 'A', label: 'A: Dynamics explorer' },
      { value: 'B', label: 'B: One list' },
      { value: 'C', label: 'C: Columns' },
    ],
    files: ['modules/reports/LibraryNew.tsx'],
    parts: [
      { id: 'title', label: 'Title' },
      { id: 'new', label: '"New report" button' },
      { id: 'search', label: 'Search box' },
      { id: 'count', label: 'Report count' },
      { id: 'areas', label: 'Areas list' },
      { id: 'list', label: 'Report list' },
      { id: 'group.*', label: 'An area of reports' },
      { id: 'side', label: 'Side panel' },
      { id: 'legend', label: 'Legend' },
      { id: 'empty', label: '"No reports" help' },
      { id: 'hint', label: '"No saved reports" hint' },
    ],
  },
  {
    key: 'rfc',
    label: 'Sales forecast',
    question: 'repfc',
    open: '/reports/forecast',
    match: /^\/reports\/forecast\/?$/,
    versions: [
      { value: 'A', label: 'A: Dynamics report' },
      { value: 'B', label: 'B: Read first' },
      { value: 'C', label: 'C: Chart first' },
    ],
    files: ['modules/reports/ForecastNew.tsx'],
    parts: [
      { id: 'back', label: 'Back link' },
      { id: 'title', label: 'Title' },
      { id: 'choices', label: 'Choices bar' },
      { id: 'choices.by', label: '"By" choice' },
      { id: 'choices.horizon', label: '"Forecast for" choice' },
      { id: 'actions.excel', label: 'Excel button' },
      { id: 'actions.print', label: 'Print button' },
      { id: 'figures', label: 'Big figures' },
      { id: 'summary', label: 'Plain-words summary' },
      { id: 'legend', label: 'Chart legend' },
      { id: 'bars', label: 'Bars' },
      { id: 'table', label: 'Table' },
      { id: 'how', label: '"How this is worked out"' },
    ],
  },
];

/** The Lab screens on this address: the page's own screen first, then the menu screens that are part of every page. */
export function screensFor(path: string, search = ''): Lab2Screen[] {
  const preview = new URLSearchParams(search).get('preview');
  if (preview) return LAB2_SCREENS.filter((s) => s.preview === preview);
  const own = LAB2_SCREENS.filter((s) => !s.preview && !s.everywhere && s.match.test(path));
  return [...own, ...LAB2_SCREENS.filter((s) => s.everywhere)];
}
export const screenForPath = (path: string, search = ''): Lab2Screen | null => screensFor(path, search)[0] ?? null;
export const screenByKey = (key: string): Lab2Screen | null => LAB2_SCREENS.find((s) => s.key === key) ?? null;

/** "rbuild.table.col.customer" -> the part's label ("Table column: customer"), or the raw name when it is not listed. */
export function partLabel(screen: Lab2Screen, full: string): string {
  const id = full.startsWith(`${screen.key}.`) ? full.slice(screen.key.length + 1) : full;
  const exact = screen.parts.find((p) => p.id === id);
  if (exact) return exact.label;
  const wild = screen.parts.find((p) => p.id.endsWith('.*') && id.startsWith(p.id.slice(0, -1)));
  return wild ? `${wild.label}: ${id.slice(wild.id.length - 1)}` : id;
}

/** Follows renames (screen.moved) so an old comment lands on the part's current name. */
export const currentPart = (screen: Lab2Screen, part: string): string => {
  const id = part.slice(screen.key.length + 1);
  const to = screen.moved?.[id];
  return to ? `${screen.key}.${to}` : part;
};
