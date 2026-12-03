import type { AltPage } from '../kit';
import { PageL } from './PageL';
import { PageM } from './PageM';
import { PageN } from './PageN';
import './h3.css';

// Home versions L, M, N (3 Dec 2026): tile options for Ben's final pick A. The lead wires this map into pages.tsx.
export const PAGES_H3: Record<string, Record<string, AltPage>> = { bxhome: { L: PageL, M: PageM, N: PageN } };
