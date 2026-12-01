import { useCallback, useEffect, useRef, useState } from 'react';
import { subscribeChanges } from './liveChanges';

export type Loaded<T> = {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => void;
  setData: (d: T) => void;
  /** Live updates: the record changed while the person was editing (show "This changed: reload"; ChangedNotice). */
  changed: boolean;
};

export type LoadOptions = {
  /**
   * Live updates (lib/liveChanges.ts, sql/123): reload quietly when one of these kinds of record changes in the company (audit entity
   * types such as 'stock_request'), or on 'any' change.
   */
  live?: readonly string[] | 'any';
  /** True while the person edits on this screen: then a change sets `changed` instead of reloading over their typing. */
  editing?: () => boolean;
};

/** Runs `load` on mount (and when `reload` is called), tracking loading and error state. */
export function useLoad<T>(load: () => Promise<T>, opts: LoadOptions = {}): Loaded<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [changed, setChanged] = useState(false);
  const [tick, setTick] = useState(0);
  const quiet = useRef(false);
  const editing = useRef(opts.editing);
  editing.current = opts.editing;

  useEffect(() => {
    let live = true;
    // a live update reloads without the loading state, so the screen does not flash
    if (!quiet.current) setLoading(true);
    quiet.current = false;
    load()
      .then((d) => {
        if (!live) return;
        setData(d);
        setError(null);
      })
      .catch((e: Error) => live && setError(e.message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
    // `load` is usually an inline closure; reloading is explicit through `reload`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);

  const types = opts.live;
  const key = types === undefined ? '' : types === 'any' ? 'any' : types.join(',');
  useEffect(() => {
    if (!key) return;
    return subscribeChanges(key === 'any' ? 'any' : key.split(','), () => {
      if (editing.current?.()) {
        setChanged(true);
        return;
      }
      quiet.current = true;
      setTick((t) => t + 1);
    });
  }, [key]);

  const reload = useCallback(() => {
    setChanged(false);
    setTick((t) => t + 1);
  }, []);
  return { data, error, loading, reload, setData, changed };
}

/**
 * The first error among a screen's loads, and a retry that reloads the ones that failed (input and speed audit, 25 Nov 2026: a screen
 * whose second load failed showed its skeleton for ever). Use as `<Loading {...failed(a, b)} />`.
 */
export function failed(...loads: { error: string | null; reload: () => void }[]): { error: string | null; onRetry?: () => void } {
  const bad = loads.filter((l) => l.error);
  return bad.length === 0 ? { error: null } : { error: bad[0]?.error ?? null, onRetry: () => { for (const l of bad) l.reload(); } };
}
