import type { AltPage } from '../kit';
import { CustomerG } from './CustomerG';
import { CustomerH } from './CustomerH';
import { CustomerI } from './CustomerI';
import { CustomersH } from './CustomersH';
import { CustomersI } from './CustomersI';
import { CustomersJ } from './CustomersJ';

// The second round of customer pages, by screen and letter (same shape as PAGES in pages.tsx; the lead adds these to it). Their CSS
// (c2.css) is imported by c2shared.tsx, which every page here uses.
export const PAGES_C2: Record<string, Record<string, AltPage>> = {
  bxcustomers: { H: CustomersH, I: CustomersI, J: CustomersJ },
  bxcustomer: { G: CustomerG, H: CustomerH, I: CustomerI },
};
