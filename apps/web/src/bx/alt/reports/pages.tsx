import type { AltPage } from '../kit';
import { PAGES_R2 } from './pagesR2';
import { LibE } from './libE';
import { LibF } from './libF';
import { LibG } from './libG';
import { RepE } from './repE';
import { RepF } from './repF';
import { RepG } from './repG';
import './reports.css';

// The reports section's new versions, by screen and letter (Ben, 2 Dec 2026: keep D, make three more in the same spirit).
export const PAGES: Record<string, Record<string, AltPage>> = {
  bxreports: { E: LibE, F: LibF, G: LibG, ...PAGES_R2.bxreports },
  bxreport: { E: RepE, F: RepF, G: RepG, ...PAGES_R2.bxreport },
};
