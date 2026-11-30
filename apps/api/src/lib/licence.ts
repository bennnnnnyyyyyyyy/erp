import { LICENCE_READ_ONLY_STATES, verifyLicence, type LicenceState, type LicenceStatus } from '@erp/shared';
import type { Context, Next } from 'hono';
import type { AppEnv } from '../env';
import { userDb } from './db.user';
import { HttpError, isMissingSchema } from './errors';
import { callRpc } from './rpc';

// The licence for on-premises servers (documentation/plans/LICENCE_PLAN.md, sql/119). The database keeps the limits and refuses every
// change once the licence is missing or past its grace days. What it can not do is check our signature (Ed25519): the API does, here,
// every time the stored licence changes. A licence changed by even one character, or a server without our public key
// (LICENCE_PUBLIC_KEY), gets the state "invalid", and the API then refuses changes the same way.

type Raw = LicenceStatus & { licenceText?: string | null; signature?: string | null };

const NOT_REQUIRED: LicenceStatus = { required: false, state: 'not_required', expires: null, graceUntil: null };

/** Signatures already checked in this process: licence text + signature + key -> good or not. */
const checked = new Map<string, boolean>();

async function signatureOk(text: string, signature: string, publicKey: string | undefined): Promise<boolean> {
  if (!publicKey) return false;
  const key = `${publicKey}\n${signature}\n${text}`;
  const known = checked.get(key);
  if (known !== undefined) return known;
  const good = await verifyLicence(text, signature, publicKey);
  if (checked.size > 50) checked.clear();
  checked.set(key, good);
  return good;
}

/**
 * The licence as the signed-in person may see it, with the signature checked: a stored licence that is not signed with our key is
 * "invalid". Before sql/119 is applied, or on a server that does not use a licence: not_required.
 */
export async function readLicence(c: Context<AppEnv>): Promise<LicenceStatus> {
  let raw: Raw;
  try {
    raw = await callRpc<Raw>(userDb(c), 'core_licence_status', {});
  } catch (e) {
    if (isMissingSchema(e)) return NOT_REQUIRED;
    throw e;
  }
  const { licenceText, signature, ...status } = raw;
  if (
    status.required &&
    status.state !== 'missing' &&
    !(licenceText && signature && (await signatureOk(licenceText, signature, c.env.LICENCE_PUBLIC_KEY)))
  )
    return { ...status, state: 'invalid' };
  return status;
}

/** The state for the read-only guard, kept for a minute (it is the same for every company on the server). */
let cache: { at: number; state: LicenceState } | null = null;
const CACHE_MS = 60_000;

/** Forget the kept state (after a new licence is imported). */
export function forgetLicenceState(): void {
  cache = null;
}

/** The kept state, or null when it can not be read just now (then the request goes on: the database still refuses changes when
 *  the licence is missing or past its grace days, and a failed read is not kept). */
async function currentState(c: Context<AppEnv>): Promise<LicenceState | null> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.state;
  try {
    const state = (await readLicence(c)).state;
    cache = { at: Date.now(), state };
    return state;
  } catch {
    return null;
  }
}

/** Requests that only read, or that must work while read-only: uploading a licence, one's own language, running a report. */
const ALWAYS_ALLOWED = [
  /^\/v1\/core\/licence\/?$/,
  /^\/v1\/core\/me\/language\/?$/,
  /^\/v1\/reports\/run\/?$/,
  /^\/v1\/reports\/saved\/[^/]+\/run\/?$/,
];

export const READ_ONLY_MESSAGE =
  'This server is read-only: its licence has expired or is not valid. You can still look, print and export. An owner can upload a new licence under Settings, Licence';

/**
 * Refuses changes early while the server is read-only (after requireTenant). GET requests and the few above always pass. The
 * database refuses again (sql/119), except for an invalid signature, which only this check sees.
 */
export async function licenceGuard(c: Context<AppEnv>, next: Next): Promise<Response | void> {
  const method = c.req.method;
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return next();
  if (ALWAYS_ALLOWED.some((re) => re.test(c.req.path))) return next();
  const state = await currentState(c);
  if (state && LICENCE_READ_ONLY_STATES.includes(state)) throw new HttpError(403, READ_ONLY_MESSAGE, 'licence_read_only');
  return next();
}
