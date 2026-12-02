import type { AltPage } from '../kit';
import { PageF } from './PageF';
import { PageG } from './PageG';
import { PageH } from './PageH';
import './home.css';

// The home section's new versions, by screen and letter (Home: F NetSuite dashboard, G Business Central role centre, H Zoho / Odoo).
export const PAGES: Record<string, Record<string, AltPage>> = { bxhome: { F: PageF, G: PageG, H: PageH } };
