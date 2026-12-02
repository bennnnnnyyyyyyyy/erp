import { createHash } from 'node:crypto';
import { StubSigner } from '@erp/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import app from '../src/index';
import type { Bindings } from '../src/env';
import { runEtaSendPass, type EtaJobDeps } from '../src/jobs/etaSend';
import { processEtaCallback } from '../src/lib/etaInbound';
import { EtaError } from '../src/lib/eta/transport';
import { SimulatedTransport } from '../src/lib/eta/simulated';

// Tax Authority sending (sql/128, proved by sql/tests/125). The database is faked: the send job through its injected rpc, the
// callback at the PostgREST edge (the secret-key client calls fetch). ETA is the simulator, which only the tests may use.

const env = {
  APP_ENV: 'test',
  ALLOWED_ORIGINS: 'http://localhost:5173',
  SUPABASE_URL: 'https://db.test',
  SUPABASE_SECRET_KEY: 'sb_secret_test',
} as Bindings;
const ORG = '11111111-1111-4111-8111-111111111111';
const D1 = '22222222-2222-4222-8222-222222222222';
const D2 = '33333333-3333-4333-8333-333333333333';
const D3 = '44444444-4444-4444-8444-444444444444';
const CONN = 'etc_AbCdEfGhIjKlMnOpQrStUvWx';
const KEY = 'eta-callback-key-for-the-tests-0123456789';
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

afterEach(() => vi.unstubAllGlobals());

const company = {
  registrationNumber: '100200300',
  legalName: 'Test Seller LLC',
  activityCode: '4620',
  branch: { code: '0', address: { country: 'EG', governate: 'Cairo', regionCity: 'Nasr City', street: '1 Test St', buildingNumber: '1' } },
};
const source = (id: string, number: string, over: Record<string, unknown> = {}) => ({
  id,
  kind: 'invoice',
  status: 'queued',
  number,
  issuedAt: '2026-12-01T10:00:00Z',
  currency: 'EGP',
  company,
  customer: {
    taxIdType: 'B',
    taxId: '200300400',
    name: 'Buyer',
    country: 'EG',
    governate: 'Giza',
    regionCity: 'Dokki',
    street: '2 St',
    buildingNumber: '2',
  },
  lines: [
    {
      item: { name: 'Cream', etaItemType: 'EGS', etaItemCode: 'EG-100200300-1', etaUnitCode: 'EA', defaultTaxRate: null },
      qty: 2,
      unitPriceMinor: 10000,
      netMinor: 20000,
      tax: { taxType: 'T1', subType: 'V009', rate: 14 },
    },
  ],
  references: null,
  wait: null,
  ...over,
});

type Call = { fn: string; args: Record<string, unknown> };
function deps(answer: (fn: string, args: Record<string, unknown>) => unknown, transport = new SimulatedTransport()) {
  const calls: Call[] = [];
  const d: EtaJobDeps = {
    rpc: async <T>(_e: Bindings, fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, args });
      return answer(fn, args) as T;
    },
    transport: () => transport,
    signer: new StubSigner(),
    allowSimulated: true,
  };
  return { d, calls, transport };
}
const due = (over: Record<string, unknown> = {}) => [
  {
    orgId: ORG,
    environment: 'preprod',
    credentials: { client_id: 'cid-test-123', client_secret: 'secret' },
    send: [D1, D2, D3],
    check: [],
    ...over,
  },
];

describe('the send job', () => {
  it('builds, sends and records each document for its own company only', async () => {
    const { d, calls } = deps((fn, a) => {
      if (fn === 'eta__due') return due();
      if (fn === 'eta__document_source') {
        if (a.p_id === D1) return source(D1, 'INV-1');
        if (a.p_id === D2) return source(D2, 'INV-2', { lines: [] }); // cannot be built: refused here, not sent
        return source(D3, 'CN-1', { kind: 'credit', wait: 'the invoice is not yet accepted by the Tax Authority' });
      }
      return 1;
    });
    const r = await runEtaSendPass(env, d);
    expect(r).toMatchObject({ companies: 1, sent: 1, failed: 0 });
    const rec = calls.find((c) => c.fn === 'eta__record_submitted')!;
    expect(rec.args.p_org).toBe(ORG);
    expect(rec.args.p_version).toBe('0.9'); // no e-seal yet: unsigned version
    expect(rec.args.p_environment).toBe('preprod');
    expect(rec.args.p_payload_sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(rec.args.p_results).toEqual([expect.objectContaining({ id: D1, accepted: true, uuid: expect.any(String) })]);
    const failures = calls.filter((c) => c.fn === 'eta__record_failure');
    expect(failures).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ args: expect.objectContaining({ p_ids: [D2], p_final: true }) }),
        expect.objectContaining({
          args: expect.objectContaining({ p_ids: [D3], p_final: false, p_error: expect.stringContaining('waiting') }),
        }),
      ]),
    );
    expect(calls.every((c) => c.fn === 'eta__due' || c.args.p_org === ORG)).toBe(true);
  });

  it('records ETA refusals and keeps the price before VAT', async () => {
    const t = new SimulatedTransport({ scenario: (id) => (id === 'INV-2' ? 'rejected' : 'accepted') });
    let body = '';
    const submit = t.submit.bind(t);
    t.submit = async (b: string) => {
      body = b;
      return submit(b);
    };
    const { d, calls } = deps((fn, a) => {
      if (fn === 'eta__due') return due({ send: [D1, D2] });
      if (fn === 'eta__document_source') return source(a.p_id as string, a.p_id === D1 ? 'INV-1' : 'INV-2');
      return 1;
    }, t);
    await runEtaSendPass(env, d);
    const res = calls.find((c) => c.fn === 'eta__record_submitted')!.args.p_results as { id: string; accepted: boolean }[];
    expect(res.map((x) => [x.id, x.accepted])).toEqual([
      [D1, true],
      [D2, false],
    ]);
    expect(body).toContain('"amountEGP":100.00');
    expect(body).toContain('"documentTypeVersion":"0.9"');
  });

  it('tries again later when ETA is busy, honouring Retry-After', async () => {
    const t = new SimulatedTransport();
    t.submit = async () => {
      throw new EtaError(429, 'TooManyRequests', 'slow down', null, 120);
    };
    const { d, calls } = deps(
      (fn, a) => (fn === 'eta__due' ? due({ send: [D1] }) : fn === 'eta__document_source' ? source(a.p_id as string, 'INV-1') : 1),
      t,
    );
    await runEtaSendPass(env, d);
    expect(calls.find((c) => c.fn === 'eta__record_failure')!.args).toMatchObject({
      p_ids: [D1],
      p_retry_after_seconds: 120,
      p_final: false,
    });
    expect(calls.some((c) => c.fn === 'eta__record_submitted')).toBe(false);
  });

  it('does not send without the company login, and never production without a real signer', async () => {
    const a = deps((fn) => (fn === 'eta__due' ? due({ credentials: null, send: [D1] }) : 1));
    expect((await runEtaSendPass(env, a.d)).failed).toBe(1);
    expect(a.calls.find((c) => c.fn === 'eta__record_failure')!.args.p_final).toBe(false);
    expect(a.calls.some((c) => c.fn === 'eta__document_source')).toBe(false);
    const b = deps((fn) => (fn === 'eta__due' ? due({ environment: 'production', send: [D1] }) : 1));
    await runEtaSendPass(env, b.d);
    expect(b.calls.find((c) => c.fn === 'eta__record_failure')!.args.p_error).toMatch(/real signer/);
  });

  it('asks ETA about documents waiting for a verdict', async () => {
    const t = new SimulatedTransport({ scenario: 'pending', pendingPolls: 0 });
    const sent = await t.submit('{"documents":[{"internalID":"INV-1"}]}');
    const doc = sent.acceptedDocuments[0]!;
    const { d, calls } = deps(
      (fn) => (fn === 'eta__due' ? due({ send: [], check: [{ id: D1, submissionUuid: sent.submissionUUID, uuid: doc.uuid }] }) : 1),
      t,
    );
    await runEtaSendPass(env, d);
    expect(calls.find((c) => c.fn === 'eta__record_statuses')!.args).toEqual({
      p_org: ORG,
      p_updates: [{ id: D1, status: 'valid', longId: doc.longId }],
    });
  });

  it('refuses a simulated answer outside the tests', async () => {
    const { d } = deps((fn, a) =>
      fn === 'eta__due' ? due({ send: [D1] }) : fn === 'eta__document_source' ? source(a.p_id as string, 'INV-1') : 1,
    );
    d.allowSimulated = false;
    expect((await runEtaSendPass(env, d)).failed).toBe(1);
  });
});

// ------------------------------------------------------------------ the callback

function fakeDb(answer: (fn: string, args: Record<string, unknown>) => unknown): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    const m = url.match(/\/rest\/v1\/rpc\/([a-z_]+)/);
    if (!m) throw new Error(`unexpected fetch ${url}`);
    const args = JSON.parse(String(init?.body ?? (input instanceof Request ? await input.text() : '{}')) || '{}');
    calls.push({ fn: m[1] as string, args });
    return new Response(JSON.stringify(answer(m[1] as string, args) ?? null), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  return calls;
}
const notification = JSON.stringify({
  deliveryId: 'dlv-1',
  type: 'document',
  count: 2,
  message: [
    { type: 'document-validated', uuid: 'U1', submissionUUID: 'S1', longId: 'L1', internalId: 'INV-1', status: 'Valid' },
    { type: 'document-received', uuid: 'U2', submissionUUID: 'S1', longId: '', internalId: 'INV-2', status: 'Submitted' },
  ],
});

describe("ETA's callback", () => {
  const db = () =>
    fakeDb((fn, a) =>
      fn === 'eta__accept_callback'
        ? a.p_connection_id === CONN
          ? { orgId: ORG, keyHash: sha(KEY) }
          : null
        : fn === 'eta__record_callback'
          ? 'ok'
          : null,
    );

  it('finds the company by our connection id and checks its key before anything else', async () => {
    const calls = db();
    expect((await processEtaCallback(env, "x' or 1=1", `ApiKey ${KEY}`, 'documents', notification)).status).toBe(404);
    expect(calls).toEqual([]); // a malformed id never reaches the database
    expect((await processEtaCallback(env, 'etc_000000000000000000000000', `ApiKey ${KEY}`, 'documents', notification)).status).toBe(404);
    expect((await processEtaCallback(env, CONN, 'ApiKey wrong-key', 'documents', notification)).status).toBe(401);
    expect((await processEtaCallback(env, CONN, undefined, 'documents', notification)).status).toBe(401);
    expect(calls.some((c) => c.fn === 'eta__record_callback')).toBe(false);
  });

  it('records the batch for that company, with known statuses only', async () => {
    const calls = db();
    const r = await processEtaCallback(env, CONN, `ApiKey ${KEY}`, 'documents', notification);
    expect(r).toEqual({ status: 200, body: { handled: 'ok' } });
    expect(calls.find((c) => c.fn === 'eta__record_callback')!.args).toEqual({
      p_org: ORG,
      p_delivery_id: 'dlv-1',
      p_messages: [{ uuid: 'U1', status: 'valid', longId: 'L1' }],
    });
    expect((await processEtaCallback(env, CONN, `ApiKey ${KEY}`, 'ping', '')).body.handled).toBe('pong');
    expect((await processEtaCallback(env, CONN, `ApiKey ${KEY}`, 'documents', 'not json')).status).toBe(400);
  });

  it('is reachable at the address ETA calls', async () => {
    db();
    const r = await app.request(
      `/webhooks/eta/${CONN}/notifications/documents`,
      { method: 'PUT', headers: { Authorization: `ApiKey ${KEY}` }, body: notification },
      env,
    );
    expect(r.status).toBe(200);
    const p = await app.request(`/webhooks/eta/${CONN}/ping`, { method: 'PUT', headers: { Authorization: 'ApiKey nope' } }, env);
    expect(p.status).toBe(401);
  });
});
