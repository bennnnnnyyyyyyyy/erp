import type { LiveChanges } from '@erp/shared';
import { api, getActiveOrgId } from './api';
import { demoMode } from './demo';

// Live updates (plan .temp/2026-12-01-live-updates-plan.md; Ben, 1 Dec 2026: about 10 s is fine). One watcher per tab asks the API
// "has anything in my company changed since change number N?" (GET /v1/core/changes, sql/123) every 10 seconds while the tab is
// visible, and at once when the window comes back to the front, the network returns, or another tab of this browser changed
// something. Screens subscribe with the kinds of record they show (audit entity types such as stock_request) and reload quietly.
// Nothing runs while no screen listens, while the tab is hidden, in the sample build, or before sql/123 (the API answers seq null).

type Sub = { types: readonly string[] | 'any'; cb: () => void };

const POLL_MS = 10_000;
const subs = new Set<Sub>();
let seq: number | null = null;
let seqOrg: string | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let busy = false;
let off = demoMode;
let channel: BroadcastChannel | null = null;

async function check(): Promise<void> {
  if (off || busy || subs.size === 0 || document.visibilityState !== 'visible') return;
  const org = getActiveOrgId();
  if (org !== seqOrg) {
    seq = null;
    seqOrg = org;
  }
  busy = true;
  try {
    const r = await api<LiveChanges>(`/v1/core/changes${seq !== null ? `?since=${seq}` : ''}`);
    if (r.seq === null) {
      off = true; // the database is not set up for it yet: stay quiet until the next page load
      return;
    }
    const before = seq;
    seq = r.seq;
    if (before === null || (!r.all && r.types.length === 0)) return;
    for (const s of [...subs]) {
      if (r.all || s.types === 'any' || s.types.some((t) => r.types.includes(t))) s.cb();
    }
  } catch {
    // offline or signed out: the next tick tries again
  } finally {
    busy = false;
  }
}

const onVisible = () => {
  if (document.visibilityState === 'visible') void check();
};
const onWake = () => void check();

function start() {
  if (timer || off) return;
  timer = setInterval(() => void check(), POLL_MS);
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('focus', onWake);
  window.addEventListener('online', onWake);
  try {
    channel = new BroadcastChannel('erp-live');
    channel.onmessage = () => void check();
  } catch {
    channel = null;
  }
  void check();
}

function stop() {
  if (timer) clearInterval(timer);
  timer = null;
  document.removeEventListener('visibilitychange', onVisible);
  window.removeEventListener('focus', onWake);
  window.removeEventListener('online', onWake);
  channel?.close();
  channel = null;
}

/** Calls `cb` when a record of one of `types` changed in the company (or `'any'` change). Returns the unsubscribe. */
export function subscribeChanges(types: readonly string[] | 'any', cb: () => void): () => void {
  const s: Sub = { types, cb };
  subs.add(s);
  start();
  return () => {
    subs.delete(s);
    if (subs.size === 0) stop();
  };
}

/** After this tab changed something: the other open tabs of this browser check at once, and this tab checks shortly. */
export function changedHere(): void {
  if (off) return;
  try {
    const c = new BroadcastChannel('erp-live');
    c.postMessage('changed');
    c.close();
  } catch {
    // no BroadcastChannel: the other tabs see it on their next tick
  }
  setTimeout(() => void check(), 800);
}
