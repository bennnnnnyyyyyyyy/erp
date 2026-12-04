import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import app from '../src/index';
import { rankTopProducts } from '../src/modules/finance/routes';

// 20 Nov meeting, Batch 1: expiry warning days and stock value brackets (sql/137, tested in sql/tests/134), top products and the
// first activity date. These tests cover the API layer.

const env = { APP_ENV: 'test', ALLOWED_ORIGINS: 'http://localhost:5173' };
const batches = readFileSync(join(__dirname, '../src/modules/inventory/batches.ts'), 'utf8');

describe('batch 1 routes', () => {
  it('need a signed-in user', async () => {
    for (const [method, path] of [
      ['GET', '/v1/inventory/expiry-warnings'],
      ['PUT', '/v1/inventory/expiry-warn-days'],
      ['GET', '/v1/inventory/value-brackets'],
      ['PUT', '/v1/inventory/value-brackets'],
      ['GET', '/v1/inventory/stock-value-estimate'],
      ['GET', '/v1/finance/top-products'],
      ['GET', '/v1/finance/first-date'],
    ] as const) {
      const res = await app.request(path, { method }, env);
      expect(res.status).toBe(401);
    }
  });
  it('the estimate is for owners and admins and only reads', () => {
    expect(batches).toContain("'/stock-value-estimate', requirePermission('inventory.value.view')");
    expect(batches).toContain("'inv_stock_value_estimate'");
    expect(batches).toContain("'/expiry-warn-days', requirePermission('inventory.batches.manage')");
    expect(batches).toContain("put('/value-brackets', requirePermission('inventory.batches.manage')");
  });
});

describe('rankTopProducts', () => {
  const rows = [
    { itemId: 'a', sku: 'A', name: 'A', qty: 10, currency: 'EGP', revenueMinor: 1000, costMinor: 600, marginMinor: 400 },
    { itemId: 'b', sku: 'B', name: 'B', qty: 2, currency: 'EGP', revenueMinor: 3000, costMinor: 2900, marginMinor: 100 },
    { itemId: 'b', sku: 'B', name: 'B', qty: 1, currency: 'USD', revenueMinor: 500, costMinor: null, marginMinor: null },
    { itemId: 'c', sku: 'C', name: 'C', qty: 1, currency: 'USD', revenueMinor: 900, costMinor: null, marginMinor: null },
  ];
  it('ranks by value in the company currency, with shares', () => {
    const r = rankTopProducts(rows, 'EGP', 'value', 10);
    expect(r.items.map((i) => i.sku)).toEqual(['B', 'A', 'C']);
    expect(r.items[0]).toMatchObject({ valueMinor: 3000, qty: 3, sharePercent: 75 });
    expect(r.totalValueMinor).toBe(4000);
  });
  it('ranks by quantity across currencies and by margin', () => {
    expect(rankTopProducts(rows, 'EGP', 'qty', 10).items.map((i) => [i.sku, i.qty])).toEqual([
      ['A', 10],
      ['B', 3],
      ['C', 1],
    ]);
    const m = rankTopProducts(rows, 'EGP', 'margin', 1);
    expect(m.items).toHaveLength(1);
    expect(m.items[0]).toMatchObject({ sku: 'A', marginMinor: 400, marginPercent: 40, sharePercent: 80 });
  });
});
