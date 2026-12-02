import { PAGES_S2C } from './pagesS2C';
import { PAGES_S2R } from './pagesS2R';
import type { AltPage } from '../kit';
import { CountCompare, CountEffect, CountHistory } from './count';
import { CountsAccuracy, CountsReview, CountsSheet } from './counts';
import { RequestApproval, RequestDocument, RequestForm } from './request';
import { RequestsInbox, RequestsSearch, RequestsWorkspace } from './requests';
import { TransferNote, TransferOrder, TransferTwoStep } from './transfer';
import { TransfersLanes, TransfersOverview, TransfersTransit } from './transfers';
import './stockmoves.css';

// The stockmoves section (stock requests, transfers, counts)'s new versions, by screen and letter.
const ALL: Record<string, Record<string, AltPage>> = {
  bxrequests: { E: RequestsInbox, F: RequestsSearch, G: RequestsWorkspace },
  bxrequest: { D: RequestApproval, E: RequestDocument, F: RequestForm },
  bxtransfers: { D: TransfersLanes, E: TransfersOverview, F: TransfersTransit },
  bxtransfer: { D: TransferOrder, E: TransferTwoStep, F: TransferNote },
  bxcounts: { D: CountsSheet, E: CountsReview, F: CountsAccuracy },
  bxcount: { D: CountCompare, E: CountEffect, F: CountHistory },
};

/** Round 2 (2 Dec 2026): three more per screen, merged into each screen's letters. */
const ROUND2 = [PAGES_S2R, PAGES_S2C];
export const PAGES: Record<string, Record<string, AltPage>> = Object.fromEntries(
  [...new Set([...Object.keys(ALL), ...ROUND2.flatMap((r) => Object.keys(r))])].map((k) => [k, Object.assign({}, ALL[k], ...ROUND2.map((r) => r[k] ?? {}))]),
);
