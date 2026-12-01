import {
  AS_AT_LABELS,
  AS_AT_PRESETS,
  COMMON_PERIOD_PRESETS,
  MORE_PERIOD_PRESETS,
  PERIOD_PRESET_LABELS,
  asAtDate,
  isPeriodPreset,
  periodRange,
  presetOfRange,
  readWeekStart,
  type AsAtPreset,
  type DateRange,
  type PeriodContext,
  type PeriodPreset,
} from '@erp/shared';
import { useCallback, useState } from 'react';
import { todayIn } from '../lib/dates';
import { formatDay } from '../lib/format';
import { tr, trf } from '../lib/i18n';
import { useSession } from '../session';
import { DateInput } from './DateInput';

// One period picker for every screen (Job 3; erp-master's decisions, 1 Dec 2026). The common periods come first; the rest are under
// "More periods"; "Pick dates…" shows two date boxes. Each person's last choice is remembered per screen (on this computer). The dates
// themselves come from packages/shared/src/periods.ts, so every screen agrees on what "This month" means.

/** What a picker holds: the preset chosen (null for dates picked by hand) and its dates (null for "All time"). */
export type PeriodValue = { preset: PeriodPreset | null; range: DateRange | null };

/** "Today", the week start and the fiscal years of the signed-in company. */
export function usePeriodContext(): PeriodContext {
  const org = useSession().org;
  return { today: todayIn(), weekStart: readWeekStart(org?.weekStart, org?.phoneRegion), fiscalYears: org?.fiscalYears ?? [] };
}

/** Every preset except "All time": for screens that need a start and an end date. */
export const BOUNDED_PRESETS: readonly PeriodPreset[] = [...COMMON_PERIOD_PRESETS, ...MORE_PERIOD_PRESETS].filter((p) => p !== 'all');

/** Dates given in the address (?from=&to=), or null. */
export function rangeFromAddress(): DateRange | null {
  const q = new URLSearchParams(window.location.search);
  const from = q.get('from');
  const to = q.get('to');
  return from && to ? { from, to } : null;
}

const storeKey =(userId: string, screen: string) => `erp.period.${userId}.${screen}`;

function remembered(userId: string, screen: string): PeriodPreset | DateRange | undefined {
  try {
    const raw = localStorage.getItem(storeKey(userId, screen));
    if (!raw) return undefined;
    const v = JSON.parse(raw) as unknown;
    if (isPeriodPreset(v)) return v;
    if (v && typeof v === 'object' && typeof (v as DateRange).from === 'string' && typeof (v as DateRange).to === 'string') return v as DateRange;
  } catch {
    // a broken entry is ignored
  }
  return undefined;
}

type Options = {
  /** The presets this screen offers (default: all). A screen that needs both dates leaves out "all". */
  presets?: readonly PeriodPreset[];
  /** "This ..." periods run to their last day instead of today (a whole VAT month). */
  whole?: boolean;
  /** Dates given in the address (a link from another screen): they win over the remembered choice. */
  initial?: DateRange | null;
};

/**
 * The period of one screen: starts from the address, else the person's last choice on this screen, else `fallback`. The setter
 * remembers the choice. Synchronous, so the first load already uses the right dates.
 */
export function usePeriod(screen: string, fallback: PeriodPreset, opts: Options = {}): [PeriodValue, (v: PeriodValue) => void] {
  const session = useSession();
  const ctx = usePeriodContext();
  const allowed = opts.presets ?? [...COMMON_PERIOD_PRESETS, ...MORE_PERIOD_PRESETS];
  const [value, setValue] = useState<PeriodValue>(() => {
    if (opts.initial) return { preset: presetOfRange(opts.initial, ctx, allowed, opts.whole), range: opts.initial };
    const saved = remembered(session.userId, screen);
    if (typeof saved === 'string' && allowed.includes(saved)) return { preset: saved, range: periodRange(saved, ctx, opts.whole) };
    if (saved && typeof saved === 'object') return { preset: null, range: saved };
    return { preset: fallback, range: periodRange(fallback, ctx, opts.whole) };
  });
  const set = useCallback(
    (v: PeriodValue) => {
      setValue(v);
      try {
        localStorage.setItem(storeKey(session.userId, screen), JSON.stringify(v.preset ?? v.range));
      } catch {
        // private browsing: the choice is just not remembered
      }
    },
    [session.userId, screen],
  );
  return [value, set];
}

const YEARLY: readonly PeriodPreset[] = ['this_year', 'last_year', 'this_quarter'];

type Props = {
  value: PeriodValue;
  onChange: (v: PeriodValue) => void;
  presets?: readonly PeriodPreset[];
  whole?: boolean;
  label?: string;
};

/** The period select, and two date boxes when dates are picked by hand. */
export function PeriodPicker({ value, onChange, presets, whole, label }: Props) {
  const session = useSession();
  const ctx = usePeriodContext();
  const allowed = presets ?? [...COMMON_PERIOD_PRESETS, ...MORE_PERIOD_PRESETS];
  const common = COMMON_PERIOD_PRESETS.filter((p) => allowed.includes(p));
  const more = MORE_PERIOD_PRESETS.filter((p) => allowed.includes(p));
  const custom = value.preset === null;
  const pick = (v: string) => {
    if (v === 'custom') onChange({ preset: null, range: value.range ?? periodRange('this_month', ctx, whole) });
    else if (isPeriodPreset(v)) onChange({ preset: v, range: periodRange(v, ctx, whole) });
  };
  const fiscal = (ctx.fiscalYears ?? []).length > 0;
  const basis = value.preset && YEARLY.includes(value.preset) ? tr(fiscal ? 'Follows your fiscal year.' : 'Calendar year.') : '';
  const dates = value.range
    ? trf('{from} to {to}', { from: formatDay(value.range.from, session.org), to: formatDay(value.range.to, session.org) })
    : tr('Every date');
  return (
    <>
      <label>
        {label ?? tr('Period')}
        <select value={custom ? 'custom' : (value.preset ?? '')} onChange={(e) => pick(e.target.value)} title={basis || undefined}>
          {common.map((p) => <option key={p} value={p}>{tr(PERIOD_PRESET_LABELS[p])}</option>)}
          {more.length > 0 && (
            <optgroup label={tr('More periods')}>
              {more.map((p) => <option key={p} value={p}>{tr(PERIOD_PRESET_LABELS[p])}</option>)}
            </optgroup>
          )}
          <option value="custom">{tr('Pick dates…')}</option>
        </select>
        {!custom && <span className="muted small period-hint">{basis ? `${dates} · ${basis}` : dates}</span>}
      </label>
      {custom && (
        <>
          <label>
            {tr('From')}
            <DateInput
              value={value.range?.from ?? ''}
              onChange={(e) => onChange({ preset: null, range: { from: e.target.value, to: value.range?.to ?? e.target.value } })}
            />
          </label>
          <label>
            {tr('To')}
            <DateInput
              value={value.range?.to ?? ''}
              onChange={(e) => onChange({ preset: null, range: { from: value.range?.from ?? e.target.value, to: e.target.value } })}
            />
          </label>
        </>
      )}
    </>
  );
}

/** One date ("as at", the balance sheet): today, the end of last month, quarter or year, or a date picked by hand. */
export function AsAtPicker({ value, onChange }: { value: string; onChange: (day: string) => void }) {
  const ctx = usePeriodContext();
  const match = AS_AT_PRESETS.find((p) => asAtDate(p, ctx) === value);
  const [custom, setCustom] = useState(!match);
  const fiscal = (ctx.fiscalYears ?? []).length > 0;
  return (
    <>
      <label>
        {tr('As at')}
        <select
          value={custom || !match ? 'custom' : match}
          onChange={(e) => {
            const v = e.target.value;
            if (v === 'custom') setCustom(true);
            else {
              setCustom(false);
              onChange(asAtDate(v as AsAtPreset, ctx));
            }
          }}
          title={tr(fiscal ? 'Follows your fiscal year.' : 'Calendar year.')}
        >
          {AS_AT_PRESETS.map((p) => <option key={p} value={p}>{tr(AS_AT_LABELS[p])}</option>)}
          <option value="custom">{tr('Pick a date…')}</option>
        </select>
      </label>
      {(custom || !match) && (
        <label>
          {tr('Date')}
          <DateInput value={value} onChange={(e) => onChange(e.target.value)} />
        </label>
      )}
    </>
  );
}
