import type { AltPage } from '../kit';
import { CustomerD } from './CustomerD';
import { CustomerE } from './CustomerE';
import { CustomerF } from './CustomerF';
import { CustomersE } from './CustomersE';
import { CustomersF } from './CustomersF';
import { CustomersG } from './CustomersG';
import { InvoiceE } from './InvoiceE';
import { InvoiceF } from './InvoiceF';
import { InvoiceG } from './InvoiceG';
import { InvoicesE } from './InvoicesE';
import { InvoicesF } from './InvoicesF';
import { InvoicesG } from './InvoicesG';
import { OrderD } from './OrderD';
import { OrderE } from './OrderE';
import { OrderF } from './OrderF';
import { OrdersD } from './OrdersD';
import { OrdersE } from './OrdersE';
import { OrdersF } from './OrdersF';
import { PAGES_C2 } from './pagesC2';
import { PAGES_I2 } from './pagesI2';
import { PAGES_O2 } from './pagesO2';
import './orders.css';
import './ci.css';

// The sales section's new versions, by screen and letter (Ben, 2 Dec 2026: three new, ERP-informed versions per screen). The ideas
// behind each are in .temp/erp-patterns/sales.md; the names the Lab shows are in labels.ts. Round 2 (2 Dec 2026, night: three more from each
// of Ben's picks, .temp/track-c/critique-sales.md) comes from pagesI2 / pagesO2 / pagesC2.
export const PAGES: Record<string, Record<string, AltPage>> = {
  bxorders: { D: OrdersD, E: OrdersE, F: OrdersF, ...PAGES_O2.bxorders },
  bxorder: { D: OrderD, E: OrderE, F: OrderF, ...PAGES_O2.bxorder },
  bxcustomers: { E: CustomersE, F: CustomersF, G: CustomersG, ...PAGES_C2.bxcustomers },
  bxcustomer: { D: CustomerD, E: CustomerE, F: CustomerF, ...PAGES_C2.bxcustomer },
  bxinvoices: { E: InvoicesE, F: InvoicesF, G: InvoicesG, ...PAGES_I2.bxinvoices },
  bxinvoice: { E: InvoiceE, F: InvoiceF, G: InvoiceG, ...PAGES_I2.bxinvoice },
};
