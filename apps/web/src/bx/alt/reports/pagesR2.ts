import type { AltPage } from '../kit';
import { LibH } from './libH';
import { LibI } from './libI';
import { LibJ } from './libJ';
import { RepH } from './repH';
import { RepI } from './repI';
import { RepJ } from './repJ';

// Reports round R2 (track-c, 3 Dec 2026): the new versions by screen and letter, same shape as PAGES in pages.tsx. The CSS (r2.css)
// is imported by r2shared.tsx, which every page here uses.
export const PAGES_R2: Record<string, Record<string, AltPage>> = {
  bxreports: { H: LibH, I: LibI, J: LibJ },
  bxreport: { H: RepH, I: RepI, J: RepJ },
};
