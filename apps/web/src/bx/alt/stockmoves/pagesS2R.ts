import type { AltPage } from '../kit';
import { RequestG } from './RequestG';
import { RequestH } from './RequestH';
import { RequestI } from './RequestI';
import { RequestsH } from './RequestsH';
import { RequestsI } from './RequestsI';
import { RequestsJ } from './RequestsJ';
import { TransfersG } from './TransfersG';
import { TransfersH } from './TransfersH';
import { TransfersI } from './TransfersI';

// Round-2 versions (2 Dec 2026, night) of stock requests, a stock request and transfers, by screen and letter. Their CSS (s2r.css) is
// imported by s2rshared.tsx, which every page uses.
export const PAGES_S2R: Record<string, Record<string, AltPage>> = {
  bxrequests: { H: RequestsH, I: RequestsI, J: RequestsJ },
  bxrequest: { G: RequestG, H: RequestH, I: RequestI },
  bxtransfers: { G: TransfersG, H: TransfersH, I: TransfersI },
};
