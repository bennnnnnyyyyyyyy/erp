import type { AltPage } from '../kit';
import { ItemG } from './ItemG';
import { ItemH } from './ItemH';
import { ItemI } from './ItemI';
import { ItemsH } from './ItemsH';
import { ItemsI } from './ItemsI';
import { ItemsJ } from './ItemsJ';
import { OnHandH } from './OnHandH';
import { OnHandI } from './OnHandI';
import { OnHandJ } from './OnHandJ';

// Stock round 2 pages for items, an item and stock on hand, by screen and letter (same shape as PAGES in pages.tsx; the lead adds
// these to it). Their CSS (s2i.css) is imported by s2ishared.tsx, which every page here uses.
export const PAGES_S2I: Record<string, Record<string, AltPage>> = {
  bxitems: { H: ItemsH, I: ItemsI, J: ItemsJ },
  bxitem: { G: ItemG, H: ItemH, I: ItemI },
  bxonhand: { H: OnHandH, I: OnHandI, J: OnHandJ },
};
