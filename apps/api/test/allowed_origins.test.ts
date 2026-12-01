import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import app from '../src/index';

// The deployed list of web apps that may call the API (wrangler.toml, ALLOWED_ORIGINS). 1 Dec 2026: the new-UI site bellvox-app was
// added (Ben: his real company there with a real sign-in). The live app stays first: it is the default for links in messages.
const toml = readFileSync(join(__dirname, '../wrangler.toml'), 'utf8');
const deployed = /^ALLOWED_ORIGINS = "([^"]+)"/m.exec(toml)?.[1] ?? '';
const env = { APP_ENV: 'test', ALLOWED_ORIGINS: deployed };
const origins = deployed.split(',').map((o) => o.trim());

describe('allowed origins (wrangler.toml)', () => {
  it('lists the live app first and the new-UI site', () => {
    expect(origins[0]).toBe('https://erp-live.pages.dev');
    expect(origins).toContain('https://bellvox-app.pages.dev');
    for (const o of origins) expect(o).toMatch(/^https:\/\/[a-z0-9.-]+\.pages\.dev$/);
  });

  it('lets the new-UI site call the API from a browser, and still refuses an unknown site', async () => {
    const ask = (origin: string) =>
      app.request(
        '/health',
        {
          method: 'OPTIONS',
          headers: { Origin: origin, 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization,x-org-id' },
        },
        env,
      );
    const ok = await ask('https://bellvox-app.pages.dev');
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe('https://bellvox-app.pages.dev');
    const live = await ask('https://erp-live.pages.dev');
    expect(live.headers.get('Access-Control-Allow-Origin')).toBe('https://erp-live.pages.dev');
    const other = await ask('https://bellvox-app.pages.dev.example.com');
    expect(other.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });
});
