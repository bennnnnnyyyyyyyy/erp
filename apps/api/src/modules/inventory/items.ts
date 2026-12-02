import { barcodeForms, matchBarcode } from '@erp/shared';
import type { Hono } from 'hono';
import type { AppEnv } from '../../env';
import { invalid, jsonBody } from '../../lib/body';
import { userDb } from '../../lib/db.user';
import { pageRange, readAllPages } from '../../lib/paging';
import { HttpError, isMissingSchema } from '../../lib/errors';
import { callRpc, callRpcRows } from '../../lib/rpc';
import { ok } from '../../lib/response';
import { requirePermission } from '../../middleware/tenant';
import { UUID_RE, idParam, orgOf, text } from './helpers';

type ItemRow = {
  id: string;
  sku: string;
  name: string;
  name_ar: string | null;
  uom: string;
  reorder_level: number | null;
  tracks_batches?: boolean;
  storage_condition_id?: string | null;
  default_tax_rate_id?: string | null;
  group_id?: string | null;
  max_level?: number | null;
  barcode?: string | null;
};
const toItem = (r: ItemRow) => ({
  id: r.id,
  sku: r.sku,
  name: r.name,
  nameAr: r.name_ar ?? '',
  uom: r.uom,
  reorderLevel: r.reorder_level === null ? null : Number(r.reorder_level),
  tracksBatches: Boolean(r.tracks_batches),
  storageConditionId: r.storage_condition_id ?? null,
  /** The item's own VAT rate (null = the company default); sql/036 column, set without e-invoicing since sql/092. */
  vatRateId: r.default_tax_rate_id ?? null,
  /** The item's group (sql/095), or null. */
  groupId: r.group_id ?? null,
  /** The level a reorder fills stock up to (sql/106), or null. */
  maxLevel: r.max_level == null ? null : Number(r.max_level),
  /** The item's barcode (sql/108), or null. */
  barcode: r.barcode ?? null,
});

const ITEM_COLUMNS = 'id, sku, name, name_ar, uom, reorder_level, tracks_batches, storage_condition_id, default_tax_rate_id';
// group_id comes with sql/095; before it is applied the item list falls back to the columns above, so nothing else breaks.
const ITEM_COLUMNS_WITH_GROUP = `${ITEM_COLUMNS}, group_id`;
// max_level comes with sql/106 (the low stock pop-up); the same fallback applies.
const ITEM_COLUMNS_WITH_MAX = `${ITEM_COLUMNS_WITH_GROUP}, max_level`;
// barcode comes with sql/108 (scanning step 2); the same fallback applies.
const ITEM_COLUMNS_WITH_BARCODE = `${ITEM_COLUMNS_WITH_MAX}, barcode`;
/** A barcode as sql/108 accepts it: printable ASCII without spaces, 1 to 64 characters. */
export const BARCODE_RE = /^[!-~]{1,64}$/;

export function registerItemRoutes(inventoryRoutes: Hono<AppEnv>) {
  inventoryRoutes.get('/items', requirePermission('inventory.items.read'), async (c) => {
    // Every item, 1000 at a time (lib/paging.ts: a single read stopped at 1000 rows).
    const list = (columns: string) =>
      readAllPages((from, to) =>
        userDb(c).from('inv_items').select(columns).eq('org_id', orgOf(c)).is('deleted_at', null).order('sku').order('id').range(from, to),
      );
    // Also on "permission denied" (42501): inv_items is read through column grants, and a new column without its grant must not
    // block every screen that lists items (sql/095 shipped without one; fixed by sql/096).
    const fallBack = (e: unknown) => !!e && (isMissingSchema(e) || (e as { code?: string }).code === '42501');
    let { data, error } = await list(ITEM_COLUMNS_WITH_BARCODE);
    if (fallBack(error)) ({ data, error } = await list(ITEM_COLUMNS_WITH_MAX));
    if (fallBack(error)) ({ data, error } = await list(ITEM_COLUMNS_WITH_GROUP));
    if (fallBack(error)) ({ data, error } = await list(ITEM_COLUMNS));
    if (error) throw error;
    return ok(c, ((data ?? []) as unknown as ItemRow[]).map(toItem));
  });

  // Find one live item by its barcode (scanning step 2): the camera reads the code, the form asks here. Row level security keeps it to
  // the signed-in company. Not found: 404 not_found. Before sql/108: 503 not_set_up (the global missing-schema answer).
  // A product number read with its check digit or other leading zeros also finds the item; the exact text wins (barcodeForms, 2 Dec 2026).
  inventoryRoutes.get('/items/by-barcode/:code', requirePermission('inventory.items.read'), async (c) => {
    const code = decodeURIComponent(c.req.param('code') ?? '').trim();
    if (!BARCODE_RE.test(code)) invalid('A barcode is up to 64 letters, digits or symbols, without spaces');
    const { data: rows, error } = await userDb(c)
      .from('inv_items')
      .select(ITEM_COLUMNS_WITH_BARCODE)
      .eq('org_id', orgOf(c))
      .in('barcode', barcodeForms(code))
      .is('deleted_at', null)
      .limit(10);
    const data = matchBarcode(code, (rows ?? []) as unknown as ItemRow[], (r) => r.barcode);
    if (error) {
      if (isMissingSchema(error) || (error as { code?: string }).code === '42501')
        throw new HttpError(503, 'Barcodes need a database update (sql/108) first.', 'not_set_up');
      throw error;
    }
    if (!data) throw new HttpError(404, 'No item has this barcode', 'not_found');
    return ok(c, toItem(data as unknown as ItemRow));
  });

  // Set or clear an item's barcode: { barcode } (null or blank clears). sql/108 checks the role, the format and that no other live item
  // of the company has it (409 duplicate, naming that item); audited.
  inventoryRoutes.put('/items/:id/barcode', requirePermission('inventory.items.manage'), async (c) => {
    const id = idParam(c);
    const raw = (await jsonBody(c)).barcode;
    if (raw !== null && raw !== undefined && typeof raw !== 'string') invalid('barcode must be text or null');
    const barcode = typeof raw === 'string' && raw.trim() ? raw.trim() : null;
    if (barcode !== null && !BARCODE_RE.test(barcode)) invalid('A barcode is up to 64 letters, digits or symbols, without spaces');
    await callRpc<void>(userDb(c), 'inv_set_item_barcode', { p_item_id: id, p_barcode: barcode });
    return ok(c, { id, barcode });
  });

  inventoryRoutes.get('/stock', requirePermission('inventory.items.read'), async (c) => {
    // Items x warehouses passes 1000 rows quickly: read every page (lib/paging.ts).
    const { data, error } = await readAllPages((from, to) =>
      userDb(c)
        .from('inv_stock_balances')
        .select('item_id, warehouse_id, on_hand, reserved')
        .eq('org_id', orgOf(c))
        .order('item_id')
        .order('warehouse_id')
        .range(from, to),
    );
    if (error) throw error;
    return ok(
      c,
      ((data ?? []) as { item_id: string; warehouse_id: string; on_hand: number; reserved: number }[]).map((s) => ({
        itemId: s.item_id,
        warehouseId: s.warehouse_id,
        onHand: Number(s.on_hand),
        reserved: Number(s.reserved),
        available: Number(s.on_hand) - Number(s.reserved),
      })),
    );
  });

  // The latest stock movements; ?itemId= limits them to one item (the item page, inventory redesign 10 Nov 2026).
  inventoryRoutes.get('/ledger', requirePermission('inventory.items.read'), async (c) => {
    const itemId = c.req.query('itemId');
    if (itemId !== undefined && !UUID_RE.test(itemId)) invalid('itemId must be an item id');
    let query = userDb(c)
      .from('inv_stock_moves')
      .select('id, item_id, warehouse_id, qty, kind, request_id, ref, posted_by, posted_at, inv_requests(number)')
      .eq('org_id', orgOf(c));
    if (itemId) query = query.eq('item_id', itemId);
    const { data, error } = await query.order('id', { ascending: false }).range(...pageRange(c, 500));
    if (error) throw error;
    type LedgerRow = {
      id: number;
      item_id: string;
      warehouse_id: string;
      qty: number;
      kind: string;
      request_id: string | null;
      ref: string | null;
      posted_by: string;
      posted_at: string;
      inv_requests: { number: string } | { number: string }[] | null;
    };
    return ok(
      c,
      ((data ?? []) as unknown as LedgerRow[]).map((m) => {
        const req = Array.isArray(m.inv_requests) ? m.inv_requests[0] : m.inv_requests;
        return {
          id: m.id,
          itemId: m.item_id,
          warehouseId: m.warehouse_id,
          qty: Number(m.qty),
          kind: m.kind,
          requestId: m.request_id,
          requestNumber: req?.number ?? null,
          ref: m.ref,
          postedBy: m.posted_by,
          postedAt: m.posted_at,
        };
      }),
    );
  });

  // The company's item code format and the next free code (sql/075). Before the migration is applied there is simply no format.
  inventoryRoutes.get('/sku-format', requirePermission('inventory.items.read'), async (c) => {
    try {
      const format = await callRpc<{ prefix: string; digits: number } | null>(userDb(c), 'inv_sku_format', {});
      // The next code needs a role that can create items; a viewer just sees the format.
      let next: string | null = null;
      try {
        next = await callRpc<string | null>(userDb(c), 'inv_next_sku', {});
      } catch (err) {
        if (!(err instanceof HttpError) || err.status !== 403) throw err;
      }
      return ok(c, { format: format ?? null, next });
    } catch (err) {
      if (isMissingSchema(err)) return ok(c, { format: null, next: null });
      throw err;
    }
  });
  // Choose the format once: a prefix and how many digits (ITM- and 4 gives ITM-0001). Owners and admins; the change is audited.
  inventoryRoutes.put('/sku-format', requirePermission('inventory.items.manage'), async (c) => {
    const body = await jsonBody(c);
    const prefix = text(body.prefix).toUpperCase();
    const digits = Number(body.digits);
    if (!/^[A-Z0-9-]{0,12}$/.test(prefix)) invalid('A prefix is letters, digits and dashes, up to 12');
    if (!Number.isInteger(digits) || digits < 1 || digits > 8) invalid('Digits must be a whole number from 1 to 8');
    const format = await callRpc<{ prefix: string; digits: number }>(userDb(c), 'inv_set_sku_format', {
      p_prefix: prefix,
      p_digits: digits,
    });
    const next = await callRpc<string | null>(userDb(c), 'inv_next_sku', {});
    return ok(c, { format, next });
  });

  inventoryRoutes.post('/items', requirePermission('inventory.items.manage'), async (c) => {
    const body = await jsonBody(c);
    const sku = text(body.sku);
    const name = text(body.name);
    // A blank code is allowed: under the prefix or group rule the database gives the next one (sql/095); under "typed" it refuses.
    if (!name) invalid('Item name is required');
    const rawGroup = body.groupId;
    const groupId = rawGroup === null || rawGroup === undefined || rawGroup === '' ? null : rawGroup;
    if (groupId !== null && (typeof groupId !== 'string' || !UUID_RE.test(groupId))) invalid('groupId must be an item group id or null');
    const opening = Number(body.openingQty ?? 0);
    if (!Number.isFinite(opening) || opening < 0) invalid('Opening stock must be zero or more');
    const cost = body.unitCostMinor === undefined || body.unitCostMinor === null ? null : Number(body.unitCostMinor);
    if (cost !== null && (!Number.isInteger(cost) || cost < 0))
      invalid('unitCostMinor must be a whole number of minor units, zero or more');
    // A typed code that is already used (by a live or a removed item: codes stay unique) is named here. The database refuses it too,
    // but only as "SKU already exists or a value is not valid", which people read as a problem with the cost they typed (Ben's live
    // test, 25 Nov 2026: every cost, "1,500" or "10", gave "the same error message").
    if (sku) {
      const used = await userDb(c).from('inv_items').select('name, deleted_at').eq('org_id', orgOf(c)).eq('sku', sku).maybeSingle();
      if (used.error) throw used.error;
      if (used.data) {
        const u = used.data as { name: string; deleted_at: string | null };
        const why = u.deleted_at
          ? 'This item code was used by a removed item; choose another code'
          : 'This item code is already used; choose another code';
        throw new HttpError(409, `${why}: ${sku} (${u.name})`, 'duplicate');
      }
    }
    // Optional barcode (sql/108). Checked before the item is made, so a taken barcode does not leave an item behind.
    const barcode = typeof body.barcode === 'string' && body.barcode.trim() ? body.barcode.trim() : null;
    if (barcode !== null) {
      if (!BARCODE_RE.test(barcode)) invalid('A barcode is up to 64 letters, digits or symbols, without spaces');
      const taken = await userDb(c)
        .from('inv_items')
        .select('sku')
        .eq('org_id', orgOf(c))
        .eq('barcode', barcode)
        .is('deleted_at', null)
        .maybeSingle();
      if (taken.error) {
        if (isMissingSchema(taken.error) || (taken.error as { code?: string }).code === '42501')
          throw new HttpError(503, 'Barcodes need a database update (sql/108) first.', 'not_set_up');
        throw taken.error;
      }
      if (taken.data) throw new HttpError(409, `Item ${(taken.data as { sku: string }).sku} already has this barcode`, 'duplicate');
    }
    const id = await callRpc<string>(userDb(c), 'inv_create_item', {
      p_sku: sku,
      p_name: name,
      p_name_ar: text(body.nameAr) || null,
      p_uom: text(body.uom) || 'piece',
      p_opening_qty: opening,
      p_warehouse_id: text(body.warehouseId) || null,
      // sql/046: opening stock is a receipt, so it carries its unit cost (required once accounting is on; it also sets the average).
      p_unit_cost_minor: opening > 0 ? cost : null,
      // Sent only with a group, so creating items keeps working before sql/095 is applied.
      ...(groupId ? { p_group_id: groupId } : {}),
    });
    // No opening stock: the optional average cost is set by hand (efficiency audit 2026-11-04, F4), the existing audited function,
    // owners and admins only. With opening stock the receipt above already set it.
    if (opening === 0 && cost !== null && cost > 0)
      await callRpc<void>(userDb(c), 'inv_set_item_cost', { p_item_id: id, p_unit_cost_minor: cost });
    if (barcode !== null) await callRpc<void>(userDb(c), 'inv_set_item_barcode', { p_item_id: id, p_barcode: barcode });
    // The code may have been given by the database: read it back.
    const { data: saved, error: readError } = await userDb(c)
      .from('inv_items')
      .select('sku')
      .eq('org_id', orgOf(c))
      .eq('id', id)
      .maybeSingle();
    if (readError) throw readError;
    return ok(
      c,
      toItem({
        id,
        sku: (saved as { sku: string } | null)?.sku ?? sku.toUpperCase(),
        name,
        name_ar: text(body.nameAr) || null,
        uom: text(body.uom) || 'piece',
        reorder_level: null,
        group_id: groupId as string | null,
        barcode,
      }),
      201,
    );
  });

  // Average cost and stock value per item (sql/023 inv_item_costs). The database allows owners and admins only; others get FORBIDDEN,
  // and the item page then simply leaves cost out.
  inventoryRoutes.get('/item-costs', requirePermission('inventory.items.read'), async (c) => {
    // sql/114: one JSON value, not cut at 1,000 items (the old function while sql/114 is not applied)
    const rows = await callRpcRows<{ item_id: string; avg_cost_minor: number | null; on_hand: number; value_minor: number | null }>(
      userDb(c),
      'inv_item_costs_json',
      'inv_item_costs',
    );
    return ok(
      c,
      (rows ?? []).map((r) => ({
        itemId: r.item_id,
        avgCostMinor: r.avg_cost_minor === null ? null : Number(r.avg_cost_minor),
        onHand: Number(r.on_hand),
        valueMinor: r.value_minor === null ? null : Number(r.value_minor),
      })),
    );
  });

  // Fix an item's name in English and Arabic (sql/062, decision D4). The SKU and unit stay; the old and new names are audited.
  inventoryRoutes.put('/items/:id', requirePermission('inventory.items.manage'), async (c) => {
    const body = await jsonBody(c);
    const name = text(body.name);
    if (!name) invalid('Item name is required');
    const id = idParam(c);
    await callRpc<void>(userDb(c), 'inv_update_item', { p_item_id: id, p_name: name, p_name_ar: text(body.nameAr) || null });
    return ok(c, { id, name, nameAr: text(body.nameAr) || null });
  });

  // An item's own VAT rate (sql/092; null = the company default). Owners and admins in the database; no e-invoicing module needed.
  inventoryRoutes.put('/items/:id/vat-rate', requirePermission('inventory.items.manage'), async (c) => {
    const id = idParam(c);
    const raw = (await jsonBody(c)).rateId;
    const rateId = raw === null || raw === undefined || raw === '' ? null : raw;
    if (rateId !== null && (typeof rateId !== 'string' || !UUID_RE.test(rateId))) invalid('rateId must be a VAT rate id or null');
    await callRpc<void>(userDb(c), 'inv_set_item_vat_rate', { p_item_id: id, p_rate_id: rateId });
    return ok(c, { id, vatRateId: rateId });
  });
  // Set an item's average cost by hand (sql/023 `inv_set_item_cost`: owners and admins only, audited, logged in inv_cost_log). The route
  // check is the early rejection; the database allows only owners and admins. Used by Settings-free flows such as the setup wizard.
  inventoryRoutes.put('/items/:id/cost', requirePermission('inventory.items.manage'), async (c) => {
    const unitCostMinor = Number((await jsonBody(c)).unitCostMinor);
    if (!Number.isInteger(unitCostMinor) || unitCostMinor < 0) invalid('unitCostMinor must be a whole number of minor units, zero or more');
    await callRpc<void>(userDb(c), 'inv_set_item_cost', { p_item_id: idParam(c), p_unit_cost_minor: unitCostMinor });
    return ok(c, { id: idParam(c), unitCostMinor });
  });

  inventoryRoutes.post('/items/:id/reorder-level', requirePermission('inventory.reorder.manage'), async (c) => {
    const id = idParam(c);
    const body = await jsonBody(c);
    const raw = body.level;
    const level = raw === null ? null : Number(raw);
    if (raw === undefined || (level !== null && (!Number.isFinite(level) || level < 0)))
      invalid('Reorder level must be zero or more, or empty');
    await callRpc<void>(userDb(c), 'inv_set_reorder_level', { p_item_id: id, p_level: level });
    const one = (columns: string) => userDb(c).from('inv_items').select(columns).eq('org_id', orgOf(c)).eq('id', id).maybeSingle();
    let { data, error } = await one(ITEM_COLUMNS_WITH_GROUP);
    if (error && (isMissingSchema(error) || (error as { code?: string }).code === '42501')) ({ data, error } = await one(ITEM_COLUMNS));
    if (error) throw error;
    if (!data) throw new HttpError(404, 'Item not found', 'not_found');
    return ok(c, toItem(data as unknown as ItemRow));
  });

  // ------------------------------------------------------------------ item units (sql/044)
  // Extra units per item with a conversion factor to the base unit. Owners and admins change them (the database checks); everyone reads.

  inventoryRoutes.get('/items/:id/units', requirePermission('inventory.items.read'), async (c) => {
    const { data, error } = await userDb(c)
      .from('inv_item_units')
      .select('id, unit, factor, for_purchase, for_sale, updated_at')
      .eq('org_id', orgOf(c))
      .eq('item_id', idParam(c))
      .is('deleted_at', null)
      .order('factor');
    if (error) throw error;
    return ok(
      c,
      ((data ?? []) as { id: string; unit: string; factor: number; for_purchase: boolean; for_sale: boolean; updated_at: string }[]).map(
        (u) => ({
          id: u.id,
          unit: u.unit,
          factor: Number(u.factor),
          forPurchase: u.for_purchase,
          forSale: u.for_sale,
          updatedAt: u.updated_at,
        }),
      ),
    );
  });

  // Add or change one unit: { unit, factor, forPurchase?, forSale? }.
  inventoryRoutes.put('/items/:id/units', requirePermission('inventory.items.manage'), async (c) => {
    const body = await jsonBody(c);
    const unit = text(body.unit);
    const factor = Number(body.factor);
    if (!unit || unit.length > 32 || !Number.isFinite(factor) || factor <= 0)
      invalid('A unit name (up to 32 characters) and a factor above zero are required');
    const id = await callRpc<string>(userDb(c), 'inv_set_item_unit', {
      p_item_id: idParam(c),
      p_unit: unit,
      p_factor: factor,
      p_for_purchase: body.forPurchase !== false,
      p_for_sale: body.forSale !== false,
    });
    return ok(c, { id, unit, factor, forPurchase: body.forPurchase !== false, forSale: body.forSale !== false });
  });

  inventoryRoutes.delete('/items/:id/units/:unit', requirePermission('inventory.items.manage'), async (c) => {
    const unit = decodeURIComponent(c.req.param('unit') ?? '').trim();
    if (!unit) invalid('A unit is required');
    await callRpc<void>(userDb(c), 'inv_remove_item_unit', { p_item_id: idParam(c), p_unit: unit });
    return ok(c, { removed: true });
  });

  // Every item's extra units and its default buying and selling units, for the order forms' unit pickers (sql/044, sql/101). Before
  // sql/101 is applied the defaults are simply empty.
  inventoryRoutes.get('/item-units', requirePermission('inventory.items.read'), async (c) => {
    const { data, error } = await readAllPages((from, to) =>
      userDb(c)
        .from('inv_item_units')
        .select('item_id, unit, factor, for_purchase, for_sale')
        .eq('org_id', orgOf(c))
        .is('deleted_at', null)
        .order('factor')
        .order('id')
        .range(from, to),
    );
    if (error) throw error;
    const defaults = await userDb(c)
      .from('inv_items')
      .select('id, default_purchase_unit, default_sale_unit')
      .eq('org_id', orgOf(c))
      .is('deleted_at', null)
      .or('default_purchase_unit.not.is.null,default_sale_unit.not.is.null');
    if (defaults.error && !isMissingSchema(defaults.error)) throw defaults.error;
    type UnitRow = { item_id: string; unit: string; factor: number; for_purchase: boolean; for_sale: boolean };
    type DefaultRow = { id: string; default_purchase_unit: string | null; default_sale_unit: string | null };
    return ok(c, {
      units: ((data ?? []) as UnitRow[]).map((u) => ({
        itemId: u.item_id,
        unit: u.unit,
        factor: Number(u.factor),
        forPurchase: u.for_purchase,
        forSale: u.for_sale,
      })),
      defaults: (defaults.error ? [] : ((defaults.data ?? []) as DefaultRow[])).map((d) => ({
        itemId: d.id,
        purchaseUnit: d.default_purchase_unit,
        saleUnit: d.default_sale_unit,
      })),
    });
  });

  // The units new lines start with: { purchaseUnit, saleUnit } (null or the base unit = the base unit). Owners and admins (database).
  inventoryRoutes.put('/items/:id/default-units', requirePermission('inventory.items.manage'), async (c) => {
    const body = await jsonBody(c);
    const purchaseUnit = text(body.purchaseUnit) || null;
    const saleUnit = text(body.saleUnit) || null;
    if ((purchaseUnit?.length ?? 0) > 32 || (saleUnit?.length ?? 0) > 32) invalid('A unit name is up to 32 characters');
    await callRpc<void>(userDb(c), 'inv_set_item_default_units', {
      p_item_id: idParam(c),
      p_purchase_unit: purchaseUnit,
      p_sale_unit: saleUnit,
    });
    return ok(c, { purchaseUnit, saleUnit });
  });

  // Convert a quantity in a unit to the base unit: ?unit=box&qty=3.
  inventoryRoutes.get('/items/:id/to-base', requirePermission('inventory.items.read'), async (c) => {
    const qty = Number(c.req.query('qty'));
    if (!Number.isFinite(qty)) invalid('qty must be a number');
    const base = await callRpc<number>(userDb(c), 'inv_to_base_qty', {
      p_item_id: idParam(c),
      p_unit: c.req.query('unit') || null,
      p_qty: qty,
    });
    return ok(c, { qty: Number(base) });
  });
}
