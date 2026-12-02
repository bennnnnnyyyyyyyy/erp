import { LABELS as accounting } from './accounting/labels';
import { LABELS as home } from './home/labels';
import { LABELS as money } from './money/labels';
import { LABELS as purchasing } from './purchasing/labels';
import { LABELS as reports } from './reports/labels';
import { LABELS as sales } from './sales/labels';
import { LABELS as settings } from './settings/labels';
import { LABELS as stock } from './stock/labels';
import { LABELS as stockmoves } from './stockmoves/labels';

/** Every screen's new versions (bx/alt), for the Lab: plain data, safe to import anywhere. */
export const ALT_LABELS: Record<string, { value: string; label: string; ar: string }[]> = { ...settings, ...reports, ...home, ...sales, ...purchasing, ...stock, ...stockmoves, ...money, ...accounting };
