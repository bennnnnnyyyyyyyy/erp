import type { AltPage } from '../kit';
import { AccountD, AccountE, AccountF } from './account';
import { AccountsD, AccountsE, AccountsF } from './accounts';
import { EntriesD, EntriesE, EntriesF } from './entries';
import { EntryD, EntryE, EntryF } from './entry';
import { VatD, VatE, VatF } from './vat';
import { VatMonthD, VatMonthE, VatMonthF } from './vatmonth';
import './accounting.css';

// The accounting section's new versions, by screen and letter (Ben, 2 Dec 2026: three new, ERP-informed versions per screen).
export const PAGES: Record<string, Record<string, AltPage>> = {
  bxentries: { D: EntriesD, E: EntriesE, F: EntriesF },
  bxentry: { D: EntryD, E: EntryE, F: EntryF },
  bxaccounts: { D: AccountsD, E: AccountsE, F: AccountsF },
  bxaccount: { D: AccountD, E: AccountE, F: AccountF },
  bxvat: { D: VatD, E: VatE, F: VatF },
  bxvatmonth: { D: VatMonthD, E: VatMonthE, F: VatMonthF },
};
