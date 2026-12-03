import { beforeEach, describe, expect, it, vi } from 'vitest';

// The short read cache of the new screens on real data (tester, 3 Dec 2026: a reload fired about 38 calls; moving between pages read
// everything again). The API is replaced by a counter here.
const calls: string[] = [];
const afterChange = new Set<() => void>();
vi.mock('../../lib/api', () => ({
  afterChange,
  api: vi.fn(async (path: string) => { calls.push(path); if (path.includes('fail')) throw new Error('down'); return { path }; }),
}));
vi.mock('../../lib/demo', () => ({ demoMode: false }));

const { forgetAll, getOnce } = await import('./cache');

describe('the short read cache', () => {
  beforeEach(() => { calls.length = 0; forgetAll(); });

  it('shares one call between identical reads asked at the same time', async () => {
    const [a, b] = await Promise.all([getOnce('/v1/finance/payments'), getOnce('/v1/finance/payments')]);
    expect(a).toEqual(b);
    expect(calls).toEqual(['/v1/finance/payments']);
  });

  it('keeps an answer, so the next page does not read it again', async () => {
    await getOnce('/v1/sales/orders');
    await getOnce('/v1/sales/orders');
    expect(calls).toHaveLength(1);
  });

  it('reads again after a saved change (any call that is not a read empties it)', async () => {
    await getOnce('/v1/sales/orders');
    for (const f of afterChange) f();
    await getOnce('/v1/sales/orders');
    expect(calls).toHaveLength(2);
  });

  it('never keeps a failed read', async () => {
    await expect(getOnce('/v1/fail')).rejects.toThrow();
    await expect(getOnce('/v1/fail')).rejects.toThrow();
    expect(calls).toHaveLength(2);
  });
});
