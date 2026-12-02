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
import { PAGES_P2B } from './pagesP2B';
import { PAGES_P2O } from './pagesP2O';
import { PAGES_P2S } from './pagesP2S';
import './orders.css';
import './purchasing.css';

// The purchasing section's new versions, by screen and letter (Ben, 2 Dec 2026: three new, ERP-informed versions per screen).
const ALL: Record<string, Record<string, AltPage>> = {
  bxpos: { E: PosE, F: PosF, G: PosG },
  bxpo: { E: PoE, F: PoF, G: PoG },
  bxbills: { D: BillsD, E: BillsE, F: BillsF },
  bxbill: { D: BillD, E: BillE, F: BillF },
  bxsuppliers: { E: SupsE, F: SupsF, G: SupsG },
  bxsupplier: { E: SupE, F: SupF, G: SupG },
};

/** Round 2 (2 Dec 2026, night): three more from each of Ben's picks, merged into each screen's letters. */
const ROUND2 = [PAGES_P2O, PAGES_P2B, PAGES_P2S];
export const PAGES: Record<string, Record<string, AltPage>> = Object.fromEntries(
  [...new Set([...Object.keys(ALL), ...ROUND2.flatMap((r) => Object.keys(r))])].map((k) => [k, Object.assign({}, ALL[k], ...ROUND2.map((r) => r[k] ?? {}))]),
);
