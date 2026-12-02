import type { AltPage } from '../kit';
import { BankD, BankE, BankF } from './bank';
import { BankAccD, BankAccE, BankAccF } from './bankacc';
import { PaymentD, PaymentE, PaymentF } from './payment';
import { PaymentsD, PaymentsE, PaymentsF } from './payments';
import './money.css';

// The money section's new versions, by screen and letter.
export const PAGES: Record<string, Record<string, AltPage>> = {
  bxpayments: { D: PaymentsD, E: PaymentsE, F: PaymentsF },
  bxpayment: { D: PaymentD, E: PaymentE, F: PaymentF },
  bxbank: { D: BankD, E: BankE, F: BankF },
  bxbankacc: { D: BankAccD, E: BankAccE, F: BankAccF },
};
