import type { AltPage } from '../kit';
import { PAGES_H4 } from './pagesH4';
import { PAGES_H3 } from './pagesH3';
import { PageF } from './PageF';
import { PageG } from './PageG';
import { PageH } from './PageH';
import { PageI } from './PageI';
import { PageJ } from './PageJ';
import { PageK } from './PageK';
import './home.css';
import './home-ijk.css';

// The home section's new versions, by screen and letter (Home: F NetSuite dashboard, G Business Central role centre, H Zoho / Odoo;
// I, J, K start from Ben's pick A, 2 Dec 2026 evening).
export const PAGES: Record<string, Record<string, AltPage>> = { bxhome: { F: PageF, G: PageG, H: PageH, I: PageI, J: PageJ, K: PageK, ...PAGES_H3.bxhome, ...PAGES_H4.bxhome } };
