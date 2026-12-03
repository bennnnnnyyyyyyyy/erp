// Ben's picks from the Lab (store, read 2 Dec 2026, evening): each screen opens on the version he chose. A screen he has not voted on
// opens on B, his pattern for lists and records. Update this when he votes again (the Lab still lets him switch). Picks are his
// current favourite, not final.
export type Ver = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' | 'K' | 'L';
export const PICKS: Record<string, Ver> = {
  bxhome: 'A', bxorders: 'B', bxorder: 'B', bxcustomers: 'D', bxcustomer: 'D', bxinvoices: 'D', bxinvoice: 'D',
  bxitems: 'D', bxitem: 'B', bxonhand: 'D', bxpos: 'D', bxpo: 'D', bxsuppliers: 'D', bxsupplier: 'D', bxbill: 'B',
  bxrequests: 'D', bxrequest: 'A', bxtransfer: 'B', bxcount: 'D',
  bxpayments: 'E', bxpayment: 'F', bxbankacc: 'F', bxentries: 'F', bxentry: 'E', bxvat: 'E', bxvatmonth: 'F',
  bxsettings: 'F', bxreports: 'D', bxreport: 'G',
};
/** Screens that keep only version D among the shared-kit versions. Ben, 1 Dec 2026, on Reports and A report: "nuke options a b and
 *  c, D is more like what i need". The kit pages always show D; the new versions (E-G) still come from bx/alt. */
export const ONLY_D = new Set(['bxreports', 'bxreport']);
type Kit = 'A' | 'B' | 'C' | 'D';
const KIT: readonly string[] = ['A', 'B', 'C', 'D'];
/** The shared-kit version a screen opens on. A pick of a new version (E and later) is shown by bx/alt/gate; the kit falls back to B. */
export const pick = (key: string): Kit => {
  if (ONLY_D.has(key)) return 'D';
  const p = PICKS[key];
  return p && KIT.includes(p) ? (p as Kit) : 'B';
};
