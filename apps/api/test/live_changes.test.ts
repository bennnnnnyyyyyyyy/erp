import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import app from '../src/index';

// Live updates (sql/123, tested in sql/tests/120): the API layer in front of core_changes_since.

const env = { APP_ENV: 'test', ALLOWED_ORIGINS: 'http://localhost:5173' };
const core = readFileSync(join(__dirname, '../src/modules/core/routes.ts'), 'utf8');
const route = core.slice(core.indexOf("coreRoutes.get('/changes'"), core.indexOf("coreRoutes.get('/session'"));

describe('GET /v1/core/changes', () => {
  it('needs a signed-in user', async () => {
    const res = await app.request('/v1/core/changes?since=5', {}, env);
    expect(res.status).toBe(401);
  });
  it('checks a permission every member has, and asks only the database function for the signed-in company', () => {
    expect(route).toContain("requirePermission('core.org.read')");
    expect(route).toContain("'core_changes_since'");
    expect(route).not.toMatch(/org_?id|\.from\(/i);
  });
  it('takes only a change number as since', () => {
    expect(route).toContain('/^\\d{1,15}$/');
  });
  it('answers seq null before sql/123, so the app does not poll', () => {
    expect(route).toContain('if (isMissingSchema(err)) return ok<LiveChanges>(c, { seq: null, types: [], all: false })');
  });
});
