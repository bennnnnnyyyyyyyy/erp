// Home page tiles (20 Nov meeting; sql/136). A layout is an ordered list of tiles; the same kind may appear more than once (each copy has
// its own id and settings). The database checks only the shape; the API checks the kind against this list. The new UI draws them.

export const HOME_TILE_KINDS = [
  'sales', // sales in the period
  'profit', // profit in the period
  'cash', // money in the bank and cash accounts
  'receivables', // what customers owe
  'payables', // what we owe suppliers
  'overdue_invoices', // customer invoices past their due date
  'top_products', // settings.by: value | qty | margin
  'low_stock', // items at or below their reorder level
  'expiry', // batches inside their warning days or expired
  'stock_value', // cost and estimated worth (screen only)
  'pending_approvals', // requests waiting for the person
  'tasks', // the person's open tasks
] as const;
export type HomeTileKind = (typeof HOME_TILE_KINDS)[number];

export type HomeTile = { id: string; kind: HomeTileKind; hidden: boolean; settings: Record<string, unknown> };

/** The built-in layout, used when neither the company nor the person has saved one. */
export const DEFAULT_HOME_TILES: HomeTile[] = [
  { id: 'sales', kind: 'sales', hidden: false, settings: { period: 'this_month' } },
  { id: 'profit', kind: 'profit', hidden: false, settings: { period: 'this_month' } },
  { id: 'cash', kind: 'cash', hidden: false, settings: {} },
  { id: 'receivables', kind: 'receivables', hidden: false, settings: {} },
  { id: 'payables', kind: 'payables', hidden: false, settings: {} },
  { id: 'top_products', kind: 'top_products', hidden: false, settings: { by: 'value', period: 'this_month' } },
  { id: 'low_stock', kind: 'low_stock', hidden: false, settings: {} },
  { id: 'expiry', kind: 'expiry', hidden: false, settings: {} },
];

export const isHomeTileKind = (k: unknown): k is HomeTileKind =>
  typeof k === 'string' && (HOME_TILE_KINDS as readonly string[]).includes(k);

/** Checks a layout from a request: a list of at most 40 tiles with known kinds and unique ids. Returns an error text or null. */
export function homeTilesProblem(tiles: unknown): string | null {
  if (!Array.isArray(tiles)) return 'tiles must be a list';
  if (tiles.length > 40) return 'at most 40 tiles';
  const ids = new Set<string>();
  for (const t of tiles) {
    if (!t || typeof t !== 'object' || Array.isArray(t)) return 'each tile must be an object';
    const { id, kind, hidden, settings } = t as Record<string, unknown>;
    if (typeof id !== 'string' || id.length < 1 || id.length > 40) return 'each tile needs an id (1 to 40 characters)';
    if (ids.has(id)) return `two tiles have the id ${id}`;
    ids.add(id);
    if (!isHomeTileKind(kind)) return `unknown tile kind: ${String(kind)}`;
    if (hidden !== undefined && typeof hidden !== 'boolean') return 'hidden must be true or false';
    if (settings !== undefined && (!settings || typeof settings !== 'object' || Array.isArray(settings)))
      return 'settings must be an object';
  }
  return null;
}
