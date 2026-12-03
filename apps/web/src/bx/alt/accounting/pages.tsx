import { PAGES_A2 } from './pagesA2';
import { PAGES_A2V } from './pagesA2V';
import type { AltPage } from '../kit';
import { AccountD, AccountE, AccountF } from './account';
import { AccountsD, AccountsE, AccountsF } from './accounts';
import { EntriesD, EntriesE, EntriesF } from './entries';
import { EntryD, EntryE, EntryF } from './entry';
import { VatD, VatE, VatF } from './vat';
import { VatMonthD, VatMonthE, VatMonthF } from './vatmonth';
import './accounting.css';

// The accounting section's new versions, by screen and letter (Ben, 2 Dec 2026: three new, ERP-informed versions per screen).
const ALL: Record<string, Record<string, AltPage>> = {
  bxentries: { D: EntriesD, E: EntriesE, F: EntriesF },
  bxentry: { D: EntryD, E: EntryE, F: EntryF },
  bxaccounts: { D: AccountsD, E: AccountsE, F: AccountsF },
  bxaccount: { D: AccountD, E: AccountE, F: AccountF },
  bxvat: { D: VatD, E: VatE, F: VatF },
  bxvatmonth: { D: VatMonthD, E: VatMonthE, F: VatMonthF },
};

// Round 2 (3 Dec 2026, .temp/track-c/critique-accounting.md): new versions from Ben's picks, merged in.
const ROUND2 = [PAGES_A2V, PAGES_A2];
export const PAGES: Record<string, Record<string, AltPage>> = Object.fromEntries(
  [...new Set([...Object.keys(ALL), ...ROUND2.flatMap((r) => Object.keys(r))])].map((k) => [k, Object.assign({}, ALL[k], ...ROUND2.map((r) => r[k] ?? {}))]),
);
