import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import type { ReportChartType, ReportResult } from '@erp/shared';
import { currentLanguage, tr } from '../../lib/i18n';
import { chartValue, headerLabel } from './cells';

// The report's chart, drawn here from the result already on the screen (no chart package). The chart only reads the numbers the
// database computed. Ben, 30 Nov 2026 (the scheduled report's chart "looks like shit"): calm colours, readable labels that are never
// cut or piled on each other, short axis numbers (12.5K, 1.2M), good on a phone, Arabic and right to left.
// - A ranked list (bars by item, customer, supplier...): horizontal bars, one row each, with the full name and its value. Plain HTML,
//   so long names wrap, Arabic mirrors itself and the phone gets the same rows.
// - Over time (a date on the x-axis) or a line: drawn at the box's real width (font sizes stay the same on a phone), with a few
//   gridlines and short numbers. Mirrored in Arabic.
// - A pie: a ring with a legend beside it (under it on a phone). The 7 largest and "Other".
// At most 30 points.

/** Calm, distinct hues that work on light and dark backgrounds. */
const PALETTE = ['#4E79A7', '#E0A458', '#6BA292', '#C17C99', '#8C9DB5', '#D98C68', '#9D8EC4', '#A3A3A3'];
const MAIN = PALETTE[0] as string;

type Point = { label: string; value: number };

export function chartPoints(result: ReportResult, x: string, y: string, label: (raw: unknown, key: string) => string): Point[] {
  const xi = result.columns.findIndex((c) => c.key === x);
  const yi = result.columns.findIndex((c) => c.key === y);
  if (xi < 0 || yi < 0) return [];
  const yType = result.columns[yi]?.type ?? 'number';
  return result.rows.map((r) => ({ label: label(r[xi], x), value: chartValue(r[yi] ?? null, yType) })).filter((p) => Number.isFinite(p.value));
}

/** Right to left: the page's direction (Arabic, or the sample build's RTL switch). */
const isRtl = () => (typeof document !== 'undefined' && document.documentElement.dir ? document.documentElement.dir === 'rtl' : currentLanguage() === 'ar');

/** Dates that all share one year lose it on the axis ("03/11/2026" -> "03/11"); the year is in the caption and the tooltips. */
export function shortDates(labels: string[]): string[] {
  const end = labels.map((l) => /^(.+)[/.-](\d{4})$/.exec(l));
  if (labels.length && end.every((m) => m && m[2] === end[0]?.[2])) return end.map((m) => m?.[1] ?? '');
  const start = labels.map((l) => /^(\d{4})[/.-](.+)$/.exec(l));
  if (labels.length && start.every((m) => m && m[1] === start[0]?.[1])) return start.map((m) => m?.[2] ?? '');
  return labels;
}

/** A number as a chart shows it: 950, 12.5K, 1.2M; small values keep at most 2 decimals. */
export function shortNumber(n: number): string {
  const a = Math.abs(n);
  if (a >= 1000) return n.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: a >= 100_000 ? 0 : 1 });
  return n.toLocaleString('en-US', { maximumFractionDigits: a >= 100 ? 0 : 2 });
}

/** Round gridline steps (1, 2, 2.5, 5 x 10^n) covering min..max with about four lines. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (min === max) return [min];
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag;
  const ticks: number[] = [];
  for (let v = Math.floor(min / step) * step; v <= max + step * 0.001; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  if ((ticks[ticks.length - 1] ?? 0) < max) ticks.push((ticks[ticks.length - 1] ?? 0) + step);
  return ticks;
}

/** The box's width in CSS pixels, so the drawing is made at its real size (text stays 12px on every screen). */
function useWidth(): [RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => e && setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export function ReportChart({ result, type, x, y, label }: { result: ReportResult; type: ReportChartType; x: string; y: string; label: (raw: unknown, key: string) => string }) {
  const all = chartPoints(result, x, y, label);
  if (all.length === 0) return <p className="muted small">{tr('Nothing to draw yet: run the report first.')}</p>;
  const title = `${headerLabel(y, result)} · ${headerLabel(x, result)}`;
  const caption = all.length > 30 && type !== 'pie' ? `${title} · ${tr('the first 30 rows')}` : title;
  const overTime = result.columns.find((c) => c.key === x)?.type === 'date';
  const pts = all.slice(0, 30);

  if (type === 'pie') return <Ring points={all} title={title} />;
  if (type === 'bar' && !overTime) return <Ranked points={pts} title={title} caption={caption} />;
  return <TimeChart points={pts} bars={type === 'bar'} title={title} caption={caption} />;
}

/** Horizontal bars for a ranked list. Negative values (returns) grow from the same start in a muted colour. */
function Ranked({ points, title, caption }: { points: Point[]; title: string; caption: string }) {
  const max = Math.max(...points.map((p) => Math.abs(p.value)), 0) || 1;
  return (
    <figure className="report-chart">
      <ol className="chart-ranked" aria-label={title}>
        {points.map((p, i) => (
          <li key={`${p.label}${i}`} title={`${p.label}: ${p.value.toLocaleString('en-US', { maximumFractionDigits: 2 })}`}>
            <span className="chart-ranked-label">{p.label}</span>
            <span className="chart-ranked-track">
              <span
                className="chart-ranked-bar"
                style={{ inlineSize: `${Math.max(0.5, (Math.abs(p.value) / max) * 100)}%`, background: p.value < 0 ? PALETTE[5] : MAIN } as CSSProperties}
              />
              <span className="chart-ranked-value" dir="ltr">
                {shortNumber(p.value)}
              </span>
            </span>
          </li>
        ))}
      </ol>
      <figcaption className="muted small">{caption}</figcaption>
    </figure>
  );
}

/** Values over time (or any line): gridlines with short numbers, a line with a light area or columns, thinned date labels. */
function TimeChart({ points, bars, title, caption }: { points: Point[]; bars: boolean; title: string; caption: string }) {
  const [ref, W] = useWidth();
  const rtl = isRtl();
  const labels = shortDates(points.map((p) => p.label));
  const H = W < 480 ? 220 : 260;
  const ticks = niceTicks(Math.min(0, ...points.map((p) => p.value)), Math.max(0, ...points.map((p) => p.value)));
  const lo = ticks[0] ?? 0;
  const hi = ticks[ticks.length - 1] ?? 1;
  const axisW = Math.max(...ticks.map((t) => shortNumber(t).length)) * 7 + 10;
  const pad = { top: 12, bottom: 30, start: axisW, end: 12 };
  const innerW = W - pad.start - pad.end;
  const innerH = H - pad.top - pad.bottom;
  const step = innerW / points.length;
  // Left to right in English, right to left in Arabic; the number axis sits on the reading start.
  const xAt = (i: number) => (rtl ? W - pad.start - (i + 0.5) * step : pad.start + (i + 0.5) * step);
  const yAt = (v: number) => pad.top + ((hi - v) / (hi - lo || 1)) * innerH;
  const zero = yAt(0);
  // As many date labels as fit (about 70px each), always the first and the last.
  const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(innerW / 64))));
  // The last label always; a regular one is left out when it would crowd the last.
  const last = points.length - 1;
  const showLabel = (i: number) => i === last || (i % every === 0 && last - i >= every);
  // The first and last labels hang inwards, so they are never cut at the edge.
  const anchor = (i: number) => (points.length > 1 && i === 0 ? (rtl ? 'end' : 'start') : points.length > 1 && i === points.length - 1 ? (rtl ? 'start' : 'end') : 'middle');
  const labelX = (i: number) => (anchor(i) === 'middle' ? xAt(i) : xAt(i) + (anchor(i) === 'start' ? -step / 2 : step / 2));
  const line = points.map((p, i) => `${xAt(i)},${yAt(p.value)}`).join(' ');
  const axisX = rtl ? W - pad.start + 6 : pad.start - 6;
  return (
    <figure className="report-chart">
      <div ref={ref} className="chart-box">
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={rtl ? pad.end : pad.start} x2={rtl ? W - pad.start : W - pad.end} y1={yAt(t)} y2={yAt(t)} stroke="currentColor" strokeOpacity={t === 0 ? 0.35 : 0.1} />
              <text x={axisX} y={yAt(t) + 4} fontSize={11} textAnchor={rtl ? 'start' : 'end'} fill="currentColor" opacity={0.65} direction="ltr">
                {shortNumber(t)}
              </text>
            </g>
          ))}
          {bars ? (
            points.map((p, i) => (
              <rect key={`${p.label}${i}`} x={xAt(i) - Math.min(28, step * 0.32)} width={Math.min(56, step * 0.64)} y={Math.min(yAt(p.value), zero)} height={Math.max(1, Math.abs(zero - yAt(p.value)))} fill={MAIN} rx={3}>
                <title>{`${p.label}: ${shortNumber(p.value)}`}</title>
              </rect>
            ))
          ) : (
            <>
              <polygon points={`${xAt(0)},${zero} ${line} ${xAt(points.length - 1)},${zero}`} fill={MAIN} fillOpacity={0.12} />
              <polyline fill="none" stroke={MAIN} strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" points={line} />
              {points.map((p, i) => (
                <circle key={`${p.label}${i}`} cx={xAt(i)} cy={yAt(p.value)} r={points.length > 20 ? 2 : 3.5} fill="var(--card, #fff)" stroke={MAIN} strokeWidth={2}>
                  <title>{`${p.label}: ${shortNumber(p.value)}`}</title>
                </circle>
              ))}
            </>
          )}
          {points.map((p, i) =>
            showLabel(i) ? (
              <text key={`x${p.label}${i}`} x={labelX(i)} y={H - 10} fontSize={11} textAnchor={anchor(i)} direction="ltr" fill="currentColor" opacity={0.7}>
                {(labels[i] ?? '').length > 12 ? `${(labels[i] ?? '').slice(0, 11)}…` : labels[i]}
              </text>
            ) : null,
          )}
        </svg>
      </div>
      <figcaption className="muted small">{caption}</figcaption>
    </figure>
  );
}

/** A ring with its legend: the 7 largest slices and "Other". */
function Ring({ points, title }: { points: Point[]; title: string }) {
  const sorted = [...points].filter((p) => p.value > 0).sort((a, b) => b.value - a.value);
  const top = sorted.slice(0, 7);
  const rest = sorted.slice(7).reduce((n, p) => n + p.value, 0);
  const slices = rest > 0 ? [...top, { label: tr('Other'), value: rest }] : top;
  const sum = slices.reduce((n, p) => n + p.value, 0);
  if (sum <= 0) return <p className="muted small">{tr('A pie needs values above zero.')}</p>;
  const R = 80;
  const r = 50;
  let a = -Math.PI / 2;
  const arc = (from: number, to: number) => {
    const p = (ang: number, rad: number) => `${100 + rad * Math.cos(ang)} ${100 + rad * Math.sin(ang)}`;
    const large = to - from > Math.PI ? 1 : 0;
    return `M ${p(from, R)} A ${R} ${R} 0 ${large} 1 ${p(to, R)} L ${p(to, r)} A ${r} ${r} 0 ${large} 0 ${p(from, r)} Z`;
  };
  return (
    <figure className="report-chart">
      <div className="chart-ring">
        <svg viewBox="0 0 200 200" width={200} height={200} role="img" aria-label={title}>
          {slices.length === 1 ? (
            <circle cx={100} cy={100} r={(R + r) / 2} fill="none" stroke={MAIN} strokeWidth={R - r} />
          ) : (
            slices.map((s, i) => {
              const b = a + (s.value / sum) * Math.PI * 2;
              const d = arc(a, b);
              a = b;
              return (
                <path key={`${s.label}${i}`} d={d} fill={PALETTE[i % PALETTE.length]} stroke="var(--card, #fff)" strokeWidth={2}>
                  <title>{`${s.label}: ${shortNumber(s.value)}`}</title>
                </path>
              );
            })
          )}
          <text x={100} y={98} textAnchor="middle" fontSize={18} fontWeight={600} fill="currentColor" direction="ltr">
            {shortNumber(sum)}
          </text>
          <text x={100} y={118} textAnchor="middle" fontSize={11} fill="currentColor" opacity={0.6}>
            {tr('Total')}
          </text>
        </svg>
        <ul className="chart-legend">
          {slices.map((s, i) => (
            <li key={`l${s.label}${i}`}>
              <span className="chart-swatch" style={{ background: PALETTE[i % PALETTE.length] }} />
              <span className="chart-legend-label">{s.label}</span>
              <span className="chart-legend-value" dir="ltr">
                {shortNumber(s.value)} · {Math.round((s.value / sum) * 100)}%
              </span>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="muted small">{title}</figcaption>
    </figure>
  );
}
