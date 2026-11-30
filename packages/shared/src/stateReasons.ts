// What to say when a stock document is not in the state an action needs (Ben, 25 Nov 2026, option a): which state it is in, what
// state the action needs, and who acts next. The database raises these sentences (sql/120, public.inv__state_reason); the demo build
// uses this copy, and a test checks that both say the same. Arabic: apps/web/src/lib/i18nErrors.ts.
//
// Each sentence starts with a capital and ends with a full stop: the API then shows it as the whole message (apps/api/src/lib/rpc.ts).

export type StateDoc = 'request' | 'transfer' | 'count' | 'adjustment';
/** decide = approve or reject; issue, dispatch, receive, cancel; count = enter a quantity or submit; reason = change the reason. */
export type StateAction = 'decide' | 'issue' | 'dispatch' | 'receive' | 'cancel' | 'count' | 'reason';

const NEW_REQUEST = 'If the goods are still needed, make a new request.';
const NEW_TRANSFER = 'If the goods still need to move, make a new transfer.';
const NEW_COUNT = 'To count again, start a new count.';

export const STATE_REASONS: Record<StateDoc, Partial<Record<StateAction, Record<string, string>>>> = {
  request: {
    decide: {
      approved: 'This request is already approved. It now waits for the warehouse to issue the goods.',
      issued: 'This request is already approved and issued. Nothing is left to decide.',
      rejected: `This request was already rejected. ${NEW_REQUEST}`,
      cancelled: `This request was cancelled. ${NEW_REQUEST}`,
    },
    issue: {
      submitted: 'This request must be approved first. It is waiting for a manager to approve it.',
      issued: 'This request is already issued. The goods have left the warehouse.',
      rejected: `This request was rejected, so nothing can be issued. ${NEW_REQUEST}`,
      cancelled: `This request was cancelled, so nothing can be issued. ${NEW_REQUEST}`,
    },
    cancel: {
      issued: 'This request is already issued, so it can no longer be cancelled.',
      rejected: 'This request was rejected, so there is nothing to cancel.',
      cancelled: 'This request is already cancelled.',
    },
    reason: {
      issued: 'This request is already issued, so its reason can no longer change.',
      rejected: 'This request was rejected, so its reason can no longer change.',
      cancelled: 'This request was cancelled, so its reason can no longer change.',
    },
  },
  transfer: {
    decide: {
      approved: 'This transfer is already approved. It now waits to be dispatched from the sending warehouse.',
      dispatched: 'This transfer is already approved and on its way. It now waits to be received at the receiving warehouse.',
      received: 'This transfer is already complete: the goods were received.',
      rejected: `This transfer was already rejected. ${NEW_TRANSFER}`,
      cancelled: `This transfer was cancelled. ${NEW_TRANSFER}`,
    },
    dispatch: {
      submitted: 'This transfer must be approved first. It is waiting for a manager to approve it.',
      dispatched: 'This transfer is already dispatched. It now waits to be received at the receiving warehouse.',
      received: 'This transfer is already complete: the goods were received.',
      rejected: `This transfer was rejected, so it cannot be dispatched. ${NEW_TRANSFER}`,
      cancelled: `This transfer was cancelled, so it cannot be dispatched. ${NEW_TRANSFER}`,
    },
    receive: {
      submitted:
        'This transfer has not been sent yet. It must be approved and dispatched first: it is waiting for a manager to approve it.',
      approved: 'This transfer has not been sent yet. It is approved and waits to be dispatched from the sending warehouse.',
      received: 'These goods were already received.',
      rejected: 'This transfer was rejected, so there is nothing to receive.',
      cancelled: 'This transfer was cancelled, so there is nothing to receive.',
    },
    cancel: {
      dispatched: 'This transfer is already on its way, so it can no longer be cancelled. Receive it at the receiving warehouse.',
      received: 'This transfer is already complete, so it can no longer be cancelled.',
      rejected: 'This transfer was rejected, so there is nothing to cancel.',
      cancelled: 'This transfer is already cancelled.',
    },
  },
  count: {
    count: {
      submitted: 'This count is already submitted and waits for a manager to approve it. Its quantities can no longer change.',
      approved: `This count is already approved and applied to stock. ${NEW_COUNT}`,
      applied: `This count is already approved and applied to stock. ${NEW_COUNT}`,
      rejected: `This count was rejected. ${NEW_COUNT}`,
      cancelled: `This count was cancelled. ${NEW_COUNT}`,
    },
    decide: {
      counting: 'This count is not submitted yet. Every quantity must be entered and the count submitted first.',
      approved: 'This count is already approved and applied to stock.',
      applied: 'This count is already approved and applied to stock.',
      rejected: 'This count was already rejected.',
      cancelled: 'This count was cancelled.',
    },
    cancel: {
      approved: 'This count is already applied to stock, so it can no longer be cancelled.',
      applied: 'This count is already applied to stock, so it can no longer be cancelled.',
      rejected: 'This count was rejected, so there is nothing to cancel.',
      cancelled: 'This count is already cancelled.',
    },
  },
  adjustment: {
    decide: {
      approved: 'This adjustment is already approved and applied to stock.',
      applied: 'This adjustment is already approved and applied to stock.',
      rejected: 'This adjustment was already rejected.',
      cancelled: 'This adjustment was cancelled.',
    },
    cancel: {
      approved: 'This adjustment is already applied to stock, so it can no longer be cancelled.',
      applied: 'This adjustment is already applied to stock, so it can no longer be cancelled.',
      rejected: 'This adjustment was rejected, so there is nothing to cancel.',
      cancelled: 'This adjustment is already cancelled.',
    },
  },
};

/** A person who already approved, when a second approval is needed (multi-step approval policies). */
export const ALREADY_APPROVED: Record<'request' | 'transfer', string> = {
  request: 'You have already approved this request. It now waits for another approver.',
  transfer: 'You have already approved this transfer. It now waits for another approver.',
};

/** The sentence for a document in this state, or the old short detail ("the request is approved") for a state with no sentence. */
export function stateReason(doc: StateDoc, action: StateAction, status: string): string {
  return STATE_REASONS[doc][action]?.[status] ?? `the ${doc} is ${status}`;
}

/** Every distinct sentence (for translations and the SQL check). */
export function allStateReasons(): string[] {
  const out = new Set<string>(Object.values(ALREADY_APPROVED));
  for (const actions of Object.values(STATE_REASONS))
    for (const byStatus of Object.values(actions)) for (const s of Object.values(byStatus ?? {})) out.add(s);
  return [...out];
}
