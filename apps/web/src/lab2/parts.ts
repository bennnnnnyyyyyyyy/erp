// Design Lab 2 (plan: .temp/2026-11-30-design-lab-2-plan.md, Ben's go 30 Nov 2026). The screens that are in Lab 2 and their named
// parts. A part's name is fixed: it is written in the screen as data-part="<screen>.<part>", and comments, pins and choices are
// stored against it, so they stay on the same part when the screen is rebuilt or the part moves. lab2/parts.test.ts checks that
// every name listed here is on its screen and that the screen has no unlisted name.
// Renaming a part: add the old name to `moved` so its comments follow. Removing one: its comments show under "Parts that no longer exist".

import { KIT_SCREENS } from './kitScreens';
import { L, N } from './l10n';
import { ONLY_D } from '../bx/picks';
import { ALT_LABELS } from '../bx/alt/labels';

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
  /** Why its parts cannot be taken from another version (step 2, mixing), when they cannot: the tweaks still work. */
  noMix?: string;
  versions: { value: string; label: string }[];
  /** The screen's source files (for the check in parts.test.ts). */
  files: string[];
  parts: Lab2Part[];
  /** Old part name -> new part name. */
  moved?: Record<string, string>;
  /** The version is part of the address (the Directions' jobs, 1 Dec 2026): the panel follows the address, and a version opens it. */
  pathVer?: { from: (path: string) => string | null; to: (v: string) => string };
};

/** The three Directions (Ben's GO, 1 Dec 2026): each job's versions are the directions, and the direction is in the address. */
const DIRECTION_VERSIONS = [
  { value: 'A', label: 'A: Just tell me what to do' },
  { value: 'B', label: 'B: Ask it' },
  { value: 'C', label: 'C: My work, simply' },
];
const dirPath = (job: string): NonNullable<Lab2Screen['pathVer']> => ({
  from: (path) => /^\/directions\/([abc])(?:\/|$)/.exec(path)?.[1]?.toUpperCase() ?? null,
  to: (v) => `/directions/${v.toLowerCase()}/${job}`,
});

/** The new ERP screens' shared list and record pages (bx kit): three versions each, the same parts for every area. */
const BX_LIST_VERSIONS = [{ value: 'A', label: 'A: List with filters and a side panel' }, { value: 'B', label: 'B: List beside the details' }, { value: 'C', label: 'C: Grouped by status' }];
const BX_REC_VERSIONS = [{ value: 'A', label: 'A: Sections and a side panel' }, { value: 'B', label: 'B: Paper and a next-step card' }, { value: 'C', label: 'C: Summary and tabs' }];
const BX_LIST_PARTS = [{ id: 'title', label: 'Title and view' }, { id: 'actions', label: 'Command bar' }, { id: 'band', label: 'Page band' }, { id: 'filters', label: 'Filter pane' }, { id: 'table', label: 'The rows' }, { id: 'side', label: 'Side panel' }, { id: 'views', label: 'Status chips' }];
const BX_REC_PARTS = [{ id: 'title', label: 'Title' }, { id: 'actions', label: 'Command bar' }, { id: 'next', label: 'Next step' }, { id: 'general', label: 'General' }, { id: 'lines', label: 'Lines' }, { id: 'totals', label: 'Totals' }, { id: 'side', label: 'Side panel' }];
const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\/]/g, (m) => `\\${m}`);
/** Screens with a version D: the page's own design, beside the versions Ben picked from (1 Dec 2026). */
const WITH_D = new Set(['bxitems', 'bxonhand', 'bxrequests', 'bxcustomers', 'bxinvoices', 'bxinvoice', 'bxpos', 'bxpo', 'bxsuppliers', 'bxsupplier', 'bxreports', 'bxreport']);
const D_VERSION = { value: 'D', label: 'D: Designed for this page' };
// Screens Ben kept to D alone (ONLY_D, bx/picks.ts) offer only D.
/** Versions Ben asked to replace (2 Dec 2026, accounts: "I like D and F, replace A and B"): hidden from the Lab list. */
const HIDDEN: Record<string, string[]> = { bxaccounts: ['A', 'B'] };
const withD = (key: string, v: { value: string; label: string }[]) => (ONLY_D.has(key) ? [D_VERSION] : WITH_D.has(key) ? [...v, D_VERSION] : v).filter((x) => !HIDDEN[key]?.includes(x.value));
/** A screen's new versions (bx/alt, Ben 2 Dec 2026: three new, ERP-informed versions per screen), after the ones it had. */
const withAlts = (key: string, v: { value: string; label: string }[]) => [...v, ...(ALT_LABELS[key] ?? []).map(({ value, label }) => ({ value, label }))];
function bxList(key: string, label: string, base: string): Lab2Screen {
  return { key, label, question: key, open: base, match: new RegExp(`^${esc(base)}/?$`), versions: withAlts(key, withD(key, BX_LIST_VERSIONS)), files: ['bx/kit/BxList.tsx'], parts: BX_LIST_PARTS };
}
function bxRecord(key: string, label: string, base: string, sample: string): Lab2Screen {
  return { key, label, question: key, open: `${base}/${sample}`, match: new RegExp(`^${esc(base)}/(?!new/?$)[^/]+/?$`), versions: withAlts(key, withD(key, BX_REC_VERSIONS)), files: ['bx/kit/BxRecord.tsx'], parts: BX_REC_PARTS };
}

/** New pages of their own (3 Dec 2026: "who to call today", "who to pay"): one version until Ben asks for more. */
export const SINGLE = new Set(['bxcollect', 'bxtopay', 'bxbuildreport']);

export const LAB2_SCREENS: Lab2Screen[] = [
  {
    // The new ERP screens (bx, 1 Dec 2026): the Lab's front page. Only these take picks and comments; the rest is the archive.
    key: 'bxhome',
    label: "Home: the owner's role centre",
    question: 'bxhome',
    open: '/bx',
    match: /^\/bx\/?$/,
    versions: withAlts('bxhome', [
      { value: 'A', label: 'A: Figures, then needs you and counts' },
      { value: 'B', label: 'B: Count tiles first' },
      { value: 'C', label: 'C: Figures and chart on top, needs you on the side' },
      { value: 'D', label: 'D: Needs you first' },
      { value: 'E', label: 'E: Money left, operations right' },
    ]),
    files: ['bx/RoleCentre.tsx'],
    parts: [
      { id: 'head', label: 'Greeting' }, { id: 'actions', label: 'Actions bar' }, { id: 'kpis', label: 'Key figures' },
      { id: 'needs', label: 'Needs you' }, { id: 'cues', label: 'Counts' }, { id: 'insights', label: 'Insights' },
    ],
  },
  {
    key: 'bxorders',
    label: 'Sales orders: the list',
    question: 'bxorders',
    open: '/bx/sales/orders',
    match: /^\/bx\/sales\/orders\/?$/,
    versions: withAlts('bxorders', [
      { value: 'A', label: 'A: List with filters and a side panel' },
      { value: 'B', label: 'B: List beside the order' },
      { value: 'C', label: 'C: Grouped by status' },
    ]),
    files: ['bx/SalesOrders.tsx'],
    parts: [
      { id: 'title', label: 'Title and view' }, { id: 'actions', label: 'Command bar' }, { id: 'filters', label: 'Filter pane' },
      { id: 'table', label: 'The orders' }, { id: 'side', label: 'Side panel' }, { id: 'views', label: 'Status chips' },
    ],
  },
  {
    key: 'bxorder',
    label: 'A sales order',
    question: 'bxorder',
    open: '/bx/sales/orders/o2',
    match: /^\/bx\/sales\/orders\/(?!new\/?$)[^/]+\/?$/,
    versions: withAlts('bxorder', [
      { value: 'A', label: 'A: Document with sections and a side panel' },
      { value: 'B', label: 'B: Paper with a next-step card' },
      { value: 'C', label: 'C: Summary and tabs' },
    ]),
    files: ['bx/SalesOrder.tsx'],
    parts: [
      { id: 'title', label: 'Title' }, { id: 'actions', label: 'Command bar' }, { id: 'next', label: 'Next step' },
      { id: 'general', label: 'General' }, { id: 'lines', label: 'Lines' }, { id: 'totals', label: 'Totals' },
      { id: 'side', label: 'Side panel' }, { id: 'tabs', label: 'Tabs' },
    ],
  },
  bxList('bxcustomers', 'Customers', '/bx/sales/customers'),
  bxRecord('bxcustomer', 'A customer', '/bx/sales/customers', 'c1'),
  bxList('bxinvoices', 'Invoices', '/bx/sales/invoices'),
  bxRecord('bxinvoice', 'An invoice', '/bx/sales/invoices', 'i-p1'),
  bxList('bxpos', 'Purchase orders', '/bx/buy/orders'),
  bxRecord('bxpo', 'A purchase order', '/bx/buy/orders', 'p1'),
  bxList('bxbills', 'Supplier bills', '/bx/buy/bills'),
  bxRecord('bxbill', 'A supplier bill', '/bx/buy/bills', 'b-pp1'),
  bxList('bxsuppliers', 'Suppliers', '/bx/buy/suppliers'),
  bxRecord('bxsupplier', 'A supplier', '/bx/buy/suppliers', 's1'),
  bxList('bxitems', 'Items', '/bx/stock/items'),
  bxRecord('bxitem', 'An item', '/bx/stock/items', 'i1'),
  bxList('bxonhand', 'Stock on hand', '/bx/stock/onhand'),
  bxList('bxrequests', 'Stock requests', '/bx/stock/requests'),
  bxRecord('bxrequest', 'A stock request', '/bx/stock/requests', 'r2'),
  bxList('bxtransfers', 'Transfers', '/bx/stock/transfers'),
  bxRecord('bxtransfer', 'A transfer', '/bx/stock/transfers', 'pt1'),
  bxList('bxcounts', 'Stock counts', '/bx/stock/counts'),
  bxRecord('bxcount', 'A stock count', '/bx/stock/counts', 'pc1'),
  bxList('bxpayments', 'Payments', '/bx/money/payments'),
  bxRecord('bxpayment', 'A payment', '/bx/money/payments', 'pin-i-p12'),
  bxList('bxbank', 'Bank and cash', '/bx/money/bank'),
  bxRecord('bxbankacc', 'A bank account', '/bx/money/bank', 'a1102'),
  bxList('bxentries', 'Journal entries', '/bx/acc/entries'),
  bxRecord('bxentry', 'A journal entry', '/bx/acc/entries', 'e2'),
  bxList('bxaccounts', 'Accounts and balances', '/bx/acc/accounts'),
  bxRecord('bxaccount', 'An account', '/bx/acc/accounts', 'a1102'),
  bxList('bxvat', 'VAT months', '/bx/acc/vat'),
  bxRecord('bxvatmonth', 'A VAT month', '/bx/acc/vat', `${new Date().getFullYear()}-${String(new Date().getMonth()).padStart(2, '0')}`),
  bxList('bxreports', 'Reports', '/bx/reports'),
  bxRecord('bxreport', 'A report', '/bx/reports', 'income'),
  // Not built yet (badge "Not built"): needs versions. On the live site the old builder opens inside the new frame.
  { key: 'bxbuildreport', label: 'Build a report', question: 'bxbuildreport', open: '/bx/soon/buildReport', match: /^\/bx\/soon\/buildReport\/?$/,
    versions: withAlts('bxbuildreport', [{ value: 'A', label: 'A: needs versions' }]), files: ['bx/areas/reports.tsx'], parts: [] },
  // Settings (Ben, 2 Dec 2026: "all 3 settings versions are shit"): designed from scratch as whole-Settings approaches (bx/alt/settings),
  // one screen for the settings home and every group in it. The kit versions A-C are in the archive below.
  { key: 'bxcollect', label: 'Who to call today', question: 'bxcollect', open: '/bx/sales/collect', match: /^\/bx\/sales\/collect\/?$/,
    versions: withAlts('bxcollect', []), files: ['bx/kit/BxList.tsx'], parts: BX_LIST_PARTS },
  { key: 'bxtopay', label: 'Who to pay', question: 'bxtopay', open: '/bx/buy/topay', match: /^\/bx\/buy\/topay\/?$/,
    versions: withAlts('bxtopay', []), files: ['bx/kit/BxList.tsx'], parts: BX_LIST_PARTS },
  { key: 'bxsettings', label: 'Settings', question: 'bxsettings', open: '/bx/settings', match: /^\/bx\/settings(\/[^/]+)?\/?$/,
    versions: withAlts('bxsettings', []), files: ['bx/alt/settings/pages.tsx'], parts: [{ id: 'title', label: 'Title' }, { id: 'groups', label: 'Setting groups' }, { id: 'edit', label: 'Where you change it' }, { id: 'preview', label: 'Live preview' }] },
  // Archive: the kit settings (A-C), moved away on 2 Dec 2026.
  bxList('oldsettings', 'Settings (old kit, A-C)', '/bx/settings-old'),
  bxRecord('oldsetting', 'A setting (old kit, A-C)', '/bx/settings-old', 'approvals'),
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
    key: 'dirjob1',
    label: 'Job 1: Morning check',
    question: 'dirjob1',
    open: '/directions/a/job1',
    match: /^\/directions\/[abc](\/job1)?\/?$/,
    versions: DIRECTION_VERSIONS,
    files: [],
    parts: [],
    pathVer: dirPath('job1'),
  },
  {
    key: 'dirjob2',
    label: 'Job 2: Sell and send the invoice',
    question: 'dirjob2',
    open: '/directions/a/job2',
    match: /^\/directions\/[abc]\/job2\/?$/,
    versions: DIRECTION_VERSIONS,
    files: [],
    parts: [],
    pathVer: dirPath('job2'),
  },
  {
    key: 'dirjob3',
    label: 'Job 3: Ask for stock, get it approved, send it out',
    question: 'dirjob3',
    open: '/directions/a/job3',
    match: /^\/directions\/[abc]\/job3\/?$/,
    versions: DIRECTION_VERSIONS,
    files: [],
    parts: [],
    pathVer: dirPath('job3'),
  },
  {
    key: 'dirjob4',
    label: 'Job 4: Receive goods from a supplier',
    question: 'dirjob4',
    open: '/directions/a/job4',
    match: /^\/directions\/[abc]\/job4\/?$/,
    versions: DIRECTION_VERSIONS,
    files: [],
    parts: [],
    pathVer: dirPath('job4'),
  },
  {
    key: 'dirjob5',
    label: 'Job 5: Get paid or pay a bill',
    question: 'dirjob5',
    open: '/directions/a/job5',
    match: /^\/directions\/[abc]\/job5\/?$/,
    versions: DIRECTION_VERSIONS,
    files: [],
    parts: [],
    pathVer: dirPath('job5'),
  },
  {
    key: 'directions',
    label: 'Directions: three ways to run the business',
    question: 'directions',
    open: '/directions',
    match: /^\/directions(\/|$)/,
    versions: [
      { value: 'A', label: 'A: Just tell me what to do' },
      { value: 'B', label: 'B: Ask it' },
      { value: 'C', label: 'C: My work, simply' },
    ],
    files: ['directions/Directions.tsx', 'directions/DirA.tsx', 'directions/DirB.tsx', 'directions/DirC.tsx'],
    parts: [
      { id: 'choose', label: 'The three ways' },
      { id: 'strip', label: 'Top strip' },
      { id: 'a', label: 'Direction A' },
      { id: 'b', label: 'Direction B' },
      { id: 'c', label: 'Direction C' },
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
      { value: 'H', label: 'H: Owner first: answer strip, then decisions' },
      { value: 'I', label: 'I: Owner first: cards in question order' },
      { value: 'J', label: 'J: Owner first: morning briefing' },
      { value: 'K', label: 'K: Owner first: cash panel and decisions column' },
      { value: 'L', label: 'L: Owner first: phone stack' },
    ],
    files: ['modules/core/HomeNew.tsx', 'modules/core/HomeMore.tsx', 'modules/core/HomeOwner.tsx'],
    parts: [
      { id: 'greeting', label: 'Greeting and date' },
      { id: 'quick', label: 'Quick actions' },
      { id: 'todos', label: 'Things that need you' },
      { id: 'figures', label: 'Figures' },
      { id: 'counts.stock', label: 'Stock counts' },
      { id: 'counts.money', label: 'Money counts' },
      { id: 'recent', label: 'Continue where you left off' },
      { id: 'reports', label: 'Reports and insights shortcuts' },
      { id: 'chart', label: 'Chart you choose' },
      { id: 'answer', label: 'Am I OK? (cash)' },
      { id: 'money', label: 'Am I making money?' },
      { id: 'decide', label: 'What needs me now?' },
      { id: 'due', label: 'What is due soon?' },
      { id: 'top', label: 'Top customers and best sellers' },
      { id: 'sample', label: 'Sample figures note' },
      { id: 'customise', label: 'Arrange my home page' },
    ],
  },
  {
    key: 'frame',
    noMix: 'The menu’s parts belong to each version’s layout. Use the version letters (A–G) for the menu, then tweak its parts.',
    label: 'Menu',
    question: 'menu',
    open: '/',
    match: /^\//,
    everywhere: true,
    versions: [
      { value: 'A', label: 'A: Areas on top (Business Central)' },
      { value: 'B', label: 'B: Left menu, Home / Recent / Pinned' },
      { value: 'C', label: 'C: Search first + icon rail that opens into B' },
      { value: 'D', label: 'D: Search first + Dynamics navigation pane' },
      { value: 'E', label: 'E: Site map and breadcrumb' },
      { value: 'F', label: 'F: Dock at the bottom' },
      { value: 'G', label: 'G: C that opens into B, more life' },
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
    noMix: 'The menu’s parts belong to each version’s layout. Use the version letters (A–G) for the menu, then tweak its parts.',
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
      { id: 'country', label: 'Where the company works' },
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
    key: 'clerk',
    label: 'Send goods out (phone)',
    question: 'clerkform',
    open: '/inventory/requests/new',
    match: /^\/inventory\/requests\/new\/?$/,
    versions: [
      { value: 'A', label: 'A: Phone form' },
      { value: 'B', label: 'B: Steps' },
      { value: 'C', label: 'C: Items first' },
      { value: 'D', label: 'D: Send the same again' },
      { value: 'E', label: 'E: Big tiles' },
      { value: 'F', label: 'F: Type or scan codes' },
    ],
    files: ['modules/inventory/RequestNew.tsx'],
    parts: [
      { id: 'title', label: 'Title or question' },
      { id: 'warehouse', label: 'From which warehouse' },
      { id: 'items', label: 'Items' },
      { id: 'lines', label: 'Chosen items' },
      { id: 'reason', label: 'Reason' },
      { id: 'submit', label: 'Submit bar' },
      { id: 'again', label: 'Send the same again' },
      { id: 'code', label: 'Code box' },
    ],
  },
  {
    key: 'confirm',
    label: 'Confirm a risky action (Cancel order)',
    question: 'confirmstyle',
    open: '/sales/orders/o2?lab2screen=confirm',
    match: /^\/sales\/orders\/(?!new$)[^/]+$/,
    versions: [
      { value: 'A', label: 'A: Ask in place' },
      { value: 'B', label: 'B: Dialog' },
      { value: 'C', label: 'C: Undo' },
      { value: 'D', label: 'D: Press and hold' },
      { value: 'E', label: 'E: Type to confirm' },
      { value: 'F', label: 'F: Slide to confirm' },
    ],
    files: ['components/FormToggle.tsx'],
    parts: [
      { id: 'button', label: 'The risky button' },
      { id: 'question', label: 'The question in place' },
      { id: 'dialog', label: 'The dialog' },
      { id: 'undo', label: 'Undo bar' },
      { id: 'hold', label: 'Hold button' },
      { id: 'type', label: 'Type to confirm' },
      { id: 'slide', label: 'Slide to confirm' },
    ],
  },
  {
    key: 'journal',
    label: 'Journal entry (Accounting)',
    question: 'journalpage',
    open: '/accounting/journals/new',
    match: /^\/accounting\/journals\/(new|[^/]+\/edit)\/?$/,
    versions: [
      { value: 'A', label: 'A: Dynamics journal, preview posting' },
      { value: 'B', label: 'B: Two sides, debit and credit' },
      { value: 'C', label: 'C: Simple, from one account to another' },
      { value: 'D', label: 'D: T-accounts' },
      { value: 'E', label: 'E: Start from a common entry' },
      { value: 'F', label: 'F: Paste lines' },
    ],
    files: ['modules/accounting/JournalFormNew.tsx', 'modules/accounting/JournalMore.tsx'],
    parts: [
      { id: 'title', label: 'Title' },
      { id: 'actions', label: 'Buttons' },
      { id: 'general', label: 'General' },
      { id: 'lines', label: 'Lines' },
      { id: 'totals', label: 'Balance' },
      { id: 'sentence', label: 'The sentence' },
      { id: 'taccounts', label: 'T-accounts' },
      { id: 'starters', label: 'Common entries' },
      { id: 'paste', label: 'Paste box' },
      { id: 'check', label: 'What was understood' },
    ],
  },
  {
    key: 'tb',
    label: 'Trial balance (Accounting)',
    question: 'tbpage',
    open: '/accounting/trial-balance',
    match: /^\/accounting\/trial-balance\/?$/,
    versions: [
      { value: 'A', label: 'A: Dynamics report, folding groups' },
      { value: 'B', label: 'B: Read first' },
      { value: 'C', label: 'C: Accountant’s sheet, tree' },
      { value: 'D', label: 'D: Two statements' },
      { value: 'E', label: 'E: Find an account' },
      { value: 'F', label: 'F: Where the balances are (bars)' },
    ],
    files: ['modules/accounting/TrialBalanceNew.tsx', 'modules/accounting/TrialBalanceMore.tsx'],
    parts: [
      { id: 'title', label: 'Title' },
      { id: 'filters', label: 'Period and buttons' },
      { id: 'figures', label: 'Figures strip' },
      { id: 'table', label: 'The table' },
      { id: 'read', label: 'The plain sentences' },
      { id: 'moved', label: 'What moved most' },
      { id: 'treebar', label: 'Open, close and the balance check' },
      { id: 'check', label: 'The balance check' },
      { id: 'sheet', label: 'Balance sheet accounts' },
      { id: 'pl', label: 'Profit and loss accounts' },
      { id: 'search', label: 'Search' },
      { id: 'kinds', label: 'Kind chips' },
      { id: 'list', label: 'The list' },
      { id: 'bars', label: 'The bars' },
    ],
  },
  {
    key: 'vatmonth',
    label: 'VAT month (Money)',
    question: 'vatpage',
    open: '/finance/vat',
    match: /^\/finance\/vat\/?$/,
    versions: [
      { value: 'A', label: 'A: Dynamics period, status path' },
      { value: 'B', label: 'B: Like the return, numbered boxes' },
      { value: 'C', label: 'C: Twelve months in one list' },
      { value: 'D', label: 'D: Checklist to close the month' },
      { value: 'E', label: 'E: Where the VAT comes from' },
      { value: 'F', label: 'F: Documents first' },
    ],
    files: ['modules/finance/VatMonthNew.tsx', 'modules/finance/VatMonthMore.tsx'],
    parts: [
      { id: 'title', label: 'Month and arrows' },
      { id: 'steps', label: 'Open, closed, paid path' },
      { id: 'tools', label: 'Status and buttons' },
      { id: 'messages', label: 'Notes and warnings' },
      { id: 'figures', label: 'Figures strip' },
      { id: 'actions', label: 'Close or pay' },
      { id: 'sales', label: 'Sales table' },
      { id: 'purchases', label: 'Purchases table' },
      { id: 'documents', label: 'Documents' },
      { id: 'boxes', label: 'Return boxes' },
      { id: 'side', label: 'Status side panel' },
      { id: 'year', label: 'Twelve months' },
      { id: 'checklist', label: 'Checklist' },
      { id: 'sum', label: 'Output, input and result' },
      { id: 'sections', label: 'Sections as bars' },
      { id: 'chips', label: 'Section chips' },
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
      { value: 'D', label: 'D: The printed page' },
      { value: 'E', label: 'E: Chart first' },
      { value: 'F', label: 'F: Step by step' },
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
      { id: 'steps', label: 'Steps' },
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
      { value: 'D', label: 'D: Mine first' },
      { value: 'E', label: 'E: Browse in columns' },
      { value: 'F', label: 'F: A to Z' },
    ],
    files: ['modules/reports/LibraryNew.tsx', 'modules/reports/LibraryMore.tsx'],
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
      { id: 'mine', label: 'Pinned and recent' },
      { id: 'letters', label: 'Letter bar' },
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
      { value: 'D', label: 'D: Up and down' },
      { value: 'E', label: 'E: Small lines per row' },
      { value: 'F', label: 'F: Ranked, with shares' },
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
      { id: 'updown', label: 'Going up and down' },
      { id: 'spark', label: 'Table with small lines' },
      { id: 'ranked', label: 'Ranked list' },
    ],
  },
  // Pages built with the page kits (every page in 5+ versions, 1 Dec 2026).
  ...KIT_SCREENS,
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
/** A note on the whole screen, not on one part (Ben, 30 Nov: "general notes"). Stored like a comment, with the part `<screen>.whole`. */
export const WHOLE = 'whole';
export const wholeOf = (screen: Lab2Screen) => `${screen.key}.${WHOLE}`;
export const isWhole = (part: string) => part.endsWith(`.${WHOLE}`);

export function partLabel(screen: Lab2Screen, full: string): string {
  if (isWhole(full)) return L('The whole screen');
  const id = full.startsWith(`${screen.key}.`) ? full.slice(screen.key.length + 1) : full;
  const exact = screen.parts.find((p) => p.id === id);
  if (exact) return N(exact.label);
  const wild = screen.parts.find((p) => p.id.endsWith('.*') && id.startsWith(p.id.slice(0, -1)));
  return wild ? `${N(wild.label)}: ${id.slice(wild.id.length - 1)}` : id;
}

/** Follows renames (screen.moved) so an old comment lands on the part's current name. */
export const currentPart = (screen: Lab2Screen, part: string): string => {
  const id = part.slice(screen.key.length + 1);
  const to = screen.moved?.[id];
  return to ? `${screen.key}.${to}` : part;
};
