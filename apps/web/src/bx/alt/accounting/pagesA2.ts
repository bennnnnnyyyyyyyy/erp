import type { AltPage } from '../kit';
import { AccountsG, AccountsH } from './AccountsA2';
import { EntriesG, EntriesH, EntriesI } from './EntriesA2';
import { EntryG, EntryH, EntryI } from './EntryA2';

// The A2 pages, by screen and letter (same shape as PAGES in pages.tsx; the lead adds these to it). Their CSS (a2.css) is imported by
// a2shared.tsx, which every page here uses. They also use the section's accounting.css (xa- classes) and the sales SortTh.
export const PAGES_A2: Record<string, Record<string, AltPage>> = {
  bxentries: { G: EntriesG, H: EntriesH, I: EntriesI },
  bxentry: { G: EntryG, H: EntryH, I: EntryI },
  bxaccounts: { G: AccountsG, H: AccountsH },
};
