import { PAGES_M2P } from './pagesM2P';
import { PAGES_M2B } from './pagesM2B';
import type { AltPage } from '../kit';
import { BankD, BankE, BankF } from './bank';
import { BankAccD, BankAccE, BankAccF } from './bankacc';
import { PaymentD, PaymentE, PaymentF } from './payment';
import { PaymentsD, PaymentsE, PaymentsF } from './payments';
import './money.css';

// The money section's new versions, by screen and letter.
const ALL: Record<string, Record<string, AltPage>> = {
  bxpayments: { D: PaymentsD, E: PaymentsE, F: PaymentsF },
  bxpayment: { D: PaymentD, E: PaymentE, F: PaymentF },
  bxbank: { D: BankD, E: BankE, F: BankF },
  bxbankacc: { D: BankAccD, E: BankAccE, F: BankAccF },
};

/** Round 2 (2 Dec 2026): three more per screen, merged into each screen's letters. */
const ROUND2 = [PAGES_M2P, PAGES_M2B];
export const PAGES: Record<string, Record<string, AltPage>> = Object.fromEntries(
  [...new Set([...Object.keys(ALL), ...ROUND2.flatMap((r) => Object.keys(r))])].map((k) => [k, Object.assign({}, ALL[k], ...ROUND2.map((r) => r[k] ?? {}))]),
);
