import type { AltPage } from '../kit';
import { SupH } from './SupH';
import { SupI } from './SupI';
import { SupJ } from './SupJ';
import { SupsH } from './SupsH';
import { SupsI } from './SupsI';
import { SupsJ } from './SupsJ';

// The second round of supplier pages, by screen and letter (same shape as PAGES in pages.tsx; the lead adds these to it). Their CSS
// (p2s.css) is imported by p2sshared.tsx, which every page here uses.
export const PAGES_P2S: Record<string, Record<string, AltPage>> = {
  bxsuppliers: { H: SupsH, I: SupsI, J: SupsJ },
  bxsupplier: { H: SupH, I: SupI, J: SupJ },
};
