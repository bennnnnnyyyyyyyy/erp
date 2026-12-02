import type { Context, Hono } from 'hono';
import type { AppEnv } from '../../env';
import { invalid, jsonBody } from '../../lib/body';
import { userDb } from '../../lib/db.user';
import { fetchAllByIds, pageRange, readAllByIds } from '../../lib/paging';
import { HttpError } from '../../lib/errors';
import { callRpc } from '../../lib/rpc';
import { ok } from '../../lib/response';
import { requirePermission } from '../../middleware/tenant';
import { lineOut, noteTotals, type LineOut, type LineRow } from '../../lib/vatRows';

// Credit and debit notes with approval (sql/037, documentation/plans/ETA_EINVOICING_PLAN.md slice A2). The rules (never credit more
// than was invoiced, a different person approves, no voiding an invoice with active notes) live in the database functions; these
// routes only check the permission early, shape the input and read the result back.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const orgOf = (c: Context<AppEnv>) => c.var.tenant.orgId;
const text = (x: unknown) => (typeof x === 'string' ? x.trim() : '');

function idParam(c: Context<AppEnv>): string {
  const id = c.req.param('id') ?? '';
  if (!UUID_RE.test(id)) throw new HttpError(404, 'Not found', 'not_found');
  return id;
}

type NoteRow = {
  id: string;
  number: string;
  kind: string;
  invoice_id: string;
  customer_id: string;
  currency: string;
  reason: string;
  status: string;
  total_minor: number;
  requester_id: string;
  decided_by: string | null;
  decided_at: string | null;
  decision_comment: string | null;
  created_at: string;
};

async function loadNotes(c: Context<AppEnv>, id?: string, invoiceId?: string) {
  const client = userDb(c);
  const org = orgOf(c);
  // '*' so that code shipped before sql/086 still reads notes (net, VAT and gross then come from total_minor; see vatRows.ts).
  let q = client
    .from('sal_notes')
    .select('*')
    .eq('org_id', org)
    .order('created_at', { ascending: false })
    .range(...pageRange(c, 200));
  if (id) q = q.eq('id', id);
  if (invoiceId) q = q.eq('invoice_id', invoiceId);
  const { data, error } = await q;
  if (error) throw error;
  const rows = (data ?? []) as (NoteRow & Record<string, unknown>)[];
  const ids = rows.map((r) => r.id);
  const lines = new Map<string, (LineOut & { invoiceLineId: string })[]>();
  const approvals = new Map<
    string,
    { approverId: string; decision: string; comment: string | null; channel: string; decidedAt: string }[]
  >();
  if (ids.length > 0) {
    // Every line and decision of the page's notes, page by page (one read is cut at 1000 rows; input and speed audit).
    const [l, a] = await Promise.all([
      readAllByIds(ids, (chunk, from, to) =>
        client.from('sal_note_lines').select('*').eq('org_id', org).in('note_id', chunk).order('id').range(from, to),
      ),
      readAllByIds(ids, (chunk, from, to) =>
        client
          .from('sal_note_approvals')
          .select('note_id, approver_id, decision, comment, channel, decided_at')
          .eq('org_id', org)
          .in('note_id', chunk)
          .order('decided_at')
          .order('id')
          .range(from, to),
      ),
    ]);
    if (l.error) throw l.error;
    if (a.error) throw a.error;
    for (const x of (l.data ?? []) as (LineRow & { note_id: string; invoice_line_id: string })[]) {
      lines.set(x.note_id, [...(lines.get(x.note_id) ?? []), { invoiceLineId: x.invoice_line_id, ...lineOut(x) }]);
    }
    for (const x of (a.data ?? []) as {
      note_id: string;
      approver_id: string;
      decision: string;
      comment: string | null;
      channel: string;
      decided_at: string;
    }[]) {
      approvals.set(x.note_id, [
        ...(approvals.get(x.note_id) ?? []),
        { approverId: x.approver_id, decision: x.decision, comment: x.comment, channel: x.channel, decidedAt: x.decided_at },
      ]);
    }
  }
  return rows.map((r) => ({
    id: r.id,
    number: r.number,
    kind: r.kind,
    /** sql/129: 'goods' (returned or credited goods) or 'price' (price only: a discount or allowance, credit notes only). */
    adjusts: typeof r.adjusts === 'string' ? r.adjusts : 'goods',
    invoiceId: r.invoice_id,
    customerId: r.customer_id,
    currency: r.currency,
    reason: r.reason,
    status: r.status,
    ...noteTotals(r),
    /** The gross (net + VAT), as before sql/086 when there was no VAT. */
    totalMinor: Number(r.total_minor),
    requesterId: r.requester_id,
    decidedBy: r.decided_by,
    decidedAt: r.decided_at,
    decisionComment: r.decision_comment,
    createdAt: r.created_at,
    lines: lines.get(r.id) ?? [],
    approvals: approvals.get(r.id) ?? [],
  }));
}

async function oneNote(c: Context<AppEnv>, id: string) {
  const [note] = await loadNotes(c, id);
  if (!note) throw new HttpError(404, 'Note not found', 'not_found');
  return note;
}

export function registerNoteRoutes(routes: Hono<AppEnv>): void {
  // ?invoiceId=… lists the notes of one invoice (the invoice page); the plain list holds the newest 200.
  routes.get('/notes', requirePermission('sales.notes.read'), async (c) => {
    const invoiceId = c.req.query('invoiceId');
    if (invoiceId !== undefined && !UUID_RE.test(invoiceId)) invalid('invoiceId must be an id');
    return ok(c, await loadNotes(c, undefined, invoiceId));
  });
  routes.get('/notes/:id', requirePermission('sales.notes.read'), async (c) => ok(c, await oneNote(c, idParam(c))));

  routes.post('/invoices/:id/notes', requirePermission('sales.notes.create'), async (c) => {
    const invoiceId = idParam(c);
    const body = await jsonBody(c);
    const kind = text(body.kind);
    if (kind !== 'credit' && kind !== 'debit') invalid('Kind must be credit or debit');
    if (!text(body.reason)) invalid('A reason is required');
    const raw = Array.isArray(body.lines) ? body.lines : [];
    const lines = raw.map((v) => {
      const l = (v ?? {}) as Record<string, unknown>;
      const price = l.unitPriceMinor === undefined || l.unitPriceMinor === null ? undefined : Number(l.unitPriceMinor);
      return { invoiceLineId: text(l.invoiceLineId), qty: Number(l.qty), unitPriceMinor: price };
    });
    const bad = (l: { invoiceLineId: string; qty: number; unitPriceMinor: number | undefined }) =>
      !UUID_RE.test(l.invoiceLineId) ||
      !Number.isFinite(l.qty) ||
      l.qty <= 0 ||
      (l.unitPriceMinor !== undefined && (!Number.isInteger(l.unitPriceMinor) || l.unitPriceMinor < 0));
    if (lines.length === 0 || lines.some(bad))
      invalid('Add at least one line, each with an invoice line, a quantity above zero and (optionally) a whole-number price');
    const made = await callRpc<{ id: string; number: string }>(userDb(c), 'sal_submit_note', {
      p_invoice_id: invoiceId,
      p_kind: kind,
      p_reason: text(body.reason),
      p_lines: lines,
    });
    return ok(c, await oneNote(c, made.id), 201);
  });

  // A price-only credit note (sql/129): each line takes unitPriceMinor off each of qty units, as priced on the invoice. It posts
  // to Sales discounts (413) when approved and never moves stock.
  routes.post('/invoices/:id/price-notes', requirePermission('sales.notes.create'), async (c) => {
    const invoiceId = idParam(c);
    const body = await jsonBody(c);
    if (!text(body.reason)) invalid('A reason is required');
    const raw = Array.isArray(body.lines) ? body.lines : [];
    const lines = raw.map((v) => {
      const l = (v ?? {}) as Record<string, unknown>;
      return { invoiceLineId: text(l.invoiceLineId), qty: Number(l.qty), unitPriceMinor: Number(l.unitPriceMinor) };
    });
    const bad = (l: (typeof lines)[number]) =>
      !UUID_RE.test(l.invoiceLineId) ||
      !Number.isFinite(l.qty) ||
      l.qty <= 0 ||
      !Number.isInteger(l.unitPriceMinor) ||
      l.unitPriceMinor <= 0;
    if (lines.length === 0 || lines.some(bad))
      invalid('Add at least one line, each with an invoice line, a quantity above zero and the amount taken off each unit');
    const made = await callRpc<{ id: string; number: string }>(userDb(c), 'sal_submit_price_note', {
      p_invoice_id: invoiceId,
      p_reason: text(body.reason),
      p_lines: lines,
    });
    return ok(c, await oneNote(c, made.id), 201);
  });

  // A discount on the whole invoice (sql/129): amountMinor or percent, never both. The database spreads it over the invoice
  // lines in proportion to their value, each line with its own VAT, as one price-only credit note.
  routes.post('/invoices/:id/discount', requirePermission('sales.notes.create'), async (c) => {
    const invoiceId = idParam(c);
    const body = await jsonBody(c);
    if (!text(body.reason)) invalid('A reason is required');
    const amount = body.amountMinor === undefined || body.amountMinor === null ? null : Number(body.amountMinor);
    const percent = body.percent === undefined || body.percent === null ? null : Number(body.percent);
    if ((amount === null) === (percent === null)) invalid('Give an amount or a percent');
    if (amount !== null && (!Number.isInteger(amount) || amount <= 0)) invalid('The amount must be a whole number above zero');
    if (percent !== null && (!Number.isFinite(percent) || percent <= 0 || percent > 100))
      invalid('The percent must be above 0 and at most 100');
    const made = await callRpc<{ id: string; number: string }>(userDb(c), 'sal_submit_invoice_discount', {
      p_invoice_id: invoiceId,
      p_reason: text(body.reason),
      p_amount_minor: amount,
      p_percent: percent,
    });
    return ok(c, await oneNote(c, made.id), 201);
  });

  // A credit note that also brings goods back into stock when it is approved (sql/043). Each line: invoiceLineId, qty (credited),
  // returnQty (0..qty, back into stock), warehouseId, optional unitPriceMinor. Stock moves only on approval, at the original issue cost.
  routes.post('/invoices/:id/returns', requirePermission('sales.notes.create'), async (c) => {
    const invoiceId = idParam(c);
    const body = await jsonBody(c);
    if (!text(body.reason)) invalid('A reason is required');
    const raw = Array.isArray(body.lines) ? body.lines : [];
    const lines = raw.map((v) => {
      const l = (v ?? {}) as Record<string, unknown>;
      const price = l.unitPriceMinor === undefined || l.unitPriceMinor === null ? undefined : Number(l.unitPriceMinor);
      return {
        invoiceLineId: text(l.invoiceLineId),
        qty: Number(l.qty),
        unitPriceMinor: price,
        returnQty: Number(l.returnQty ?? 0),
        warehouseId: text(l.warehouseId),
      };
    });
    const bad = (l: (typeof lines)[number]) =>
      !UUID_RE.test(l.invoiceLineId) ||
      !Number.isFinite(l.qty) ||
      l.qty <= 0 ||
      !Number.isFinite(l.returnQty) ||
      l.returnQty < 0 ||
      l.returnQty > l.qty ||
      (l.returnQty > 0 && !UUID_RE.test(l.warehouseId)) ||
      (l.unitPriceMinor !== undefined && (!Number.isInteger(l.unitPriceMinor) || l.unitPriceMinor < 0));
    if (lines.length === 0 || lines.some(bad))
      invalid(
        'Each line needs an invoice line, a credited quantity above zero, a returned quantity up to it and a warehouse for returned goods',
      );
    const made = await callRpc<{ id: string; number: string }>(userDb(c), 'sal_submit_return_note', {
      p_invoice_id: invoiceId,
      p_reason: text(body.reason),
      p_lines: lines.map((l) => ({ ...l, warehouseId: l.warehouseId || undefined })),
    });
    return ok(c, await oneNote(c, made.id), 201);
  });

  for (const [action, decision] of [
    ['approve', 'approved'],
    ['reject', 'rejected'],
  ] as const) {
    routes.post(`/notes/:id/${action}`, requirePermission('sales.notes.approve'), async (c) => {
      const id = idParam(c);
      const body = await c.req.json().catch(() => ({}));
      await callRpc<void>(userDb(c), 'sal_decide_note', {
        p_note_id: id,
        p_decision: decision,
        p_comment: text((body as Record<string, unknown>).comment) || null,
        p_channel: 'app',
      });
      return ok(c, await oneNote(c, id));
    });
  }

  routes.post('/notes/:id/cancel', requirePermission('sales.notes.create'), async (c) => {
    const id = idParam(c);
    await callRpc<void>(userDb(c), 'sal_cancel_note', { p_note_id: id });
    return ok(c, await oneNote(c, id));
  });
}
