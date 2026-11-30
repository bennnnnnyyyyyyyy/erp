import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// The licence for on-premises servers (documentation/plans/LICENCE_PLAN.md, sql/119, tested in sql/tests/116). Here: the signature
// check on the stored licence and the read-only guard, with the database call replaced.
const rpc = vi.fn();
vi.mock('../src/lib/rpc', () => ({ callRpc: (...a: unknown[]) => rpc(...a) }));
vi.mock('../src/lib/db.user', () => ({ userDb: () => ({}) }));

const { forgetLicenceState, licenceGuard, readLicence } = await import('../src/lib/licence');

const b64 = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const pair = (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])) as unknown as {
  publicKey: CryptoKey;
  privateKey: CryptoKey;
};
const publicKey = b64((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer);
const text = JSON.stringify({
  licenceId: 'L-1',
  customer: 'X',
  issued: '2026-12-01',
  expires: '2027-12-01',
  maxUsers: 5,
  maxCompanies: 1,
  modules: ['sales'],
});
const signature = b64(await crypto.subtle.sign({ name: 'Ed25519' }, pair.privateKey, new TextEncoder().encode(text)));

const stored = (over: Record<string, unknown> = {}) => ({
  required: true,
  state: 'ok',
  expires: '2027-12-01',
  graceUntil: '2027-12-15',
  licenceText: text,
  signature,
  ...over,
});
// biome-ignore lint/suspicious/noExplicitAny: a minimal stand-in for Hono's context
const ctx = (method = 'GET', path = '/v1/core/licence', key = publicKey): any => ({
  req: { method, path },
  env: { LICENCE_PUBLIC_KEY: key },
});

beforeEach(() => {
  rpc.mockReset();
  forgetLicenceState();
});

describe('the stored licence', () => {
  it('is ok when signed with our key, and never sends the text or signature on', async () => {
    rpc.mockResolvedValue(stored());
    const s = await readLicence(ctx());
    expect(s.state).toBe('ok');
    expect(s).not.toHaveProperty('licenceText');
    expect(s).not.toHaveProperty('signature');
  });
  it('is invalid when changed by one character, or when the server has no public key', async () => {
    rpc.mockResolvedValue(stored({ licenceText: text.replace('"maxUsers":5', '"maxUsers":9') }));
    expect((await readLicence(ctx())).state).toBe('invalid');
    rpc.mockResolvedValue(stored());
    expect((await readLicence(ctx('GET', '/', ''))).state).toBe('invalid');
  });
  it('is not required in the cloud, and before sql/119 is applied', async () => {
    rpc.mockResolvedValue({ required: false, state: 'not_required', expires: null, graceUntil: null, licenceText: null, signature: null });
    expect((await readLicence(ctx())).state).toBe('not_required');
    rpc.mockRejectedValue({ code: 'PGRST202', message: 'Could not find the function public.core_licence_status' });
    expect((await readLicence(ctx())).state).toBe('not_required');
  });
});

describe('the read-only guard', () => {
  const run = async (method: string, path: string) => {
    const next = vi.fn();
    await licenceGuard(ctx(method, path), next);
    return next.mock.calls.length === 1;
  };
  it('lets reads, the licence upload and report runs through while read-only, and refuses changes', async () => {
    rpc.mockResolvedValue(stored({ state: 'read_only' }));
    expect(await run('GET', '/v1/sales/orders')).toBe(true);
    expect(await run('PUT', '/v1/core/licence')).toBe(true);
    expect(await run('POST', '/v1/reports/run')).toBe(true);
    expect(await run('POST', '/v1/reports/saved/abc/run')).toBe(true);
    await expect(run('POST', '/v1/sales/orders')).rejects.toMatchObject({ status: 403, code: 'licence_read_only' });
  });
  it('refuses changes when the signature is not ours, and lets them through in grace days and in the cloud', async () => {
    rpc.mockResolvedValue(stored({ licenceText: `${text} ` }));
    await expect(run('POST', '/v1/sales/orders')).rejects.toMatchObject({ code: 'licence_read_only' });
    forgetLicenceState();
    rpc.mockResolvedValue(stored({ state: 'grace' }));
    expect(await run('POST', '/v1/sales/orders')).toBe(true);
    forgetLicenceState();
    rpc.mockResolvedValue({ required: false, state: 'not_required', expires: null, graceUntil: null });
    expect(await run('POST', '/v1/sales/orders')).toBe(true);
  });
  it('lets a change go on when the licence can not be read just now (the database still guards), and does not keep that', async () => {
    rpc.mockRejectedValueOnce(new Error('connection reset'));
    expect(await run('POST', '/v1/sales/orders')).toBe(true);
    rpc.mockResolvedValue(stored({ state: 'read_only' }));
    await expect(run('POST', '/v1/sales/orders')).rejects.toMatchObject({ code: 'licence_read_only' });
  });
  it('asks the database at most once a minute', async () => {
    rpc.mockResolvedValue(stored());
    await run('POST', '/v1/a');
    await run('POST', '/v1/b');
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});

describe('licence routes', () => {
  const routes = readFileSync(join(__dirname, '../src/modules/core/licenceRoutes.ts'), 'utf8');
  it('checks our signature before the database saves, owners and admins only, through the database function', () => {
    expect(routes).toContain("licenceRoutes.put('/', requirePermission('core.org.manage')");
    expect(routes.indexOf('verifyLicence(')).toBeLessThan(routes.indexOf("'core_import_licence'"));
    expect(routes).not.toMatch(/\.(insert|update|upsert|delete)\(/);
  });
  it('runs after the tenant check for every /v1 request', () => {
    const index = readFileSync(join(__dirname, '../src/index.ts'), 'utf8');
    expect(index).toContain('requireTenant, licenceGuard);');
  });
});
