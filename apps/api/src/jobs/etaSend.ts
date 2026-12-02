import {
  StubSigner,
  buildDocument,
  signDocument,
  submissionBodyJson,
  toEtaInput,
  validateInput,
  type DocObject,
  type Signer,
  type SourceDocument,
} from '@erp/shared';
import type { Bindings } from '../env';
import { adminDb } from '../lib/db.admin';
import { EtaClient } from '../lib/eta/client';
import { EtaError, EtaModeError, transportFor, type EtaCredentials, type EtaTransport } from '../lib/eta/transport';

// Sending invoices and notes to the Tax Authority (sql/128; documentation/plans/ETA_EINVOICING_PLAN.md, accounting plan job 1a).
// Runs from the 5-minute scheduled handler. Master-key exception approved by Ben, 2 Dec 2026 (agents.md): no person is waiting.
// The database lists the companies with work (eta__due: only companies whose E-invoicing app and Tax Authority connection are on),
// each with its OWN ETA login; every answer is recorded with that company's id by the eta__record_* functions, which only touch that
// company's documents. For each company: build each queued document from its data (eta__document_source), check it, sign it, send
// the batch, record what ETA accepted and refused; then ask ETA about documents still waiting for a verdict.
// Never sent twice: only "queued" documents are built, and an accepted one leaves the queue in the same database call.
// Until the company's e-seal signer exists (job 1b), documents go as version 0.9, which ETA does not check for a signature (PreProd
// only: production is refused without a real signer). Login details never leave this file and are never logged.

const MAX_COMPANIES = 10;
const MAX_DOCS = 50;

type Due = {
  orgId: string;
  environment: 'preprod' | 'production';
  credentials: Record<string, string> | null;
  send: string[];
  check: { id: string; submissionUuid: string; uuid: string }[];
};
type Source = Omit<SourceDocument, 'version' | 'references'> & {
  id: string;
  status: string;
  wait: string | null;
  references: string[] | null;
};

export type EtaJobDeps = {
  rpc: <T>(env: Bindings, fn: string, args: Record<string, unknown>) => Promise<T>;
  transport: (environment: 'preprod' | 'production', credentials: EtaCredentials) => EtaTransport;
  signer: Signer;
  /** Tests only: accept answers from the simulator (a real company is never sent to it). */
  allowSimulated?: boolean;
};

export const realEtaDeps: EtaJobDeps = {
  rpc: async <T>(env: Bindings, fn: string, args: Record<string, unknown>) => {
    const { data, error } = await adminDb(env).rpc(fn, args);
    if (error) throw new Error(`${fn}: ${error.message}`);
    return data as T;
  },
  transport: (environment, c) => new EtaClient({ environment, clientId: c.clientId, clientSecret: c.clientSecret }),
  signer: new StubSigner(),
};

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha256Hex = async (text: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
const reason = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300);

async function fail(
  env: Bindings,
  deps: EtaJobDeps,
  org: string,
  ids: string[],
  error: string,
  opts: { retryAfter?: number | null; final?: boolean; errors?: unknown } = {},
) {
  if (ids.length === 0) return;
  await deps.rpc<number>(env, 'eta__record_failure', {
    p_org: org,
    p_ids: ids,
    p_error: error,
    p_retry_after_seconds: opts.retryAfter ?? null,
    p_final: opts.final ?? false,
    p_errors: opts.errors ?? null,
  });
}

type Built = { id: string; internalId: string; doc: DocObject };

/** Builds, checks and signs one queued document. Returns null after recording why it cannot go yet (or ever). */
async function prepare(env: Bindings, deps: EtaJobDeps, org: string, id: string, version: '1.0' | '0.9'): Promise<Built | null> {
  const src = await deps.rpc<Source | null>(env, 'eta__document_source', { p_org: org, p_id: id });
  if (src?.status !== 'queued') return null;
  if (src.wait) {
    await fail(env, deps, org, [id], `waiting: ${src.wait}`);
    return null;
  }
  if (!src.company) {
    await fail(env, deps, org, [id], 'the tax registration or the branch address is missing (Settings, E-invoicing)');
    return null;
  }
  const { input, issues } = toEtaInput({ ...src, version, references: src.references ?? undefined });
  const all = input ? [...issues, ...validateInput(input)] : issues;
  const errors = all.filter((i) => i.severity === 'error');
  if (!input || errors.length > 0) {
    // our own check: sending would only be refused, so it stops here until the company fixes it and sends again
    await fail(env, deps, org, [id], errors.map((e) => e.message).join(' ') || 'the document could not be built', {
      final: true,
      errors: errors,
    });
    return null;
  }
  const { doc } = buildDocument(input);
  return { id, internalId: src.number, doc: await signDocument(doc, org, deps.signer) };
}

async function sendCompany(env: Bindings, deps: EtaJobDeps, d: Due, transport: EtaTransport, version: '1.0' | '0.9') {
  const built: Built[] = [];
  for (const id of d.send.slice(0, MAX_DOCS)) {
    try {
      const b = await prepare(env, deps, d.orgId, id, version);
      if (b) built.push(b);
    } catch (e) {
      await fail(env, deps, d.orgId, [id], `could not build: ${reason(e)}`);
    }
  }
  if (built.length === 0) return 0;
  const body = submissionBodyJson(built.map((b) => b.doc));
  const ids = built.map((b) => b.id);
  let res: Awaited<ReturnType<EtaTransport['submit']>>;
  try {
    res = await transport.submit(body);
  } catch (e) {
    if (e instanceof EtaError) {
      // a refusal of the whole submission (400/422 that is not a duplicate) will not change by itself; anything else is tried again
      const final = !e.retryable && (e.status === 400 || e.status === 422);
      await fail(env, deps, d.orgId, ids, `${e.code}: ${e.message}`.slice(0, 500), {
        retryAfter: e.retryAfterSeconds,
        final,
        errors: e.details ? [e.details] : null,
      });
    } else {
      await fail(env, deps, d.orgId, ids, `ETA could not be reached: ${reason(e)}`);
    }
    return 0;
  }
  if (res.simulated && !deps.allowSimulated) throw new Error('a simulated answer reached the send job');
  const byInternal = new Map(built.map((b) => [b.internalId, b.id]));
  const results: Record<string, unknown>[] = [];
  for (const a of res.acceptedDocuments) {
    const id = byInternal.get(a.internalId);
    if (id) results.push({ id, accepted: true, uuid: a.uuid, longId: a.longId });
  }
  for (const r of res.rejectedDocuments) {
    const id = byInternal.get(r.internalId);
    if (id) results.push({ id, accepted: false, error: r.error });
  }
  await deps.rpc<number>(env, 'eta__record_submitted', {
    p_org: d.orgId,
    p_submission_uuid: res.submissionUUID,
    p_environment: d.environment,
    p_version: version,
    p_payload_sha256: await sha256Hex(body),
    p_results: results,
  });
  // a document ETA neither accepted nor refused is tried again
  const answered = new Set(results.map((r) => r.id));
  await fail(
    env,
    deps,
    d.orgId,
    ids.filter((id) => !answered.has(id)),
    'ETA did not answer for this document',
  );
  return results.length;
}

async function checkCompany(env: Bindings, deps: EtaJobDeps, d: Due, transport: EtaTransport) {
  const bySubmission = new Map<string, Due['check']>();
  for (const c of d.check) bySubmission.set(c.submissionUuid, [...(bySubmission.get(c.submissionUuid) ?? []), c]);
  let changed = 0;
  for (const [sub, docs] of bySubmission) {
    try {
      const s = await transport.getSubmission(sub);
      if (s.simulated && !deps.allowSimulated) throw new Error('a simulated answer reached the send job');
      const byUuid = new Map(s.documents.map((x) => [x.uuid, x]));
      const updates = docs.map((x) => ({
        id: x.id,
        status: byUuid.get(x.uuid)?.status ?? 'submitted',
        longId: byUuid.get(x.uuid)?.longId ?? null,
      }));
      changed += await deps.rpc<number>(env, 'eta__record_statuses', { p_org: d.orgId, p_updates: updates });
    } catch (e) {
      if (e instanceof EtaError && e.status === 429) break; // rate limited: the rest waits for the next run
      console.error('eta status check', reason(e));
    }
  }
  return changed;
}

export async function runEtaSendPass(
  env: Bindings,
  deps: EtaJobDeps = realEtaDeps,
): Promise<{ companies: number; sent: number; changed: number; failed: number }> {
  const due = (await deps.rpc<Due[] | null>(env, 'eta__due', { p_docs: MAX_DOCS })) ?? [];
  let sent = 0;
  let changed = 0;
  let failed = 0;
  for (const d of due.slice(0, MAX_COMPANIES)) {
    try {
      let transport: EtaTransport;
      try {
        const c = d.credentials;
        transport = transportFor(
          {
            mode: d.environment,
            credentials: c ? { clientId: c.client_id ?? '', clientSecret: c.client_secret ?? '' } : null,
            signer: deps.signer,
          },
          { real: deps.transport },
        );
      } catch (e) {
        if (!(e instanceof EtaModeError)) throw e;
        await fail(env, deps, d.orgId, d.send, e.message);
        failed += 1;
        continue;
      }
      const version = deps.signer.kind === 'real' ? '1.0' : '0.9';
      sent += await sendCompany(env, deps, d, transport, version);
      changed += await checkCompany(env, deps, d, transport);
    } catch (e) {
      failed += 1;
      console.error('eta send company', reason(e));
    }
  }
  return { companies: due.length, sent, changed, failed };
}
