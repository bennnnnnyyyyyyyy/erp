import { BANK_RULE, REGISTRY_RULE, bankAccountOk, emailOk, registryOk } from '@erp/shared';
import { Hono, type Context } from 'hono';
import type { AppEnv } from '../../env';
import { MAX_MINOR, invalid, isGoodQty, isIsoDay, jsonBody, partyBasics } from '../../lib/body';
import { userDb } from '../../lib/db.user';
import { fetchAllByIds, pageRange, readAllByIds, readAllPages } from '../../lib/paging';
import { idsMatching, orFilter, searchText } from '../../lib/search';
import { HttpError, isMissingSchema } from '../../lib/errors';
import { setLineUnits } from '../../lib/lineUnits';
import { callRpc } from '../../lib/rpc';
import { ok } from '../../lib/response';
import { requirePermission } from '../../middleware/tenant';
import { createBostaDelivery, type ShipmentInfo } from '../../lib/shipping/bosta';
import { billingFor } from './billing';
import { registerNoteRoutes } from './notes';
import { registerPriceRoutes } from './prices';
import { registerPrintRoutes } from './printing';
import { docTotals, lineOut, noteTotals, type LineOut, type LineRow } from '../../lib/vatRows';

export const salesRoutes = new Hono<AppEnv>();
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const orgOf = (c: Context<AppEnv>) => c.var.tenant.orgId;
const text = (x: unknown) => (typeof x === 'string' ? x.trim() : '');
const idParam = (c: Context<AppEnv>) => {
  const id = c.req.param('id') ?? '';
  if (!UUID_RE.test(id)) throw new HttpError(404, 'Not found', 'not_found');
  return id;
};
type Order = {
  id: string;
  number: string;
  customer_id: string;
  warehouse_id: string;
  status: string;
  currency: string;
  request_id: string | null;
  created_by: string;
  created_at: string;
  salesperson_id?: string | null;
};
async function loadOrders(c: Context<AppEnv>, id?: string) {
  const read = (cols: string) => {
    let q = userDb(c)
      .from('sal_orders')
      .select(cols)
      .eq('org_id', orgOf(c))
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .range(...pageRange(c, 200));
    if (id) q = q.eq('id', id);
    return q;
  };
  // The salesperson (sql/135); before it is applied the orders are read without it.
  const cols = 'id,number,customer_id,warehouse_id,status,currency,request_id,created_by,created_at';
  let { data, error } = await read(`${cols},salesperson_id`);
  if (error && isMissingSchema(error)) ({ data, error } = await read(cols));
  if (error) throw error;
  const rows = (data ?? []) as unknown as Order[];
  const ids = rows.map((o) => o.id);
  const lineMap = new Map<
    string,
    { id: string; itemId: string; qty: number; unitPriceMinor: number; unit: string | null; unitFactor: number | null }[]
  >();
  if (ids.length) {
    // The typed unit (sql/101); before it is applied the lines are read without it.
    // Every line of the page's orders, page by page (one read is cut at 1000 rows; input and speed audit).
    const lineQuery = (cols: string) =>
      readAllByIds(ids, (chunk, from, to) =>
        userDb(c).from('sal_order_lines').select(cols).eq('org_id', orgOf(c)).in('order_id', chunk).order('id').range(from, to),
      );
    let { data: ls, error: le } = await lineQuery('id,order_id,item_id,qty,unit_price_minor,unit,unit_factor');
    if (le && isMissingSchema(le)) ({ data: ls, error: le } = await lineQuery('id,order_id,item_id,qty,unit_price_minor'));
    if (le) throw le;
    type OrderLineRow = {
      id: string;
      order_id: string;
      item_id: string;
      qty: number;
      unit_price_minor: number;
      unit?: string | null;
      unit_factor?: number | null;
    };
    for (const l of (ls ?? []) as unknown as OrderLineRow[])
      lineMap.set(l.order_id, [
        ...(lineMap.get(l.order_id) ?? []),
        {
          id: l.id,
          itemId: l.item_id,
          qty: Number(l.qty),
          unitPriceMinor: Number(l.unit_price_minor),
          unit: l.unit ?? null,
          unitFactor: l.unit_factor == null ? null : Number(l.unit_factor),
        },
      ]);
  }
  const requestIds = rows.map((o) => o.request_id).filter((x): x is string => Boolean(x));
  const requestMap = new Map<string, { id: string; number: string; status: string }>();
  if (requestIds.length) {
    const { data: rs, error: re } = await userDb(c)
      .from('inv_requests')
      .select('id,number,status')
      .eq('org_id', orgOf(c))
      .in('id', requestIds);
    if (re) throw re;
    for (const r of (rs ?? []) as { id: string; number: string; status: string }[]) requestMap.set(r.id, r);
  }
  return rows.map((o) => {
    const lines = lineMap.get(o.id) ?? [];
    const request = o.request_id ? (requestMap.get(o.request_id) ?? null) : null;
    const status =
      o.status === 'cancelled'
        ? 'cancelled'
        : request?.status === 'issued'
          ? 'delivered'
          : request?.status === 'approved'
            ? 'approved'
            : request && request.status !== 'rejected' && request.status !== 'cancelled'
              ? 'stock_requested'
              : 'open';
    return {
      id: o.id,
      number: o.number,
      customerId: o.customer_id,
      warehouseId: o.warehouse_id,
      status,
      lines,
      totalMinor: lines.reduce((n, l) => n + l.qty * l.unitPriceMinor, 0),
      currency: o.currency,
      requestId: o.request_id,
      requestStatus: request?.status ?? null,
      requestNumber: request?.number ?? null,
      createdBy: o.created_by,
      createdAt: o.created_at,
      salespersonId: o.salesperson_id ?? null,
    };
  });
}
async function one(c: Context<AppEnv>, id: string) {
  const [o] = await loadOrders(c, id);
  if (!o) throw new HttpError(404, 'Sales order not found', 'not_found');
  return o;
}
const CUSTOMER_DETAIL_COLUMNS = 'tax_number,commercial_registry,email,address,bank_name,bank_account,default_currency,notes';

/** The optional customer details from a request body, as the database function's parameters (sql/081). Empty means none. */
function customerDetails(body: Record<string, unknown>) {
  const limited = (v: string, max: number, label: string) => {
    if (v.length > max) invalid(`${label} is too long (up to ${max} characters)`);
    return v || null;
  };
  const email = limited(text(body.email), 200, 'Email');
  // The shared rules (packages/shared/src/fieldRules.ts), the same as the screen checks while the person types.
  if (email && !emailOk(email)) invalid('That email address is not valid');
  const currency = text(body.defaultCurrency).toUpperCase();
  if (currency && !/^[A-Z]{3}$/.test(currency)) invalid('A currency is a 3-letter code, for example EGP');
  const taxNumber = limited(text(body.taxNumber), 40, 'Tax registration number');
  if (taxNumber && !registryOk(taxNumber)) invalid(`Tax registration number: ${REGISTRY_RULE}`);
  const registry = limited(text(body.commercialRegistry), 40, 'Commercial registry number');
  if (registry && !registryOk(registry)) invalid(`Commercial registry number: ${REGISTRY_RULE}`);
  const bankAccount = limited(text(body.bankAccount), 60, 'Bank account');
  if (bankAccount && !bankAccountOk(bankAccount)) invalid(`Bank account: ${BANK_RULE}`);
  const all = {
    p_tax_number: taxNumber,
    p_commercial_registry: registry,
    p_email: email,
    p_address: limited(text(body.address), 500, 'Address'),
    p_bank_name: limited(text(body.bankName), 120, 'Bank name'),
    p_bank_account: bankAccount,
    p_default_currency: currency || null,
    p_notes: limited(text(body.notes), 2000, 'Notes'),
  };
  // Only what was given: with none, the call is the old one and works before sql/081 is applied.
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== null));
}

type CustomerRow = {
  id: string;
  code: string;
  name: string;
  contact: string | null;
  city: string | null;
  phone: string | null;
  payment_terms_days: number | null;
  tax_number?: string | null;
  commercial_registry?: string | null;
  email?: string | null;
  address?: string | null;
  bank_name?: string | null;
  bank_account?: string | null;
  default_currency?: string | null;
  notes?: string | null;
  customer_group_id?: string | null;
};

salesRoutes.get('/customers', requirePermission('sales.customers.read'), async (c) => {
  // Every customer, 1000 at a time (lib/paging.ts: a single read stopped at 1000 rows).
  const read = (columns: string) =>
    readAllPages((from, to) =>
      userDb(c)
        .from('sal_customers')
        .select(columns)
        .eq('org_id', orgOf(c))
        .is('deleted_at', null)
        .order('name')
        .order('id')
        .range(from, to),
    );
  // Until sql/081 is applied the new columns do not exist: read the old ones so the list still works.
  // sql/097 adds the customer group; before it is applied the list reads without it.
  let { data, error } = await read(`id,code,name,contact,city,phone,payment_terms_days,${CUSTOMER_DETAIL_COLUMNS},customer_group_id`);
  if (error && isMissingSchema(error))
    ({ data, error } = await read(`id,code,name,contact,city,phone,payment_terms_days,${CUSTOMER_DETAIL_COLUMNS}`));
  if (error && isMissingSchema(error)) ({ data, error } = await read('id,code,name,contact,city,phone,payment_terms_days'));
  if (error) throw error;
  return ok(
    c,
    ((data ?? []) as unknown as CustomerRow[]).map((x) => ({
      id: x.id,
      kind: 'customer',
      code: x.code,
      name: x.name,
      contact: x.contact ?? '',
      city: x.city ?? '',
      phone: x.phone ?? '',
      /** null = the company default (sql/041). */
      paymentTermsDays: x.payment_terms_days,
      // sql/081: business details of the company, shown only to people who can read customers (never in public report links).
      taxNumber: x.tax_number ?? '',
      commercialRegistry: x.commercial_registry ?? '',
      email: x.email ?? '',
      address: x.address ?? '',
      bankName: x.bank_name ?? '',
      bankAccount: x.bank_account ?? '',
      defaultCurrency: x.default_currency ?? '',
      notes: x.notes ?? '',
      /** sql/097: the customer's group (price lists), or null. */
      customerGroupId: x.customer_group_id ?? null,
    })),
  );
});
// A customer's payment terms in days, or null for the company default (sql/041). The database allows owners and admins.
salesRoutes.put('/customers/:id/terms', requirePermission('sales.customers.manage'), async (c) => {
  const days = (await jsonBody(c)).days;
  if (days !== null && (typeof days !== 'number' || !Number.isInteger(days) || days < 0 || days > 365))
    invalid('days must be a whole number from 0 to 365, or null');
  await callRpc<void>(userDb(c), 'sal_set_customer_terms', { p_customer_id: idParam(c), p_days: days });
  return ok(c, { id: idParam(c), paymentTermsDays: days });
});
// Fix a customer's name, contact, city or phone (sql/062, decision D4). The code stays; the old and new values are audited.
salesRoutes.put('/customers/:id', requirePermission('sales.customers.manage'), async (c) => {
  const b = await jsonBody(c);
  const { name, contact, city, phone } = partyBasics(b, 'Customer name', c.var.tenant.phoneRegion);
  const id = idParam(c);
  await callRpc<void>(userDb(c), 'sal_update_customer', {
    p_customer_id: id,
    p_name: name,
    p_contact: contact,
    p_city: city,
    p_phone: phone,
    ...customerDetails(b),
  });
  return ok(c, { id, kind: 'customer', name, contact: contact ?? '', city: city ?? '', phone: phone ?? '' });
});
// Change a customer's code (sql/050). The database allows owners and admins; codes are unique per company.
salesRoutes.put('/customers/:id/code', requirePermission('sales.customers.manage'), async (c) => {
  const code = text((await jsonBody(c)).code);
  if (!/^[A-Za-z0-9-]{1,30}$/.test(code)) invalid('A code is letters, digits and dashes, up to 30');
  await callRpc<void>(userDb(c), 'sal_set_customer_code', { p_customer_id: idParam(c), p_code: code });
  return ok(c, { id: idParam(c), code });
});
salesRoutes.get('/orders', requirePermission('sales.orders.read'), async (c) => ok(c, await loadOrders(c)));
salesRoutes.get('/orders/:id', requirePermission('sales.orders.read'), async (c) => ok(c, await one(c, idParam(c))));
salesRoutes.post('/customers', requirePermission('sales.customers.manage'), async (c) => {
  const b = await jsonBody(c);
  const { name, contact, city, phone } = partyBasics(b, 'Customer name', c.var.tenant.phoneRegion);
  const id = await callRpc<string>(userDb(c), 'sal_create_customer', {
    p_name: name,
    p_contact: contact,
    p_city: city,
    p_phone: phone,
    // sql/050: a typed code, or an automatic one (C-00001) when empty.
    p_code: text(b.code) || null,
    ...customerDetails(b),
  });
  return ok(c, { id, kind: 'customer', name, contact: contact ?? '', city: city ?? '', phone: phone ?? '' }, 201);
});
salesRoutes.post('/orders', requirePermission('sales.orders.create'), async (c) => {
  const b = await jsonBody(c);
  const customerId = text(b.customerId),
    warehouseId = text(b.warehouseId);
  const lines = (Array.isArray(b.lines) ? b.lines : []).map((v) => {
    const l = v as Record<string, unknown>;
    return { itemId: text(l.itemId), qty: Number(l.qty), unitPriceMinor: Number(l.unitPriceMinor), unit: text(l.unit) };
  });
  // A bad line refuses the order and says which (input audit, 25 Nov 2026: bad lines were dropped and the order saved without them).
  lines.forEach((l, i) => {
    if (!UUID_RE.test(l.itemId)) invalid(`Line ${i + 1}: choose an item`);
    if (!isGoodQty(l.qty)) invalid(`Line ${i + 1}: the quantity must be above 0, with at most 3 decimals`);
    if (!Number.isInteger(l.unitPriceMinor) || l.unitPriceMinor < 0 || l.unitPriceMinor > MAX_MINOR)
      invalid(`Line ${i + 1}: the price must be 0 or more`);
  });
  if (!UUID_RE.test(customerId) || !UUID_RE.test(warehouseId) || !lines.length)
    invalid('Customer, warehouse and at least one valid line are required');
  const made = await callRpc<{ id: string }>(userDb(c), 'sal_create_order', {
    p_customer_id: customerId,
    p_warehouse_id: warehouseId,
    p_lines: lines.map(({ unit: _unit, ...l }) => l),
  });
  const unitsError = await setLineUnits(c, 'sal_set_order_line_units', made.id, lines);
  return ok(c, { ...(await one(c, made.id)), unitsError }, 201);
});
// ---- salespeople (sql/135; report 7, Ben 3 Dec 2026): members marked as salespeople; an order's salesperson is its maker by default.
// Changing it needs an owner or admin unless the company switches that off: the database decides who may. Before sql/135 the error
// handler answers 503 not_set_up.
salesRoutes.get('/salespeople', requirePermission('sales.orders.read'), async (c) => {
  const { data, error } = await userDb(c).from('sal_salespeople').select('user_id,active').eq('org_id', orgOf(c));
  if (error) throw error;
  const rows = (data ?? []) as { user_id: string; active: boolean }[];
  const { data: org, error: oe } = await userDb(c).from('organizations').select('settings').eq('id', orgOf(c)).maybeSingle();
  if (oe) throw oe;
  const settings = ((org as { settings?: Record<string, unknown> | null } | null)?.settings ?? {}) as Record<string, unknown>;
  return ok(c, {
    userIds: rows.filter((r) => r.active).map((r) => r.user_id),
    // on unless the company switched it off (sql/135)
    needsManager: settings.salesperson_change_needs_manager !== false,
  });
});
salesRoutes.put('/salespeople/:userId', requirePermission('sales.orders.manage'), async (c) => {
  const userId = c.req.param('userId') ?? '';
  if (!UUID_RE.test(userId)) throw new HttpError(404, 'Not found', 'not_found');
  const body = await jsonBody(c);
  if (typeof body.on !== 'boolean') invalid('on must be true or false');
  await callRpc(userDb(c), 'sal_set_salesperson', { p_user_id: userId, p_on: body.on });
  return ok(c, { userId, on: body.on });
});
salesRoutes.put('/salesperson-rule', requirePermission('sales.orders.manage'), async (c) => {
  const body = await jsonBody(c);
  if (typeof body.needsManager !== 'boolean') invalid('needsManager must be true or false');
  const needsManager = await callRpc<boolean>(userDb(c), 'sal_set_salesperson_rule', { p_needs_manager: body.needsManager });
  return ok(c, { needsManager });
});
salesRoutes.put('/orders/:id/salesperson', requirePermission('sales.orders.create'), async (c) => {
  const id = idParam(c);
  const body = await jsonBody(c);
  const userId = body.userId === null ? null : text(body.userId);
  if (userId !== null && !UUID_RE.test(userId)) invalid('userId must be a person or null');
  await callRpc(userDb(c), 'sal_set_order_salesperson', { p_order_id: id, p_user_id: userId });
  return ok(c, await one(c, id));
});
salesRoutes.post('/orders/:id/request-stock', requirePermission('sales.orders.fulfill'), async (c) => {
  const id = idParam(c);
  await callRpc(userDb(c), 'sal_request_stock', { p_order_id: id });
  return ok(c, await one(c, id));
});
// ---- customer invoices (sql/022): created and voided by database functions; price always comes from the order line
type InvoiceRow = {
  id: string;
  number: string;
  order_id: string;
  customer_id: string;
  invoice_date: string;
  due_date: string;
  currency: string;
  status: string;
  created_at: string;
};
// Columns are read with '*' so that code shipped before sql/086 is applied still works (vatRows.ts computes the old figures then).
salesRoutes.get('/invoices', requirePermission('sales.invoices.read'), async (c) => {
  // ?q= searches on the server: the invoice number, or the customer's name (lib/search.ts; Ben, 25 Nov 2026).
  const q = searchText(c);
  let query = userDb(c).from('sal_invoices').select('*').eq('org_id', orgOf(c));
  if (q) query = query.or(orFilter(q, ['number'], [['customer_id', await idsMatching(userDb(c), 'sal_customers', 'name', orgOf(c), q)]]));
  const { data, error } = await query
    .order('created_at', { ascending: false })
    .order('id')
    .range(...pageRange(c, 200));
  if (error) throw error;
  const rows = (data ?? []) as (InvoiceRow & Record<string, unknown>)[];
  const ids = rows.map((r) => r.id);
  const byInvoice = new Map<string, (LineOut & { orderLineId: string })[]>();
  if (ids.length) {
    // 200 invoices can have more than 1000 lines: read every page (lib/paging.ts).
    const { data: ls, error: le } = await readAllPages((from, to) =>
      userDb(c).from('sal_invoice_lines').select('*').eq('org_id', orgOf(c)).in('invoice_id', ids).order('id').range(from, to),
    );
    if (le) throw le;
    for (const l of (ls ?? []) as (LineRow & { invoice_id: string; order_line_id: string })[]) {
      const a = byInvoice.get(l.invoice_id) ?? [];
      a.push({ orderLineId: l.order_line_id, ...lineOut(l) });
      byInvoice.set(l.invoice_id, a);
    }
  }
  return ok(
    c,
    rows.map((r) => {
      const lines = byInvoice.get(r.id) ?? [];
      const t = docTotals(r, lines);
      return {
        id: r.id,
        number: r.number,
        orderId: r.order_id,
        customerId: r.customer_id,
        invoiceDate: r.invoice_date,
        dueDate: r.due_date,
        currency: r.currency,
        status: r.status,
        lines,
        ...t,
        /** Kept as the gross for older clients (one release; VAT plan section 8). */
        totalMinor: t.grossMinor,
        createdAt: r.created_at,
      };
    }),
  );
});
// One invoice by id, same shape as the list (the list holds the newest 200 only, so a record page must not rely on it).
salesRoutes.get('/invoices/:id', requirePermission('sales.invoices.read'), async (c) => {
  const id = idParam(c);
  const { data: r, error } = await userDb(c).from('sal_invoices').select('*').eq('org_id', orgOf(c)).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!r) throw new HttpError(404, 'Invoice not found', 'not_found');
  const row = r as InvoiceRow & Record<string, unknown>;
  const { data: ls, error: le } = await userDb(c).from('sal_invoice_lines').select('*').eq('org_id', orgOf(c)).eq('invoice_id', id);
  if (le) throw le;
  // Approved credit and debit notes (sql/037): what the customer now owes is the gross less credited plus debited (all gross, sql/086).
  const { data: ns, error: ne } = await userDb(c)
    .from('sal_notes')
    .select('*')
    .eq('org_id', orgOf(c))
    .eq('invoice_id', id)
    .eq('status', 'approved');
  if (ne) throw ne;
  let creditedMinor = 0;
  let debitedMinor = 0;
  for (const n of (ns ?? []) as Record<string, unknown>[]) {
    if (n.kind === 'credit') creditedMinor += noteTotals(n).grossMinor;
    else if (n.kind === 'debit') debitedMinor += noteTotals(n).grossMinor;
  }
  const lines = ((ls ?? []) as (LineRow & { id: string; order_line_id: string })[]).map((l) => ({
    id: l.id,
    orderLineId: l.order_line_id,
    ...lineOut(l),
  }));
  const t = docTotals(row, lines);
  return ok(c, {
    id: row.id,
    number: row.number,
    orderId: row.order_id,
    customerId: row.customer_id,
    invoiceDate: row.invoice_date,
    dueDate: row.due_date,
    currency: row.currency,
    status: row.status,
    lines,
    ...t,
    totalMinor: t.grossMinor,
    creditedMinor,
    debitedMinor,
    createdAt: row.created_at,
  });
});
// Ordered / delivered / invoiced per line of one order, with a flag for what does not match.
salesRoutes.get('/orders/:id/billing', requirePermission('sales.invoices.read'), async (c) => {
  const order = await one(c, idParam(c));
  const { data, error } = await userDb(c)
    .from('sal_invoice_lines')
    .select('order_line_id,qty,sal_invoices!inner(status)')
    .eq('org_id', orgOf(c))
    .in(
      'order_line_id',
      order.lines.map((l: { id?: string }) => l.id ?? ''),
    );
  if (error) throw error;
  const invoiced = new Map<string, number>();
  for (const l of (data ?? []) as unknown as {
    order_line_id: string;
    qty: number;
    sal_invoices: { status: string } | { status: string }[];
  }[]) {
    const st = Array.isArray(l.sal_invoices) ? l.sal_invoices[0]?.status : l.sal_invoices?.status;
    if (st === 'issued') invoiced.set(l.order_line_id, (invoiced.get(l.order_line_id) ?? 0) + Number(l.qty));
  }
  return ok(
    c,
    billingFor(
      order.lines.map((l: { id?: string; itemId: string; qty: number }) => ({ orderLineId: l.id ?? '', itemId: l.itemId, qty: l.qty })),
      order.requestStatus,
      invoiced,
    ),
  );
});
salesRoutes.post('/orders/:id/invoices', requirePermission('sales.invoices.manage'), async (c) => {
  const id = idParam(c);
  const b = await jsonBody(c);
  const date = text(b.invoiceDate) || new Date().toISOString().slice(0, 10);
  const lines = (Array.isArray(b.lines) ? b.lines : [])
    .map((v) => {
      const l = v as Record<string, unknown>;
      // Optional VAT rate per line (sql/086): one of the company's rate ids, or "exempt". Omitted: the item's, else the company default.
      const taxRateId = text(l.taxRateId);
      if (taxRateId && taxRateId !== 'exempt' && !UUID_RE.test(taxRateId)) invalid('taxRateId must be a tax rate id or "exempt"');
      return { orderLineId: text(l.orderLineId), qty: Number(l.qty), ...(taxRateId ? { taxRateId } : {}) };
    })
    .filter((l) => UUID_RE.test(l.orderLineId) && Number.isFinite(l.qty) && l.qty > 0);
  if (!isIsoDay(date) || !lines.length) invalid('An invoice date and at least one valid line are required');
  const made = await callRpc<{ id: string; number: string }>(userDb(c), 'sal_create_invoice', {
    p_order_id: id,
    p_invoice_date: date,
    p_lines: lines,
  });
  return ok(c, made, 201);
});
salesRoutes.post('/invoices/:id/void', requirePermission('sales.invoices.manage'), async (c) => {
  const id = idParam(c);
  await callRpc(userDb(c), 'sal_void_invoice', { p_invoice_id: id });
  return ok(c, { id, status: 'void' });
});
salesRoutes.post('/orders/:id/cancel', requirePermission('sales.orders.manage'), async (c) => {
  const id = idParam(c);
  await callRpc(userDb(c), 'sal_cancel_order', { p_order_id: id });
  return ok(c, await one(c, id));
});
// ---- credit and debit notes with approval (sql/037); see ./notes.ts
registerNoteRoutes(salesRoutes);
registerPriceRoutes(salesRoutes);
registerPrintRoutes(salesRoutes);

// ---- Bosta shipments (sql/058). A courier update never changes stock or money; cash on delivery is settled in finance.
const SHIP_COLS =
  'id, order_id, provider, reference, tracking, status, state_code, cod_minor, currency, recipient_name, recipient_phone, city, address, simulated, note, created_at, updated_at';
const str = (x: unknown) => (typeof x === 'string' ? x.trim() : '');

salesRoutes.get('/shipments', requirePermission('sales.orders.read'), async (c) => {
  const order = c.req.query('orderId') ?? '';
  if (order && !UUID_RE.test(order)) invalid('Invalid order');
  let q = userDb(c)
    .from('sal_shipments')
    .select(SHIP_COLS)
    .eq('org_id', c.var.tenant.orgId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    // Older shipments page by page (?offset=; input and speed audit: the list stopped at 100).
    .range(...pageRange(c, 100));
  if (order) q = q.eq('order_id', order);
  const { data, error } = await q;
  if (error) throw error;
  return ok(c, data ?? []);
});

salesRoutes.post('/shipments', requirePermission('sales.orders.fulfill'), async (c) => {
  const b = await jsonBody(c);
  const orderId = str(b.orderId);
  const cod = b.codMinor === undefined || b.codMinor === null ? 0 : Number(b.codMinor);
  if (
    !UUID_RE.test(orderId) ||
    !str(b.recipientName) ||
    str(b.recipientPhone).length < 5 ||
    !str(b.city) ||
    str(b.address).length < 3 ||
    !Number.isInteger(cod) ||
    cod < 0
  )
    invalid('Order, recipient name, phone, city and address are required; cash on delivery must be zero or more');
  const db = userDb(c);
  const ship = await callRpc<ShipmentInfo>(db, 'sal_create_shipment', {
    p_order_id: orderId,
    p_recipient_name: str(b.recipientName),
    p_recipient_phone: str(b.recipientPhone),
    p_city: str(b.city),
    p_address: str(b.address),
    p_cod_minor: cod,
  });
  // sql/082 removed test mode; a test-mode shipment can only appear while 082 is not applied yet on this database.
  if (ship.simulated) {
    await callRpc<void>(db, 'sal_shipment_fail', { p_shipment_id: ship.id, p_reason: 'test mode' }).catch(() => undefined);
    throw new HttpError(503, 'Shipments are being updated. Try again after the database update (sql/082).', 'not_set_up');
  }
  try {
    const { tracking } = await createBostaDelivery(c.env, db, ship, new URL(c.req.url).origin);
    return ok(c, { ...ship, tracking }, 201);
  } catch (e) {
    const reason = e instanceof Error ? e.message : 'Bosta could not be reached';
    await callRpc<void>(db, 'sal_shipment_fail', { p_shipment_id: ship.id, p_reason: reason }).catch(() => undefined);
    throw new HttpError(502, reason, 'provider_error');
  }
});

salesRoutes.post('/shipments/:id/cancel', requirePermission('sales.orders.fulfill'), async (c) => {
  const id = idParam(c);
  await callRpc<void>(userDb(c), 'sal_cancel_shipment', { p_shipment_id: id });
  return ok(c, { id, status: 'cancelled' });
});

// ---- Shopify orders in (sql/059): what arrived and what is held for review. The test order went with test mode (sql/082).
salesRoutes.get('/online-orders', requirePermission('core.integrations.view'), async (c) => {
  const { data, error } = await userDb(c)
    .from('sal_shopify_orders')
    .select('id, shopify_order_id, shopify_name, status, review_reason, sales_order_id, simulated, total_minor, currency, created_at')
    .eq('org_id', c.var.tenant.orgId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return ok(c, data ?? []);
});
