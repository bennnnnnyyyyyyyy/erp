import type { AltPage } from '../kit';
import { PoH } from './PoH';
import { PoI } from './PoI';
import { PoJ } from './PoJ';
import { PosH } from './PosH';
import { PosI } from './PosI';
import { PosJ } from './PosJ';

// Round 2 versions of the purchase orders list and a purchase order (the lead wires this map into pages.tsx). Their CSS (p2o.css)
// comes in through p2oshared.tsx, which every one of them uses.
export const PAGES_P2O: Record<string, Record<string, AltPage>> = {
  bxpos: { H: PosH, I: PosI, J: PosJ },
  bxpo: { H: PoH, I: PoI, J: PoJ },
};
