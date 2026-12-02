import type { AltPage } from '../kit';
import { ItemD, ItemE, ItemF } from './item';
import { ItemsE, ItemsF, ItemsG } from './items';
import { OnHandE, OnHandF, OnHandG } from './onhand';
import './stock.css';

// The stock section's new versions, by screen and letter (Ben, 2 Dec 2026). Names and the ERP idea each follows: labels.ts.
export const PAGES: Record<string, Record<string, AltPage>> = {
  bxitems: { E: ItemsE, F: ItemsF, G: ItemsG },
  bxitem: { D: ItemD, E: ItemE, F: ItemF },
  bxonhand: { E: OnHandE, F: OnHandF, G: OnHandG },
};
