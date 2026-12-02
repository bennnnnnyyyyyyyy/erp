import type { AltPage } from './kit';
import { PAGES as accounting } from './accounting/pages';
import { PAGES as home } from './home/pages';
import { PAGES as money } from './money/pages';
import { PAGES as purchasing } from './purchasing/pages';
import { PAGES as reports } from './reports/pages';
import { PAGES as sales } from './sales/pages';
import { PAGES as settings } from './settings/pages';
import { PAGES as stock } from './stock/pages';
import { PAGES as stockmoves } from './stockmoves/pages';

/** Every screen's new versions (bx/alt), by screen and letter. */
export const ALT_PAGES: Record<string, Record<string, AltPage>> = { ...settings, ...reports, ...home, ...sales, ...purchasing, ...stock, ...stockmoves, ...money, ...accounting };
