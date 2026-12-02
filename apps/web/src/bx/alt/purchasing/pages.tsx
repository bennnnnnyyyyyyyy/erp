import type { AltPage } from '../kit';
import { BillD } from './billD';
import { BillE } from './billE';
import { BillF } from './billF';
import { BillsD } from './billsD';
import { BillsE } from './billsE';
import { BillsF } from './billsF';
import { PoE } from './poE';
import { PoF } from './poF';
import { PoG } from './poG';
import { PosE } from './posE';
import { PosF } from './posF';
import { PosG } from './posG';
import { SupE } from './supE';
import { SupF } from './supF';
import { SupG } from './supG';
import { SupsE } from './supsE';
import { SupsF } from './supsF';
import { SupsG } from './supsG';
import './orders.css';
import './purchasing.css';

// The purchasing section's new versions, by screen and letter (Ben, 2 Dec 2026: three new, ERP-informed versions per screen).
export const PAGES: Record<string, Record<string, AltPage>> = {
  bxpos: { E: PosE, F: PosF, G: PosG },
  bxpo: { E: PoE, F: PoF, G: PoG },
  bxbills: { D: BillsD, E: BillsE, F: BillsF },
  bxbill: { D: BillD, E: BillE, F: BillF },
  bxsuppliers: { E: SupsE, F: SupsF, G: SupsG },
  bxsupplier: { E: SupE, F: SupF, G: SupG },
};
