import { describe, expect, it, vi } from 'vitest';
import { type Lab2Feed, loadFeed, saveSpec } from './api';

// 3 Dec 2026: Ben's "Save as my pick" looked unsaved. The store had it, but reads can lag up to a minute behind a save, so a reload
// showed the old state. What this computer just saved is laid over every feed for two minutes.
const empty = (): Lab2Feed => ({ people: ['Ben', 'Grant'], decider: 'Ben', comments: [], specs: {}, advice: {}, notes: {}, taste: {} });
const reply = (body: unknown) => ({ ok: true, json: async () => body }) as Response;

describe('a fresh save survives a stale reload', () => {
  it('keeps the pick just saved when the next feed is stale', async () => {
    const saved = { ...empty(), specs: { sample: { screen: 'sample', base: 'settings', parts: {}, tweaks: {}, saved: '2026-12-03T20:38:44Z', rev: 4, by: 'Ben' } } };
    const f = vi.fn().mockResolvedValueOnce(reply({ ok: true, feed: saved })).mockResolvedValueOnce(reply(empty()));
    vi.stubGlobal('fetch', f);
    const r = await saveSpec('Ben', 'sample', 'sample', 'settings');
    expect(r.feed.specs.sample?.base).toBe('settings');
    const next = await loadFeed();
    expect(next.specs.sample?.base).toBe('settings');
    vi.unstubAllGlobals();
  });
});
