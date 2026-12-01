import type { Context, Next } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { AppEnv } from '../env';
import { fail } from '../lib/response';

// Repo audit 2026-11-06, finding 8: a body cap enforced before the handler reads the body, so an oversized request is refused without
// being held in memory first. Hono's middleware compares Content-Length when it is declared and counts the streamed bytes otherwise.
// The handlers keep their own length checks as a second line. Limits differ by route on purpose (webhooks, Shopify orders, audio).
export const KB = 1024;
export const MB = 1024 * KB;

/** What a person reads when they send too much (Arabic in apps/web/src/lib/i18nErrors.ts). */
export const TOO_LARGE_MESSAGE = 'This is too large to send. Make it smaller, or send it in parts';

export function limitBody(maxBytes: number) {
  return bodyLimit({ maxSize: maxBytes, onError: (c) => fail(c as Context<AppEnv>, 413, TOO_LARGE_MESSAGE, 'too_large') });
}

// A size limit for every request to the app's API (Ben, 30 Nov 2026, answer 3a; input and speed audit: "no size limit on the app's
// API"). Every form fits easily in the default; a few routes carry files or long lists and get more. The route's own `limitBody`, where
// it has one, stays as the second line, so each entry here is at least as large as that.

/** Every change request (POST, PUT, PATCH, DELETE) that is not listed below. */
export const DEFAULT_BODY_LIMIT = 256 * KB;

/** Uploads and attachments: a file of up to 10 MB (lib/uploads.ts MAX_UPLOAD) in a multipart wrap. */
const UPLOAD = 10 * MB + 64 * KB;

/** The routes that may send more than the default, and why. Paths are matched on the whole /v1 path. */
export const BIGGER_BODIES: readonly { method: string; path: RegExp; max: number; why: string }[] = [
  { method: 'POST', path: /^\/v1\/core\/attachments\/?$/, max: UPLOAD, why: 'a file attached to a record (10 MB)' },
  { method: 'POST', path: /^\/v1\/purchasing\/bills\/scan\/?$/, max: UPLOAD, why: 'a supplier bill to read (10 MB)' },
  { method: 'POST', path: /^\/v1\/core\/ai\/transcribe\/?$/, max: 5 * MB + 64 * KB, why: 'a voice note (5 MB)' },
  { method: 'PUT', path: /^\/v1\/core\/doc-settings\/?$/, max: 3 * MB, why: 'the logo and the letterhead as pictures (about 2.6 MB)' },
  { method: 'POST', path: /^\/v1\/core\/templates\/?$/, max: 3 * MB, why: 'a Word template of up to 2 MB, as base64 (sql/122)' },
  {
    method: 'POST',
    path: /^\/v1\/treasury\/statements\/accounts\/[^/]+\/imports\/?$/,
    max: 5 * MB,
    why: 'a bank statement of up to 5,000 lines, each up to about 1 KB (a 500-character description, reference, fingerprint)',
  },
  // A manual or opening journal: up to 500 lines, each with a memo of up to 500 characters (about 400 KB at the very most).
  { method: 'POST', path: /^\/v1\/accounting\/journals\/?$/, max: 1 * MB, why: 'a journal of up to 500 lines with long memos' },
  { method: 'PUT', path: /^\/v1\/accounting\/journals\/[^/]+\/?$/, max: 1 * MB, why: 'a journal of up to 500 lines with long memos' },
];
// Checked to fit in the default (30 Nov 2026), largest real body each: sales and purchase orders, invoices, bills, credit and debit
// notes, transfers and stock requests (no row cap; about 90-130 bytes a line, so about 2,000 lines fit), a count's item list (39 bytes
// an item, about 6,500), report definitions (at most 20,000 characters), report recipients (50), the price list's item ids (200),
// the licence file (30 KB). One row per request: file import (items, customers, suppliers), price list entries, item party codes,
// counted quantities, batches.

/** The limit for one request: 0 for reads (no body), the listed size, or the default. */
export function bodyLimitFor(method: string, path: string): number {
  const m = method.toUpperCase();
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return 0;
  return BIGGER_BODIES.find((b) => b.method === m && b.path.test(path))?.max ?? DEFAULT_BODY_LIMIT;
}

/** Refuses a request body over its route's limit (413 too_large), before sign-in, so nothing large is read or held first. */
export async function requestBodyLimit(c: Context<AppEnv>, next: Next): Promise<Response | void> {
  const max = bodyLimitFor(c.req.method, c.req.path);
  if (max === 0) return next();
  return limitBody(max)(c, next);
}
