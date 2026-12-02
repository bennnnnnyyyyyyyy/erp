// Ben's picks from the Lab (store, read 2 Dec 2026): each screen opens on the version he chose. A screen he has not voted on opens on
// B, his pattern for lists and records. Update this when he votes again (the Lab still lets him switch).
export type Ver = 'A' | 'B' | 'C' | 'D' | 'E';
export const PICKS: Record<string, Ver> = {
  bxhome: 'A', bxorders: 'B', bxorder: 'B', bxcustomers: 'A', bxcustomer: 'B', bxinvoices: 'D', bxinvoice: 'D',
  bxitems: 'D', bxitem: 'B', bxonhand: 'D', bxpos: 'D', bxpo: 'D', bxsuppliers: 'D', bxsupplier: 'D', bxbill: 'B',
  bxrequests: 'D', bxrequest: 'A', bxtransfer: 'B',
  bxreports: 'D', bxreport: 'D',
};
/** Screens that keep only version D. Ben, 1 Dec 2026, on Reports and A report: "nuke options a b and c, D is more like what i
 *  need". The Lab offers them only D and the pages always show D. */
export const ONLY_D = new Set(['bxreports', 'bxreport']);
export const pick = (key: string): 'A' | 'B' | 'C' | 'D' => (ONLY_D.has(key) ? 'D' : (PICKS[key] as 'A' | 'B' | 'C' | 'D' | undefined) ?? 'B');
