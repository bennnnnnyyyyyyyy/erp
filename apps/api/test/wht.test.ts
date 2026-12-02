import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import app from '../src/index';

// Withholding tax (sql/131). The rules themselves are in the database (sql/tests/128); this covers the API layer.
const env = { APP_ENV: 'test', ALLOWED_ORIGINS: 'http://localhost:5173' };
const ID = '11111111-1111-4111-8111-111111111111';

const routes: [string, string][] = [
  ['GET', '/v1/finance/wht'],
  ['PUT', '/v1/finance/wht'],
  ['POST', '/v1/finance/wht/rates'],
  ['PUT', `/v1/finance/wht/rates/${ID}`],
  ['DELETE', `/v1/finance/wht/rates/${ID}`],
  ['POST', '/v1/finance/wht/payments'],
  ['GET', '/v1/finance/wht/report?quarter=2026-10-01'],
  ['GET', '/v1/purchasing/wht'],
  ['PUT', `/v1/purchasing/suppliers/${ID}/wht`],
  ['GET', `/v1/purchasing/supplier-invoices/${ID}/wht`],
  ['PUT', `/v1/purchasing/supplier-invoices/${ID}/wht`],
];

const read = (rel: string) => readFileSync(join(__dirname, '../src', rel), 'utf8');

describe('withholding tax routes', () => {
  it.each(routes)('%s %s needs a signed-in user', async (method, path) => {
    const res = await app.request(path, { method }, env);
    expect(res.status).toBe(401);
  });

  it('changes go through the finance or purchasing write permissions', () => {
    const finance = read('modules/finance/routes.ts');
    for (const r of ["put('/wht'", "post('/wht/rates'", "put('/wht/rates/:id'", "delete('/wht/rates/:id'", "post('/wht/payments'"])
      expect(finance).toMatch(new RegExp(`${r.replace(/[()/:]/g, '\\$&')}, requirePermission\\('finance\\.entries\\.manage'\\)`));
    const purchasing = read('modules/purchasing/routes.ts');
    expect(purchasing).toContain("put('/suppliers/:id/wht', requirePermission('purchasing.suppliers.manage')");
    expect(purchasing).toContain("put('/supplier-invoices/:id/wht', requirePermission('purchasing.invoices.record')");
  });

  it('a receipt with tax withheld by the customer uses its own database function; a bill payment keeps the old one', () => {
    const finance = read('modules/finance/routes.ts');
    const post = finance.slice(
      finance.indexOf("financeRoutes.post('/payments'"),
      finance.indexOf("financeRoutes.post('/payments/:id/void'"),
    );
    expect(post).toContain("'fin_record_receipt_wht'");
    expect(post).toContain("'fin_record_payment'");
    expect(post).toContain("direction !== 'in' || !ids.customer");
  });
});
