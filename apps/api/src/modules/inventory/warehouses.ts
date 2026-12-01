import type { Hono } from 'hono';
import type { AppEnv } from '../../env';
import { invalid, jsonBody } from '../../lib/body';
import { userDb } from '../../lib/db.user';
import { HttpError, isMissingSchema } from '../../lib/errors';
import { callRpc } from '../../lib/rpc';
import { ok } from '../../lib/response';
import { requirePermission } from '../../middleware/tenant';
import { UUID_RE, idParam, orgOf, text } from './helpers';

export function registerWarehouseRoutes(inventoryRoutes: Hono<AppEnv>) {
  inventoryRoutes.get('/warehouses', requirePermission('inventory.items.read'), async (c) => {
    type Row = { id: string; code: string; name: string; name_ar: string | null; branch_id: string | null; hold_area?: boolean };
    const read = (cols: string) =>
      userDb(c).from('inv_warehouses').select(cols).eq('org_id', orgOf(c)).is('deleted_at', null).order('code');
    // hold_area comes with sql/124; before it is applied the list is read without it (merged before the migration)
    let res = await read('id, code, name, name_ar, branch_id, hold_area');
    if (res.error && (res.error as { code?: string }).code === '42703') res = await read('id, code, name, name_ar, branch_id');
    if (res.error) throw res.error;
    return ok(
      c,
      ((res.data ?? []) as unknown as Row[]).map((w) => ({
        id: w.id,
        code: w.code,
        name: w.name,
        nameAr: w.name_ar ?? '',
        branchId: w.branch_id,
        holdArea: w.hold_area === true,
      })),
    );
  });

  // Mark a warehouse as a hold area (quarantine, returns, damaged; sql/124): its stock is never offered for sales. Owners and admins;
  // the database checks again and audits.
  inventoryRoutes.put('/warehouses/:id/hold', requirePermission('inventory.warehouses.manage'), async (c) => {
    const hold = (await jsonBody(c)).hold;
    if (typeof hold !== 'boolean') invalid('hold must be true or false');
    try {
      await callRpc<void>(userDb(c), 'inv_set_warehouse_hold', { p_warehouse_id: idParam(c), p_hold: hold });
    } catch (err) {
      if (isMissingSchema(err)) throw new HttpError(503, 'Hold areas need a database update (sql/124).', 'not_set_up');
      throw err;
    }
    return ok(c, { id: idParam(c), holdArea: hold });
  });

  // Put a warehouse in a branch (sql/050). Owners and admins; the database checks again.
  inventoryRoutes.put('/warehouses/:id/branch', requirePermission('core.branches.manage'), async (c) => {
    const branchId = text((await jsonBody(c)).branchId);
    if (!UUID_RE.test(branchId)) invalid('branchId is required');
    await callRpc<void>(userDb(c), 'inv_set_warehouse_branch', { p_warehouse_id: idParam(c), p_branch_id: branchId });
    return ok(c, { id: idParam(c), branchId });
  });

  // Fix a warehouse's name or code (sql/074). Owners and admins; audited with before and after.
  inventoryRoutes.put('/warehouses/:id', requirePermission('inventory.warehouses.manage'), async (c) => {
    const body = await jsonBody(c);
    const id = idParam(c);
    const name = text(body.name);
    const code = text(body.code);
    if (!name) invalid('A name is required');
    // The Arabic name (sql/105) is sent only when it was changed, so editing the name still works before 105 is applied.
    const nameAr = body.nameAr === undefined ? undefined : text(body.nameAr);
    if (nameAr !== undefined && nameAr.length > 200) invalid('The Arabic name is up to 200 characters');
    if (nameAr !== undefined) {
      try {
        await callRpc<void>(userDb(c), 'inv_set_warehouse_name_ar', { p_warehouse_id: id, p_name_ar: nameAr });
      } catch (err) {
        if (isMissingSchema(err)) throw new HttpError(503, 'Arabic warehouse names need a database update (sql/105).', 'not_set_up');
        throw err;
      }
    }
    await callRpc<void>(userDb(c), 'inv_update_warehouse', { p_warehouse_id: id, p_name: name, p_code: code || null });
    return ok(c, { id, name, ...(code ? { code } : {}), ...(nameAr !== undefined ? { nameAr } : {}) });
  });

  inventoryRoutes.post('/warehouses', requirePermission('inventory.warehouses.manage'), async (c) => {
    const body = await jsonBody(c);
    const code = text(body.code);
    const name = text(body.name);
    if (!code || !name) invalid('Code and name are required');
    const id = await callRpc<string>(userDb(c), 'inv_create_warehouse', {
      p_code: code,
      p_name: name,
      p_name_ar: text(body.nameAr) || null,
    });
    return ok(c, { id, code, name }, 201);
  });
}
