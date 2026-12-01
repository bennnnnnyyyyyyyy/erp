import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Live updates (lib/liveChanges.ts, sql/123): the watcher asks for changes, remembers the newest change number, and tells only the
// screens whose kinds of record changed (or every screen when too many changed). Tests run in Node: the few browser objects are stubs.

const answers: { seq: number | null; types: string[]; all: boolean }[] = [];
const asked: string[] = [];
vi.mock('./api', () => ({
  api: async (path: string) => {
    asked.push(path);
    return answers.shift() ?? { seq: 9, types: [], all: false };
  },
  getActiveOrgId: () => 'org-1',
}));
vi.mock('./demo', () => ({ demoMode: false }));

const g = globalThis as unknown as Record<string, unknown>;
beforeEach(() => {
  g.document = { visibilityState: 'visible', addEventListener: () => {}, removeEventListener: () => {} };
  g.window = { addEventListener: () => {}, removeEventListener: () => {} };
  vi.useFakeTimers();
  asked.length = 0;
  answers.length = 0;
});
afterEach(() => vi.useRealTimers());

const flush = () => vi.advanceTimersByTimeAsync(0);

describe('live updates watcher', () => {
  it('starts from the newest number, then tells only the screens whose records changed', async () => {
    const { subscribeChanges } = await import('./liveChanges');
    answers.push({ seq: 5, types: [], all: false }, { seq: 7, types: ['stock_request'], all: false });
    const requests = vi.fn();
    const orders = vi.fn();
    const any = vi.fn();
    const off1 = subscribeChanges(['stock_request'], requests);
    const off2 = subscribeChanges(['sales_order'], orders);
    const off3 = subscribeChanges('any', any);
    await flush();
    expect(asked[0]).toBe('/v1/core/changes'); // the starting point: no "since"
    expect(requests).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(asked[1]).toBe('/v1/core/changes?since=5');
    expect(requests).toHaveBeenCalledTimes(1);
    expect(orders).not.toHaveBeenCalled();
    expect(any).toHaveBeenCalledTimes(1);

    // too many changes to name: every screen reloads
    answers.push({ seq: 900, types: [], all: true });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(asked[2]).toBe('/v1/core/changes?since=7');
    expect(orders).toHaveBeenCalledTimes(1);
    expect(requests).toHaveBeenCalledTimes(2);

    // a hidden tab does not ask
    (g.document as { visibilityState: string }).visibilityState = 'hidden';
    await vi.advanceTimersByTimeAsync(30_000);
    expect(asked).toHaveLength(3);
    off1();
    off2();
    off3();
  });
});
