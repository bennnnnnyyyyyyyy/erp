import type { AltPage } from '../kit';
import { PageO } from './PageO';
import { PageP } from './PageP';
import { PageQ } from './PageQ';
import './h4.css';

// Home versions O, P, Q (3 Dec 2026): part options for Ben's final Home A (figures, needs you, the chart). The lead wires this map
// into pages.tsx.
export const PAGES_H4: Record<string, Record<string, AltPage>> = { bxhome: { O: PageO, P: PageP, Q: PageQ } };
