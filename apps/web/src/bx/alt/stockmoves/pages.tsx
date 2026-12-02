import type { AltPage } from '../kit';
import { CountCompare, CountEffect, CountHistory } from './count';
import { CountsAccuracy, CountsReview, CountsSheet } from './counts';
import { RequestApproval, RequestDocument, RequestForm } from './request';
import { RequestsInbox, RequestsSearch, RequestsWorkspace } from './requests';
import { TransferNote, TransferOrder, TransferTwoStep } from './transfer';
import { TransfersLanes, TransfersOverview, TransfersTransit } from './transfers';
import './stockmoves.css';

// The stockmoves section (stock requests, transfers, counts)'s new versions, by screen and letter.
export const PAGES: Record<string, Record<string, AltPage>> = {
  bxrequests: { E: RequestsInbox, F: RequestsSearch, G: RequestsWorkspace },
  bxrequest: { D: RequestApproval, E: RequestDocument, F: RequestForm },
  bxtransfers: { D: TransfersLanes, E: TransfersOverview, F: TransfersTransit },
  bxtransfer: { D: TransferOrder, E: TransferTwoStep, F: TransferNote },
  bxcounts: { D: CountsSheet, E: CountsReview, F: CountsAccuracy },
  bxcount: { D: CountCompare, E: CountEffect, F: CountHistory },
};
