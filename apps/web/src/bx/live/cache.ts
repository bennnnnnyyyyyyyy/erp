import { afterChange, api } from '../../lib/api';
import { demoMode } from '../../lib/demo';

// One short-lived read cache for the new screens on real data (bellvox-app; tester, 3 Dec 2026: a full reload fired about 38 calls,
// the same trial balance and lists several times, and one page took 31 s). Identical GET addresses asked for at the same time share
// one call; an answer is kept for 60 seconds, so moving between pages does not read everything again. Every change this tab saves
// (lib/api.ts afterChange) and every reload() empties it, so a page never shows what was there before a change. The sample build (and
// the Design Lab) never caches: there getOnce is the plain api call.

const KEEP_MS = 60_000;
type Hit = { p: Promise<unknown>; doneAt: number | null };
const hits = new Map<string, Hit>();
const listeners = new Set<() => void>();

/** A GET through the cache (real data); the plain api call in the sample build. A failed call is not kept. */
export function getOnce<T>(path: string): Promise<T> {
  if (demoMode) return api<T>(path);
  const h = hits.get(path);
  if (h && (h.doneAt === null || Date.now() - h.doneAt < KEEP_MS)) return h.p as Promise<T>;
  const hit: Hit = { p: api<T>(path), doneAt: null };
  hits.set(path, hit);
  hit.p.then(() => { hit.doneAt = Date.now(); }, () => { if (hits.get(path) === hit) hits.delete(path); });
  return hit.p as Promise<T>;
}

/** Forget every kept answer (a change was saved, or a page asked to reload). Calls already on their way still answer their callers. */
export function forgetAll() {
  hits.clear();
  for (const f of listeners) f();
}

/** Told each time the cache is emptied (bx/data.ts marks its page data as out of date). */
export function onForget(f: () => void): () => void {
  listeners.add(f);
  return () => { listeners.delete(f); };
}

if (!demoMode) afterChange.add(forgetAll);
