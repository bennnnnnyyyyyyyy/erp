import type { AltPage } from '../kit';
import { PaymentG } from './PaymentG';
import { PaymentH } from './PaymentH';
import { PaymentI } from './PaymentI';
import { PaymentsG } from './PaymentsG';
import { PaymentsH } from './PaymentsH';
import { PaymentsI } from './PaymentsI';

// The lead's Money versions of round 2, by screen and letter (wired into pages.tsx).
export const PAGES_M2P: Record<string, Record<string, AltPage>> = {
  bxpayments: { G: PaymentsG, H: PaymentsH, I: PaymentsI },
  bxpayment: { G: PaymentG, H: PaymentH, I: PaymentI },
};
