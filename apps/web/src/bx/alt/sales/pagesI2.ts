import type { AltPage } from '../kit';
import { InvoiceH } from './InvoiceH';
import { InvoiceI } from './InvoiceI';
import { InvoiceJ } from './InvoiceJ';
import { InvoicesH } from './InvoicesH';
import { InvoicesI } from './InvoicesI';
import { InvoicesJ } from './InvoicesJ';

// The invoice versions of round 2, by screen and letter (wired into pages.tsx).
export const PAGES_I2: Record<string, Record<string, AltPage>> = {
  bxinvoices: { H: InvoicesH, I: InvoicesI, J: InvoicesJ },
  bxinvoice: { H: InvoiceH, I: InvoiceI, J: InvoiceJ },
};
