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
import './orders.css';
import './ci.css';

// The sales section's new versions, by screen and letter (Ben, 2 Dec 2026: three new, ERP-informed versions per screen). The ideas
// behind each are in .temp/erp-patterns/sales.md; the names the Lab shows are in labels.ts.
export const PAGES: Record<string, Record<string, AltPage>> = {
  bxorders: { D: OrdersD, E: OrdersE, F: OrdersF },
  bxorder: { D: OrderD, E: OrderE, F: OrderF },
  bxcustomers: { E: CustomersE, F: CustomersF, G: CustomersG },
  bxcustomer: { D: CustomerD, E: CustomerE, F: CustomerF },
  bxinvoices: { E: InvoicesE, F: InvoicesF, G: InvoicesG },
  bxinvoice: { E: InvoiceE, F: InvoiceF, G: InvoiceG },
};
