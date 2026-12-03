import type { AltPage } from '../kit';
import { VatG, VatH, VatI } from './vatA2V';
import { VatMonthG, VatMonthH, VatMonthI } from './vatmonthA2V';

// The lead's VAT months versions of round 2 (merged into pages.tsx through ROUND2).
export const PAGES_A2V: Record<string, Record<string, AltPage>> = { bxvat: { G: VatG, H: VatH, I: VatI }, bxvatmonth: { G: VatMonthG, H: VatMonthH, I: VatMonthI } };
