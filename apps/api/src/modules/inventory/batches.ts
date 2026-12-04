import type { Hono } from 'hono';
import type { AppEnv } from '../../env';
import { ISO_DAY, invalid, jsonBody } from '../../lib/body';
import { userDb } from '../../lib/db.user';
import { callRpc, callRpcRows } from '../../lib/rpc';
import { isMissingSchema } from '../../lib/errors';
import { ok } from '../../lib/response';
import { requirePermission } from '../../middleware/tenant';
import { pageRange } from '../../lib/paging';
import { UUID_RE, idParam, orgOf, text } from './helpers';

const DATE_RE = ISO_DAY; // a real day, years 1900-2100 (lib/body.ts)

export function registerBatchRoutes(inventoryRoutes: Hono<AppEnv>) {
  inventoryRoutes.get('/storage-conditions', requirePermission('inventory.batches.read'), async (c) => {
    const { data, error } = await userDb(c)
      .from('inv_storage_conditions')
      .select('id, name, min_temp_c, max_temp_c')
      .eq('org_id', orgOf(c))
      .order('name');
    if (error) throw error;
    return ok(
      c,
      (data ?? []).map((s) => ({
        id: s.id,
        name: s.name,
        minTempC: s.min_temp_c === null ? null : Number(s.min_temp_c),
        maxTempC: s.max_temp_c === null ? null : Number(s.max_temp_c),
      })),
    );
  });

  inventoryRoutes.post('/storage-conditions', requirePermission('inventory.batches.manage'), async (c) => {
    const b = await jsonBody(c);
    const name = text(b.name);
    const min = b.minTempC === null || b.minTempC === undefined || b.minTempC === '' ? null : Number(b.minTempC);
    const max = b.maxTempC === null || b.maxTempC === undefined || b.maxTempC === '' ? null : Number(b.maxTempC);
    if (!name || (min !== null && !Number.isFinite(min)) || (max !== null && !Number.isFinite(max)))
      invalid('A name is required; temperatures must be numbers');
    const id = await callRpc<string>(userDb(c), 'inv_create_storage_condition', { p_name: name, p_min_temp_c: min, p_max_temp_c: max });
    return ok(c, { id }, 201);
  });

  inventoryRoutes.post('/warehouses/:id/storage', requirePermission('inventory.batches.manage'), async (c) => {
    const id = idParam(c);
    const cond = text((await jsonBody(c)).conditionId);
    if (cond && !UUID_RE.test(cond)) invalid('Invalid condition');
    await callRpc(userDb(c), 'inv_set_warehouse_storage', { p_warehouse_id: id, p_condition_id: cond || null });
    return ok(c, { id });
  });

  inventoryRoutes.post('/items/:id/batching', requirePermission('inventory.batches.manage'), async (c) => {
    const id = idParam(c);
    const b = await jsonBody(c);
    const cond = text(b.conditionId);
    if (typeof b.tracks !== 'boolean' || (cond && !UUID_RE.test(cond))) invalid('tracks (true/false) is required');
    await callRpc(userDb(c), 'inv_set_item_batching', { p_item_id: id, p_tracks: b.tracks, p_condition_id: cond || null });
    return ok(c, { id });
  });

  inventoryRoutes.get('/batches', requirePermission('inventory.batches.read'), async (c) => {
    // ?itemId=: one item's batches (its item page), so they are never cut by the page size of the whole list.
    const item = c.req.query('itemId') ?? '';
    if (item && !UUID_RE.test(item)) invalid('Invalid item');
    let q = userDb(c)
      .from('inv_batches')
      .select('id, item_id, batch_no, mfg_date, expiry_date, status, supplier_id, inv_batch_balances(warehouse_id, qty)')
      .eq('org_id', orgOf(c))
      .neq('batch_no', 'UNBATCHED');
    if (item) q = q.eq('item_id', item);
    const { data, error } = await q
      .order('expiry_date', { ascending: true, nullsFirst: false })
      .order('id')
      // More batches page by page (?offset=; input and speed audit: the list stopped at 500).
      .range(...pageRange(c, 500));
    if (error) throw error;
    return ok(
      c,
      (data ?? []).map((b) => ({
        id: b.id,
        itemId: b.item_id,
        batchNo: b.batch_no,
        mfgDate: b.mfg_date,
        expiryDate: b.expiry_date,
        status: b.status,
        supplierId: b.supplier_id,
        stock: ((b.inv_batch_balances ?? []) as { warehouse_id: string; qty: number }[]).map((s) => ({
          warehouseId: s.warehouse_id,
          qty: Number(s.qty),
        })),
      })),
    );
  });

  inventoryRoutes.post('/batches', requirePermission('inventory.batches.receive'), async (c) => {
    const b = await jsonBody(c);
    const itemId = text(b.itemId),
      warehouseId = text(b.warehouseId),
      batchNo = text(b.batchNo);
    const qty = Number(b.qty),
      mfg = text(b.mfgDate),
      exp = text(b.expiryDate),
      supplier = text(b.supplierId);
    // sql/046: the unit cost of the received batch (required once accounting is on; when given it also updates the average cost).
    const cost = b.unitCostMinor === undefined || b.unitCostMinor === null || b.unitCostMinor === '' ? null : Number(b.unitCostMinor);
    if (cost !== null && (!Number.isInteger(cost) || cost < 0))
      invalid('unitCostMinor must be a whole number of minor units, zero or more');
    if (
      !UUID_RE.test(itemId) ||
      !UUID_RE.test(warehouseId) ||
      !batchNo ||
      !Number.isFinite(qty) ||
      qty <= 0 ||
      (mfg && !DATE_RE.test(mfg)) ||
      (exp && !DATE_RE.test(exp)) ||
      (supplier && !UUID_RE.test(supplier))
    ) {
      invalid('Item, warehouse, batch number and a quantity above zero are required');
    }
    const id = await callRpc<string>(userDb(c), 'inv_receive_batch', {
      p_item_id: itemId,
      p_warehouse_id: warehouseId,
      p_qty: qty,
      p_batch_no: batchNo,
      p_mfg_date: mfg || null,
      p_expiry_date: exp || null,
      p_supplier_id: supplier || null,
      p_unit_cost_minor: cost,
    });
    return ok(c, { id }, 201);
  });

  inventoryRoutes.post('/batches/:id/status', requirePermission('inventory.batches.manage'), async (c) => {
    const id = idParam(c);
    const b = await jsonBody(c);
    const status = text(b.status);
    if (status !== 'available' && status !== 'quarantined') invalid('Status must be available or quarantined');
    await callRpc(userDb(c), 'inv_set_batch_status', { p_batch_id: id, p_status: status, p_note: text(b.note) || null });
    return ok(c, { id, status });
  });

  inventoryRoutes.get('/expiry', requirePermission('inventory.batches.read'), async (c) => {
    const days = Math.min(Math.max(Math.trunc(Number(c.req.query('days') ?? 90)) || 90, 0), 3650);
    // sql/114: one JSON value, not cut at 1,000 batches (the old function while sql/114 is not applied)
    const rows = await callRpcRows<{
      batch_id: string;
      item_id: string;
      sku: string;
      name: string;
      batch_no: string;
      warehouse_id: string;
      qty: number;
      expiry_date: string;
      days_left: number;
      status: string;
    }>(userDb(c), 'inv_expiry_report_json', 'inv_expiry_report', { p_days: days });
    return ok(
      c,
      rows.map((r) => ({
        batchId: r.batch_id,
        itemId: r.item_id,
        sku: r.sku,
        name: r.name,
        batchNo: r.batch_no,
        warehouseId: r.warehouse_id,
        qty: Number(r.qty),
        expiryDate: r.expiry_date,
        daysLeft: r.days_left,
        status: r.status,
      })),
    );
  });

  // Expiry warning days (sql/137): the item's own, else its group's, else the company default (30 until set). The list has every
  // batch with stock that is expired or inside its warning days: the expiry tile and its list. 503 not_set_up before sql/137.
  inventoryRoutes.get('/expiry-warnings', requirePermission('inventory.batches.read'), async (c) => {
    const j = await callRpc<{ defaultDays: number; rows: Record<string, unknown>[] }>(userDb(c), 'inv_expiry_warnings_json', {});
    return ok(c, {
      defaultDays: j.defaultDays,
      rows: j.rows.map((r) => ({
        batchId: r.batch_id,
        itemId: r.item_id,
        sku: r.sku,
        name: r.name,
        batchNo: r.batch_no,
        warehouseId: r.warehouse_id,
        qty: Number(r.qty),
        expiryDate: r.expiry_date,
        daysLeft: r.days_left,
        warnDays: r.warn_days,
        state: r.state, // expired | warning
        status: r.status, // available | quarantined
      })),
    });
  });

  // Owners and admins set the warning days of an item, an item group or the company default (null clears an item or a group).
  inventoryRoutes.put('/expiry-warn-days', requirePermission('inventory.batches.manage'), async (c) => {
    const b = await jsonBody(c);
    const target = text(b.target);
    if (target !== 'item' && target !== 'group' && target !== 'company') invalid('target must be item, group or company');
    const id = target === 'company' ? null : text(b.id);
    if (target !== 'company' && !UUID_RE.test(id ?? '')) invalid('id must be the item or group id');
    const days = b.days === null || b.days === undefined ? null : Number(b.days);
    if (days !== null && (!Number.isInteger(days) || days < 0 || days > 3650)) invalid('days must be a whole number from 0 to 3650');
    if (target === 'company' && days === null) invalid('the company default needs a number');
    await callRpc(userDb(c), 'inv_set_expiry_warn_days', { p_target: target, p_id: id, p_days: days });
    return ok(c, { target, id, days });
  });

  // Stock losing value (sql/137): the company's brackets. An ESTIMATE for the screen; nothing is ever posted to the books.
  inventoryRoutes.get('/value-brackets', requirePermission('inventory.batches.read'), async (c) => {
    const { data, error } = await userDb(c)
      .from('inv_value_brackets')
      .select('item_group_id, basis, brackets, updated_at')
      .eq('org_id', orgOf(c));
    if (error && !isMissingSchema(error)) throw error;
    return ok(c, {
      builtIn: VALUE_BRACKETS_BUILTIN,
      sets: (data ?? []).map((s) => ({ itemGroupId: s.item_group_id, basis: s.basis, brackets: s.brackets, updatedAt: s.updated_at })),
    });
  });

  // Owners and admins save a set for the company (itemGroupId null) or one item group; brackets null removes the set.
  inventoryRoutes.put('/value-brackets', requirePermission('inventory.batches.manage'), async (c) => {
    const b = await jsonBody(c);
    const basis = text(b.basis);
    if (basis !== 'age' && basis !== 'to_expiry') invalid('basis must be age or to_expiry');
    const groupId = b.itemGroupId === null || b.itemGroupId === undefined ? null : text(b.itemGroupId);
    if (groupId !== null && !UUID_RE.test(groupId)) invalid('itemGroupId must be an item group id or null');
    if (b.brackets !== null && !Array.isArray(b.brackets)) invalid('brackets must be a list, or null to remove the set');
    const saved = await callRpc(userDb(c), 'inv_save_value_brackets', { p_basis: basis, p_item_group_id: groupId, p_brackets: b.brackets });
    return ok(c, { basis, itemGroupId: groupId, brackets: saved });
  });

  // The estimate: cost and estimated worth of each stock line. Owners and admins only (costs). basis: auto | age | to_expiry.
  inventoryRoutes.get('/stock-value-estimate', requirePermission('inventory.value.view'), async (c) => {
    const basis = c.req.query('basis') ?? 'auto';
    if (basis !== 'auto' && basis !== 'age' && basis !== 'to_expiry') invalid('basis must be auto, age or to_expiry');
    return ok(c, await callRpc(userDb(c), 'inv_stock_value_estimate', { p_basis: basis }));
  });
}

// The same numbers as inv__value_brackets_builtin in sql/137: used when a company has no set of its own.
const VALUE_BRACKETS_BUILTIN = {
  age: [
    { from: 0, to: 180, pct: 0 },
    { from: 180, to: 365, pct: 10 },
    { from: 365, to: 730, pct: 25 },
    { from: 730, to: null, pct: 50 },
  ],
  to_expiry: [
    { from: null, to: 0, pct: 100 },
    { from: 0, to: 30, pct: 50 },
    { from: 30, to: 90, pct: 20 },
    { from: 90, to: null, pct: 0 },
  ],
};
