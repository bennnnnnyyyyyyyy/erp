// Which new screens run on REAL data at bellvox-app (Ben, 3 Dec 2026: "a way to see which pages are live"). ONE list, used by the live
// build (bx/Shell.tsx hides what is not live from its menu) and by the Design Lab (lab2: a badge per screen and a filter), so the two can
// never drift. Change a screen's state here in the same commit that wires it to the real API.
//   live:   on real data at bellvox-app (with a plain empty state where the company has no data yet)
//   sample: built in the Lab, still on sample data; hidden from the live menu
//   none:   not built in the new UI yet (the old page opens inside the new frame on the live site, from "All pages")

export type LiveState = 'live' | 'sample' | 'none';

/** Lab screen key (lab2/parts.ts) -> its state on the live site, and its menu address in the new UI. */
export const COVERAGE: Record<string, { state: LiveState; to: string }> = {
  bxhome: { state: 'live', to: '/bx' },
  bxorders: { state: 'live', to: '/bx/sales/orders' },
  bxorder: { state: 'live', to: '/bx/sales/orders' },
  bxcustomers: { state: 'live', to: '/bx/sales/customers' },
  bxcustomer: { state: 'live', to: '/bx/sales/customers' },
  bxinvoices: { state: 'live', to: '/bx/sales/invoices' },
  bxinvoice: { state: 'live', to: '/bx/sales/invoices' },
  bxcollect: { state: 'live', to: '/bx/sales/collect' },
  bxpos: { state: 'live', to: '/bx/buy/orders' },
  bxpo: { state: 'live', to: '/bx/buy/orders' },
  bxbills: { state: 'live', to: '/bx/buy/bills' },
  bxbill: { state: 'live', to: '/bx/buy/bills' },
  bxsuppliers: { state: 'live', to: '/bx/buy/suppliers' },
  bxsupplier: { state: 'live', to: '/bx/buy/suppliers' },
  bxtopay: { state: 'live', to: '/bx/buy/topay' },
  bxitems: { state: 'live', to: '/bx/stock/items' },
  bxitem: { state: 'live', to: '/bx/stock/items' },
  bxonhand: { state: 'live', to: '/bx/stock/onhand' },
  bxrequests: { state: 'live', to: '/bx/stock/requests' },
  bxrequest: { state: 'live', to: '/bx/stock/requests' },
  bxtransfers: { state: 'live', to: '/bx/stock/transfers' },
  bxtransfer: { state: 'live', to: '/bx/stock/transfers' },
  bxcounts: { state: 'live', to: '/bx/stock/counts' },
  bxcount: { state: 'live', to: '/bx/stock/counts' },
  bxpayments: { state: 'live', to: '/bx/money/payments' },
  bxpayment: { state: 'live', to: '/bx/money/payments' },
  bxbank: { state: 'live', to: '/bx/money/bank' },
  bxbankacc: { state: 'live', to: '/bx/money/bank' },
  bxentries: { state: 'live', to: '/bx/acc/entries' },
  bxentry: { state: 'live', to: '/bx/acc/entries' },
  bxaccounts: { state: 'live', to: '/bx/acc/accounts' },
  bxaccount: { state: 'live', to: '/bx/acc/accounts' },
  bxvat: { state: 'live', to: '/bx/acc/vat' },
  bxvatmonth: { state: 'live', to: '/bx/acc/vat' },
  bxreports: { state: 'live', to: '/bx/reports' },
  bxreport: { state: 'live', to: '/bx/reports' },
  bxsettings: { state: 'live', to: '/bx/settings' },
  // Not built in the new UI yet (3 Dec 2026): on the live site "Build a report" opens the old builder inside the new frame.
  bxbuildreport: { state: 'none', to: '/bx/reports/new' },
};

/** Menu addresses in the new UI that are not screens of their own yet ("coming next" pages): hidden on the live site. Recent, Pinned
 *  and Quotes have live pages now (bx/live/pages.tsx, 3 Dec 2026), so none is hidden. */
export const NOT_BUILT_ADDRESSES: string[] = [];

export const liveStateOf = (key: string): LiveState => COVERAGE[key]?.state ?? 'none';

/** Menu addresses the live site hides: every screen not live, and the "coming next" addresses. */
export const LIVE_HIDDEN = new Set([...Object.values(COVERAGE).filter((c) => c.state !== 'live').map((c) => c.to), ...NOT_BUILT_ADDRESSES]);

/** For the deploy note: screens live on real data, out of all the new screens. */
export const coverageCount = () => ({ live: Object.values(COVERAGE).filter((c) => c.state === 'live').length, total: Object.keys(COVERAGE).length });
