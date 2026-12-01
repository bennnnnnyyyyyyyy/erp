import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import app from '../src/index';

// Hold-area warehouses (sql/124, tested in sql/tests/121): the API layer.

const env = { APP_ENV: 'test', ALLOWED_ORIGINS: 'http://localhost:5173' };
const src = readFileSync(join(__dirname, '../src/modules/inventory/warehouses.ts'), 'utf8');
const holdRoute = src.slice(src.indexOf("inventoryRoutes.put('/warehouses/:id/hold'"), src.indexOf('// Put a warehouse in a branch'));

describe('hold-area warehouses', () => {
  it('needs a signed-in user', async () => {
    const res = await app.request('/v1/inventory/warehouses/00000000-0000-4000-8000-000000000000/hold', { method: 'PUT' }, env);
    expect(res.status).toBe(401);
  });
  it('is for owners and admins, takes true or false, and changes the warehouse only through the audited database function', () => {
    expect(holdRoute).toContain("requirePermission('inventory.warehouses.manage')");
    expect(holdRoute).toContain("typeof hold !== 'boolean'");
    expect(holdRoute).toContain("'inv_set_warehouse_hold'");
    expect(holdRoute).not.toMatch(/\.(insert|update|upsert|delete)\(/);
  });
  it('keeps the warehouse list working before sql/124 (no hold_area column yet)', () => {
    expect(src).toContain("res.error as { code?: string }).code === '42703'");
    expect(src).toContain('holdArea: w.hold_area === true');
  });
});
