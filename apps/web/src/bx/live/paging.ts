import { api } from '../../lib/api';

// Lists the API gives a page at a time (?offset=, apps/api/src/lib/paging.ts pageRange): the new screens read every page, as the old
// lists do with "Show more" (tester #20, 3 Dec 2026: sales orders and stock requests stopped at 200, journals at 300). Read only;
// at most 50 pages per list. The page sizes are the API's own (a full page means there may be more).

/** The page size of each paged list the new screens read. */
export const PAGE = {
  orders: 200, invoices: 200, requests: 200, transfers: 200, adjustments: 200, purchaseOrders: 200,
  bills: 250, payments: 300, entries: 300, ledger: 500,
} as const;
const MAX_PAGES = 50;

const asList = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const withOffset = (path: string, n: number) => `${path}${path.includes('?') ? '&' : '?'}offset=${n}`;

/** The pages after a first page already read: [] when the first page was not full. Stops at a short page, at 50 pages in all, or
 *  at a failed call (what was read so far is kept). */
export async function restPages<T>(path: string, size: number, firstLength: number): Promise<T[]> {
  const out: T[] = [];
  if (firstLength < size) return out;
  for (let k = 1; k < MAX_PAGES; k++) {
    let page: unknown[];
    try { page = asList(await api<unknown>(withOffset(path, k * size))); } catch { break; }
    out.push(...(page as T[]));
    if (page.length < size) break;
  }
  return out;
}

/** Every page of a list (first page included). Throws only when the first page fails. */
export async function allPages<T>(path: string, size: number): Promise<T[]> {
  const first = asList(await api<unknown>(path)) as T[];
  return [...first, ...(await restPages<T>(path, size, first.length))];
}

/** Rows of `more` whose id is not in `have` (a row added while the pages were read shifts the pages by one). */
export function addNew<T extends { id: string | number }>(have: T[], more: T[]): T[] {
  if (!more.length) return have;
  const seen = new Set(have.map((x) => x.id));
  return [...have, ...more.filter((x) => !seen.has(x.id))];
}
