import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import app from '../src/index';

// Word templates (sql/122, tested in sql/tests/119): the API routes.

const env = { APP_ENV: 'test', ALLOWED_ORIGINS: 'http://localhost:5173' };
const routes = readFileSync(join(__dirname, '../src/modules/core/templateRoutes.ts'), 'utf8');
const printing = readFileSync(join(__dirname, '../src/modules/sales/printing.ts'), 'utf8');
const fill = printing.slice(printing.indexOf("r.get('/print/:type/:id/word'"), printing.indexOf('// ---- the customer link'));

describe('Word template routes', () => {
  it('need a signed-in user', async () => {
    for (const [method, path] of [
      ['GET', '/v1/core/templates'],
      ['POST', '/v1/core/templates'],
      ['GET', '/v1/core/templates/sample'],
      ['GET', '/v1/sales/print/invoice/00000000-0000-4000-8000-000000000000/word'],
    ] as const) {
      expect((await app.request(path, { method }, env)).status, `${method} ${path}`).toBe(401);
    }
  });
  it('let owners and admins change templates, only through the audited database functions, after checking the file', () => {
    for (const m of ["templateRoutes.post('/'", "templateRoutes.put('/:id'", "templateRoutes.delete('/:id'"]) {
      const at = routes.indexOf(m);
      expect(routes.slice(at, at + 120), m).toContain("requirePermission('core.templates.manage')");
    }
    expect(routes).toContain("'core_add_doc_template'");
    expect(routes).toContain('checkDocx(fromBase64(b.file))');
    expect(routes).toContain('unknownPlaceholders(check.placeholders)');
    // no direct table writes (a query builder call, not the templateRoutes.delete route)
    expect(routes).not.toMatch(/\)\s*\.(insert|update|upsert|delete)\(/);
    // the list never reads the file column
    expect(routes).not.toMatch(/select\([^)]*\bfile\b/);
  });
  it('fill only a template of the signed-in company, and PDF only where the converter is set up', () => {
    expect(fill).toContain("requirePermission('sales.invoices.read')");
    expect(fill).toContain(".eq('org_id', c.var.tenant.orgId)");
    expect(fill).toContain("'core_doc_template_file'");
    expect(fill).toMatch(/if \(as === 'pdf' && !c\.env\.GOTENBERG_URL\)\s*throw new HttpError\(503/);
  });
});
