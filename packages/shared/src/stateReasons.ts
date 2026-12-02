// What to say when a stock document is not in the state an action needs (Ben, 25 Nov 2026, option a): which state it is in, what
// state the action needs, and who acts next. The database raises these sentences (sql/120, public.inv__state_reason); the demo build
// uses this copy, and a test checks that both say the same. Arabic: apps/web/src/lib/i18nErrors.ts. Sales and purchase documents
// follow below (SALES_STATE_REASONS, sql/125).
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

// Batch 2 (sql/125, public.sal__state_reason): sales orders, invoices, invoice drafts, credit and debit notes, purchase orders and
// supplier notes. Some states are worked out for the sentence only: an order whose stock request is issued is "delivered"; a
// purchase order that is part received is "part_received"; an open purchase order uses its approval ("pending", "rejected").
export type SalesStateDoc = 'order' | 'invoice' | 'draft' | 'note' | 'purchase_order' | 'supplier_note';
/** request = ask for stock; units = change line units; ship = make a shipment; note = make a credit or debit note; decide = approve or reject. */
export type SalesStateAction =
  | 'request'
  | 'cancel'
  | 'units'
  | 'ship'
  | 'void'
  | 'note'
  | 'decide'
  | 'save'
  | 'issue'
  | 'discard'
  | 'confirm'
  | 'receive';

export const SALES_STATE_REASONS: Record<SalesStateDoc, Partial<Record<SalesStateAction, Record<string, string>>>> = {
  order: {
    request: {
      requested: 'Stock was already requested for this order. The request is waiting for a manager to approve it.',
      approved: 'Stock was already requested and approved for this order. It now waits for the warehouse to issue the goods.',
      delivered: 'This order is already delivered. Nothing more can be requested.',
      stock_requested: 'Stock was already requested for this order.',
      cancelled: 'This order was cancelled, so no stock can be requested for it.',
    },
    cancel: {
      delivered: 'This order is already delivered, so it can no longer be cancelled.',
      cancelled: 'This order is already cancelled.',
    },
    units: {
      stock_requested: 'Stock was already requested for this order, so its units can no longer change.',
      cancelled: 'This order was cancelled, so its units can no longer change.',
    },
    ship: {
      cancelled: 'This order was cancelled, so it cannot be shipped.',
    },
  },
  invoice: {
    void: {
      void: 'This invoice is already void.',
    },
    note: {
      void: 'This invoice is void, so no credit or debit note can be made for it.',
    },
  },
  draft: {
    save: {
      issued:
        'This draft is already issued as an invoice, so it can no longer change. To correct the invoice, make a credit or debit note.',
      discarded: 'This draft was discarded, so it can no longer change. Make a new draft.',
    },
    issue: {
      issued: 'This draft is already issued as an invoice.',
      discarded: 'This draft was discarded, so it cannot be issued. Make a new draft.',
    },
    discard: {
      issued: 'This draft is already issued as an invoice, so it can no longer be discarded. To cancel the invoice, void it.',
      discarded: 'This draft is already discarded.',
    },
  },
  note: {
    decide: {
      approved: 'This note is already approved.',
      rejected: 'This note was already rejected. If it is still needed, make a new note.',
      cancelled: 'This note was cancelled. If it is still needed, make a new note.',
      invoice_void: 'The invoice of this note is void, so the note cannot be approved. Reject it instead.',
    },
    cancel: {
      approved: 'This note is already approved, so it can no longer be cancelled.',
      rejected: 'This note was rejected, so there is nothing to cancel.',
      cancelled: 'This note is already cancelled.',
    },
  },
  purchase_order: {
    decide: {
      approved: 'This purchase order is already approved. It now waits for the goods to arrive.',
      not_needed: 'This purchase order does not need approval. It now waits for the goods to arrive.',
      rejected: 'This purchase order was already rejected.',
      received: 'This purchase order is already received. Nothing is left to decide.',
      cancelled: 'This purchase order was cancelled. Nothing is left to decide.',
    },
    confirm: {
      pending: 'This purchase order must be approved first. It is waiting for a manager to approve it.',
      rejected: 'This purchase order was rejected, so it cannot be confirmed.',
      received: 'This purchase order is already received, so it can no longer be confirmed.',
      cancelled: 'This purchase order was cancelled, so it cannot be confirmed.',
    },
    cancel: {
      received: 'This purchase order is already received, so it can no longer be cancelled.',
      cancelled: 'This purchase order is already cancelled.',
      part_received:
        'Part of this purchase order was already received, so it can no longer be cancelled. Close it instead: receive it and say the rest will not come.',
    },
    receive: {
      received: 'This purchase order is already received and closed.',
      cancelled: 'This purchase order was cancelled, so nothing can be received.',
    },
    units: {
      received: 'This purchase order is already received, so its units can no longer change.',
      cancelled: 'This purchase order was cancelled, so its units can no longer change.',
      part_received: 'Goods were already received on this purchase order, so its units can no longer change.',
    },
  },
  supplier_note: {
    decide: {
      approved: 'This supplier note is already approved.',
      rejected: 'This supplier note was already rejected. If it is still needed, make a new note.',
      cancelled: 'This supplier note was cancelled. If it is still needed, make a new note.',
    },
    cancel: {
      approved: 'This supplier note is already approved, so it can no longer be cancelled.',
      rejected: 'This supplier note was rejected, so there is nothing to cancel.',
      cancelled: 'This supplier note is already cancelled.',
    },
  },
};

/** The sentence for a document in this state, or the old short detail ("the request is approved") for a state with no sentence. */
export function stateReason(doc: StateDoc, action: StateAction, status: string): string {
  return STATE_REASONS[doc][action]?.[status] ?? `the ${doc} is ${status}`;
}

/** The same for sales and purchase documents (sql/125), or a short detail ("the order is open") for a state with no sentence. */
export function salesStateReason(doc: SalesStateDoc, action: SalesStateAction, status: string): string {
  return SALES_STATE_REASONS[doc][action]?.[status] ?? `the ${doc.replace(/_/g, ' ')} is ${status.replace(/_/g, ' ')}`;
}

/** Every distinct sentence (for translations and the SQL check). */
export function allStateReasons(): string[] {
  const out = new Set<string>(Object.values(ALREADY_APPROVED));
  for (const actions of Object.values(STATE_REASONS))
    for (const byStatus of Object.values(actions)) for (const s of Object.values(byStatus ?? {})) out.add(s);
  for (const actions of Object.values(SALES_STATE_REASONS))
    for (const byStatus of Object.values(actions)) for (const s of Object.values(byStatus ?? {})) out.add(s);
  return [...out];
}
