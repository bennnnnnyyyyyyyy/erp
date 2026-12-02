import type { AltPage } from '../kit';
import { CountG } from './CountG';
import { CountH } from './CountH';
import { CountI } from './CountI';
import { CountsG } from './CountsG';
import { CountsH } from './CountsH';
import { CountsI } from './CountsI';
import { TransferG } from './TransferG';
import { TransferH } from './TransferH';
import { TransferI } from './TransferI';

// The lead's Stock versions of round 2, by screen and letter (wired into pages.tsx).
export const PAGES_S2C: Record<string, Record<string, AltPage>> = {
  bxtransfer: { G: TransferG, H: TransferH, I: TransferI },
  bxcounts: { G: CountsG, H: CountsH, I: CountsI },
  bxcount: { G: CountG, H: CountH, I: CountI },
};
