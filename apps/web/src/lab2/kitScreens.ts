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
const exact = (path: string) => new RegExp(`^${path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/?$`);

/** A list page in the list kit. */
function list(key: string, label: string, open: string): Lab2Screen {
  return { key, label, question: `kit-${key}`, open, match: exact(open), versions: LIST_VERSIONS, files: ['modules/kit/ListKit.tsx'], parts: LIST_PART_LABELS };
}

export const KIT_SCREENS: Lab2Screen[] = [
  // Sales
  list('customers', 'Customers (Sell)', '/sales/customers'),
  list('salesinvoices', 'Sales invoices (Sell)', '/sales/invoices'),
  list('prices', 'Prices (Sell)', '/sales/prices'),
  list('onlineorders', 'Online orders (Sell)', '/sales/online-orders'),
];
