import type { AltPage } from '../kit';
import { OrderG } from './OrderG';
import { OrderH } from './OrderH';
import { OrderI } from './OrderI';
import { OrdersG } from './OrdersG';
import { OrdersH } from './OrdersH';
import { OrdersI } from './OrdersI';

// Round 2 versions of the sales orders list and a sales order (the lead wires this map into pages.tsx). Their CSS (o2.css) comes
// in through o2shared.tsx, which every one of them uses.
export const PAGES_O2: Record<string, Record<string, AltPage>> = {
  bxorders: { G: OrdersG, H: OrdersH, I: OrdersI },
  bxorder: { G: OrderG, H: OrderH, I: OrderI },
};
