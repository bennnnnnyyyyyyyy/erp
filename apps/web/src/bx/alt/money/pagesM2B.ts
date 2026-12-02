import type { AltPage } from '../kit';
import { BankAccG } from './BankAccG';
import { BankAccH } from './BankAccH';
import { BankAccI } from './BankAccI';
import { BankG } from './BankG';
import { BankH } from './BankH';
import { BankI } from './BankI';

// Round-2 versions of "Bank and cash" and "A bank account" (the lead wires this map into pages.tsx). Their CSS (m2b.css) comes in
// through m2bshared.tsx, which every one of them uses.
export const PAGES_M2B: Record<string, Record<string, AltPage>> = {
  bxbank: { G: BankG, H: BankH, I: BankI },
  bxbankacc: { G: BankAccG, H: BankAccH, I: BankAccI },
};
