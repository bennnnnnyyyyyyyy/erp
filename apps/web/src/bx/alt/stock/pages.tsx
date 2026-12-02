import { PAGES_S2I } from './pagesS2I';
import type { AltPage } from '../kit';
import { ItemD, ItemE, ItemF } from './item';
import { ItemsE, ItemsF, ItemsG } from './items';
import { OnHandE, OnHandF, OnHandG } from './onhand';
import './stock.css';

// The stock section's new versions, by screen and letter (Ben, 2 Dec 2026). Names and the ERP idea each follows: labels.ts.
const ALL: Record<string, Record<string, AltPage>> = {
  bxitems: { E: ItemsE, F: ItemsF, G: ItemsG },
  bxitem: { D: ItemD, E: ItemE, F: ItemF },
  bxonhand: { E: OnHandE, F: OnHandF, G: OnHandG },
};

/** Round 2 (2 Dec 2026): three more per screen, merged into each screen's letters. */
const ROUND2 = [PAGES_S2I];
export const PAGES: Record<string, Record<string, AltPage>> = Object.fromEntries(
  [...new Set([...Object.keys(ALL), ...ROUND2.flatMap((r) => Object.keys(r))])].map((k) => [k, Object.assign({}, ALL[k], ...ROUND2.map((r) => r[k] ?? {}))]),
);
