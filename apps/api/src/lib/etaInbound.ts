import type { Bindings } from '../env';
import { adminDb } from './db.admin';
import { parseNotification } from './eta/callback';
import { safeEqual } from './whatsapp';

// The Tax Authority's callback (sql/128; ETA_EINVOICING_PLAN.md section 3.4). Master-key exception approved by Ben, 2 Dec 2026
// (agents.md): no person is waiting. ETA is given one address per company, /webhooks/eta/<our connection id>, and adds its own path
// (`PUT .../notifications/documents`, and `PUT .../ping` when the address is registered). The company is found ONLY through our own
// connection id ('etc_' + 24 characters, made by us), never through the body; nothing is read before the `Authorization: ApiKey <key>`
// header is checked against that company's key (only its SHA-256 is stored). A notification only moves that company's own documents,
// found by their ETA UUID; each deliveryId is applied once ("duplicate" afterwards), so ETA's retries are harmless.

export type EtaCallbackResult = {
  status: 200 | 400 | 401 | 404;
  body: { handled: 'ok' | 'pong' | 'duplicate' | 'ignored' | 'unauthorized' | 'unknown' | 'invalid' };
};

const CONNECTION_RE = /^etc_[A-Za-z0-9]{24}$/;

const sha256Hex = async (text: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
    .map((x) => x.toString(16).padStart(2, '0'))
    .join('');

export async function processEtaCallback(
  env: Bindings,
  connectionId: string,
  authorization: string | undefined,
  what: 'documents' | 'ping',
  raw: string,
): Promise<EtaCallbackResult> {
  if (!CONNECTION_RE.test(connectionId)) return { status: 404, body: { handled: 'unknown' } };
  const db = adminDb(env);
  const { data, error } = await db.rpc('eta__accept_callback', { p_connection_id: connectionId });
  if (error) throw new Error(error.message);
  const found = data as { orgId: string; keyHash: string } | null;
  if (!found) return { status: 404, body: { handled: 'unknown' } };
  const key = /^ApiKey\s+(\S+)$/.exec((authorization ?? '').trim())?.[1];
  if (!key || !safeEqual(await sha256Hex(key), found.keyHash)) return { status: 401, body: { handled: 'unauthorized' } };

  if (what === 'ping') return { status: 200, body: { handled: 'pong' } };
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return { status: 400, body: { handled: 'invalid' } };
  }
  const batch = parseNotification(body);
  // a body we do not understand: 200, so ETA stops retrying something that will never change
  if (!batch) return { status: 200, body: { handled: 'ignored' } };
  const messages = batch.messages.filter((m) => m.status !== 'unknown').map((m) => ({ uuid: m.uuid, status: m.status, longId: m.longId }));
  const r = await db.rpc('eta__record_callback', { p_org: found.orgId, p_delivery_id: batch.deliveryId, p_messages: messages });
  if (r.error) throw new Error(r.error.message);
  return { status: 200, body: { handled: r.data === 'duplicate' ? 'duplicate' : 'ok' } };
}
