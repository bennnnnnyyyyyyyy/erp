// The licence for on-premises servers (documentation/plans/LICENCE_PLAN.md; the database side is sql/119). Shared by the API (which
// checks the signature), the screens and the signing scripts (scripts/licence/).
//
// The file: { "format": "erp-licence-1", "licence": "<the licence JSON as text>", "signature": "<Ed25519 signature of that text,
// base64>" }. The signature is over exactly the licence text, so nothing depends on how the JSON is spaced.

export const LICENCE_FORMAT = 'erp-licence-1';

/** What a licence grants. `modules` are module keys; `core` is always on and never listed. Dates are YYYY-MM-DD. */
export type LicencePayload = {
  licenceId: string;
  customer: string;
  issued: string;
  expires: string;
  maxUsers: number;
  maxCompanies: number;
  modules: string[];
};

/**
 * not_required: the server does not use a licence (the cloud). missing: it does and has none. ok. warning: 30 days or less before the
 * expiry date. grace: expired, up to 14 days. read_only: after the grace days. invalid: the stored licence's signature is not ours
 * (it was changed, or no public key is set); read-only too.
 */
export type LicenceState = 'not_required' | 'missing' | 'ok' | 'warning' | 'grace' | 'read_only' | 'invalid';

/** States in which nothing new can be saved. */
export const LICENCE_READ_ONLY_STATES: readonly LicenceState[] = ['missing', 'read_only', 'invalid'];

/** The licence as the screens see it (GET /v1/core/licence). Limits and usage only for owners and admins. */
export type LicenceStatus = {
  required: boolean;
  state: LicenceState;
  expires: string | null;
  graceUntil: string | null;
  licenceId?: string | null;
  customer?: string | null;
  issued?: string | null;
  maxUsers?: number | null;
  maxCompanies?: number | null;
  modules?: string[];
  usedUsers?: number;
  usedCompanies?: number;
  importedAt?: string | null;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Checks a licence's fields. Returns the payload, or the first problem in plain words. */
export function checkLicencePayload(v: unknown): { ok: true; payload: LicencePayload } | { ok: false; problem: string } {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { ok: false, problem: 'The licence is not a licence' };
  const p = v as Record<string, unknown>;
  if (typeof p.licenceId !== 'string' || !p.licenceId.trim()) return { ok: false, problem: 'The licence has no number' };
  if (typeof p.customer !== 'string' || !p.customer.trim()) return { ok: false, problem: 'The licence has no customer' };
  if (typeof p.issued !== 'string' || !DAY.test(p.issued)) return { ok: false, problem: 'The licence has no issue date' };
  if (typeof p.expires !== 'string' || !DAY.test(p.expires)) return { ok: false, problem: 'The licence has no expiry date' };
  if (!Number.isInteger(p.maxUsers) || (p.maxUsers as number) < 1) return { ok: false, problem: 'The licence has no number of users' };
  if (!Number.isInteger(p.maxCompanies) || (p.maxCompanies as number) < 1)
    return { ok: false, problem: 'The licence has no number of companies' };
  if (!Array.isArray(p.modules) || !p.modules.every((m) => typeof m === 'string' && /^[a-z][a-z0-9_]{1,40}$/.test(m)))
    return { ok: false, problem: 'The licence has no list of modules' };
  return {
    ok: true,
    payload: {
      licenceId: p.licenceId.trim(),
      customer: p.customer.trim(),
      issued: p.issued,
      expires: p.expires,
      maxUsers: p.maxUsers as number,
      maxCompanies: p.maxCompanies as number,
      modules: (p.modules as string[]).filter((m) => m !== 'core'),
    },
  };
}

/** Reads a licence file's text. Returns the licence text, its signature and the payload, or the problem in plain words. */
export function readLicenceFile(
  fileText: string,
): { ok: true; licence: string; signature: string; payload: LicencePayload } | { ok: false; problem: string } {
  let f: unknown;
  try {
    f = JSON.parse(fileText);
  } catch {
    return { ok: false, problem: 'This is not a licence file' };
  }
  const o = f as Record<string, unknown> | null;
  if (!o || typeof o !== 'object' || o.format !== LICENCE_FORMAT || typeof o.licence !== 'string' || typeof o.signature !== 'string')
    return { ok: false, problem: 'This is not a licence file' };
  let payload: unknown;
  try {
    payload = JSON.parse(o.licence);
  } catch {
    return { ok: false, problem: 'This is not a licence file' };
  }
  const checked = checkLicencePayload(payload);
  if (!checked.ok) return checked;
  return { ok: true, licence: o.licence, signature: o.signature.trim(), payload: checked.payload };
}

const fromBase64 = (s: string): Uint8Array<ArrayBuffer> => {
  const bin = atob(s.trim());
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

/**
 * Does `signature` (base64) sign exactly `licenceText` with the private key of `publicKey` (base64, 32 raw bytes)? False for any
 * malformed input; never throws. Uses WebCrypto Ed25519 (Cloudflare Workers, Node 20+, current browsers).
 */
export async function verifyLicence(licenceText: string, signature: string, publicKey: string): Promise<boolean> {
  try {
    const key = fromBase64(publicKey);
    const sig = fromBase64(signature);
    if (key.length !== 32 || sig.length !== 64) return false;
    const k = await crypto.subtle.importKey('raw', key, { name: 'Ed25519' }, false, ['verify']);
    return await crypto.subtle.verify({ name: 'Ed25519' }, k, sig, new TextEncoder().encode(licenceText));
  } catch {
    return false;
  }
}

/** The state on `today` (YYYY-MM-DD), the same rule as the database's core__licence_state. */
export function licenceStateOn(expires: string, today: string): Exclude<LicenceState, 'not_required' | 'missing' | 'invalid'> {
  const days = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${expires}T00:00:00Z`)) / 86_400_000);
  if (days > 14) return 'read_only';
  if (days > 0) return 'grace';
  if (days > -30) return 'warning';
  return 'ok';
}
