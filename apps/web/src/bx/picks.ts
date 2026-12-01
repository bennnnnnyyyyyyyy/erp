// Ben's picks from the Lab (store, 1 Dec 2026): each screen opens on the version he chose. A screen he has not voted on opens on
// B, his pattern for lists and records. Update this when he votes again (the Lab still lets him switch).
export const PICKS: Record<string, 'A' | 'B' | 'C' | 'D' | 'E'> = {
  bxhome: 'A', bxorders: 'B', bxorder: 'B', bxcustomers: 'A', bxinvoice: 'B',
  bxitems: 'A', bxitem: 'B', bxonhand: 'A', bxpos: 'A', bxpo: 'A', bxsupplier: 'A', bxrequests: 'A', bxrequest: 'A',
};
export const pick = (key: string): 'A' | 'B' | 'C' => (PICKS[key] as 'A' | 'B' | 'C' | undefined) ?? 'B';
