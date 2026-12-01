import { describe, expect, it } from 'vitest';
import app from '../src/index';

// Hono advisory GHSA-h7mg-cq63-vhpq (fixed in hono 4.13.16): the RegExpRouter could skip wildcard middleware for some route sets and for
// paths with an encoded line terminator. Every /v1 route gets sign-in, company and limits from one wildcard middleware
// (src/index.ts, v1.use('*', ...)), so a request that is not signed in must be refused (401) or not found (404) on every route, never
// reach the route itself (a 2xx, or a 500 from a handler with no signed-in person).

const env = { APP_ENV: 'test', ALLOWED_ORIGINS: 'http://localhost:5173' };
const ID = '00000000-0000-4000-8000-000000000000';
const v1Routes = [
  ...new Set(app.routes.filter((r) => r.path.startsWith('/v1/') && !r.path.includes('*')).map((r) => `${r.method} ${r.path}`)),
];
const TERMINATORS = ['', '%0A', '%0D', '%0D%0A', '%E2%80%A8', '%E2%80%A9'];

describe('wildcard sign-in middleware on every /v1 route', () => {
  it('finds the routes', () => expect(v1Routes.length).toBeGreaterThan(100));
  it.each(v1Routes)('%s: refused without sign-in, also with an encoded line terminator', async (route) => {
    const [method = 'GET', path = ''] = route.split(' ');
    const concrete = path.replace(/:[A-Za-z]+(\{[^}]*\})?/g, ID);
    for (const t of TERMINATORS) {
      for (const url of [`${concrete}${t}`, concrete.replace(/\/([^/]+)$/, `/$1${t}`), concrete.replace('/v1/', `/v1${t}/`)]) {
        const res = await app.request(url, { method }, env);
        expect([401, 404], `${method} ${url} gave ${res.status}`).toContain(res.status);
      }
    }
  });
});
