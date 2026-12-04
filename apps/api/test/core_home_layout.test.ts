import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import app from '../src/index';

// Home page tiles (sql/136, tested in sql/tests/133). These tests cover the API layer in front of it.

const env = { APP_ENV: 'test', ALLOWED_ORIGINS: 'http://localhost:5173' };
const source = readFileSync(join(__dirname, '../src/modules/core/homeRoutes.ts'), 'utf8');

describe('home layout API', () => {
  it('needs a signed-in user', async () => {
    for (const [method, path] of [
      ['GET', '/v1/core/home-layout'],
      ['PUT', '/v1/core/home-layout/company'],
      ['PUT', '/v1/core/home-layout/mine'],
      ['DELETE', '/v1/core/home-layout/mine'],
    ] as const) {
      const res = await app.request(path, { method }, env);
      expect(res.status).toBe(401);
    }
  });
  it('the company default is for owners and admins; saves go only through the database functions', () => {
    expect(source).toContain("homeRoutes.put('/company', requirePermission('core.org.manage')");
    expect(source).toContain("'core_save_home_layout'");
    expect(source).toContain("'core_reset_my_home_layout'");
    expect(source).not.toMatch(/\)\s*\.(insert|update|upsert|delete)\(/); // no direct table writes
    expect(source).toContain('homeTilesProblem(body.tiles)');
  });
});
