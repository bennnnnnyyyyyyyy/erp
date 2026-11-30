import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import app from '../src/index';
import { BIGGER_BODIES, bodyLimitFor, DEFAULT_BODY_LIMIT, KB, MB, TOO_LARGE_MESSAGE } from '../src/middleware/bodyLimit';

// A size limit for every request to the app's API (Ben, 30 Nov 2026, answer 3a): a small default, bigger only where a route carries a
// file or a long list, and a plain 413 before sign-in, so nothing large is read first.

const env = { APP_ENV: 'test', ALLOWED_ORIGINS: 'http://localhost:5173' };
const send = (method: string, path: string, bytes: number) =>
  app.request(path, { method, body: 'x'.repeat(bytes), headers: { 'Content-Type': 'text/plain' } }, env);

describe('the size of a request body', () => {
  it('refuses a body over the default with a plain 413 before sign-in', async () => {
    const res = await send('POST', '/v1/sales/orders', DEFAULT_BODY_LIMIT + 1);
    expect(res.status).toBe(413);
    expect(await res.json()).toMatchObject({ success: false, code: 'too_large', error: TOO_LARGE_MESSAGE });
  });

  it('counts a streamed body that declares no length', async () => {
    const chunk = new TextEncoder().encode('x'.repeat(16 * KB));
    let left = DEFAULT_BODY_LIMIT + 32 * KB;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (left <= 0) return controller.close();
        const part = chunk.subarray(0, Math.min(chunk.length, left));
        left -= part.length;
        controller.enqueue(part);
      },
    });
    const res = await app.request('/v1/sales/orders', { method: 'POST', body, duplex: 'half' } as RequestInit, env);
    expect(res.status).toBe(413);
  });

  it('lets a normal body through to sign-in (401 without a token)', async () => {
    expect((await send('POST', '/v1/sales/orders', 10 * KB)).status).toBe(401);
    expect((await send('PUT', '/v1/core/licence', 30 * KB)).status).toBe(401);
  });

  it('gives the listed routes more, and still a limit', async () => {
    expect((await send('PUT', '/v1/core/doc-settings', Math.round(2.7 * MB))).status).toBe(401);
    expect((await send('PUT', '/v1/core/doc-settings', 3 * MB + 1)).status).toBe(413);
    expect((await send('POST', '/v1/treasury/statements/accounts/abc/imports', Math.round(1.5 * MB))).status).toBe(401);
    expect((await send('POST', '/v1/treasury/statements/accounts/abc/imports', 2 * MB + 1)).status).toBe(413);
    expect((await send('POST', '/v1/core/attachments', 5 * MB)).status).toBe(401);
  });

  it('works out the limit by route and method', () => {
    expect(bodyLimitFor('GET', '/v1/core/attachments')).toBe(0);
    expect(bodyLimitFor('POST', '/v1/core/attachments')).toBe(10 * MB + 64 * KB);
    expect(bodyLimitFor('DELETE', '/v1/core/attachments/abc')).toBe(DEFAULT_BODY_LIMIT);
    expect(bodyLimitFor('POST', '/v1/core/doc-settings')).toBe(DEFAULT_BODY_LIMIT);
    expect(bodyLimitFor('PUT', '/v1/core/doc-settings')).toBe(3 * MB);
  });

  it('keeps every bigger route at least as large as its own limit, and the default small', () => {
    expect(DEFAULT_BODY_LIMIT).toBeLessThanOrEqual(256 * KB);
    for (const b of BIGGER_BODIES) expect(b.max, b.why).toBeGreaterThan(DEFAULT_BODY_LIMIT);
    const routeOwn = [
      ['core/attachmentRoutes.ts', 'POST', '/v1/core/attachments'],
      ['purchasing/billScan.ts', 'POST', '/v1/purchasing/bills/scan'],
      ['core/aiRoutes.ts', 'POST', '/v1/core/ai/transcribe'],
    ] as const;
    for (const [file, method, path] of routeOwn) {
      expect(readFileSync(join(__dirname, '../src/modules', file), 'utf8')).toContain('limitBody(');
      expect(bodyLimitFor(method, path)).toBeGreaterThan(5 * MB);
    }
  });
});
