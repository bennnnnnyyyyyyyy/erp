import type { AltPage } from '../kit';
import { BillG } from './BillG';
import { BillH } from './BillH';
import { BillI } from './BillI';
import { BillsG } from './BillsG';
import { BillsH } from './BillsH';
import { BillsI } from './BillsI';

// The bill versions of round 2, by screen and letter (wired into pages.tsx).
export const PAGES_P2B: Record<string, Record<string, AltPage>> = {
  bxbills: { G: BillsG, H: BillsH, I: BillsI },
  bxbill: { G: BillG, H: BillH, I: BillI },
};
