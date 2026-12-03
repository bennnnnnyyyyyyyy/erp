import { type ReactNode, useEffect } from 'react';
import { Icon } from '../../icons';
import { type Go, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { useT } from '../../words';
import { useW } from '../kit';
import { markRun, type Rep } from './calc';
import { XW } from './words';

// Small parts shared by the reports section's new versions (E, F, G): the page head, a change marker, a waterfall and a trend line.

/** Notes that the report was opened now (the library's "last run"). */
export function useRun(id: string | undefined) {
  useEffect(() => { if (id) markRun(id); }, [id]);
}

/** The page head of a report: where you are, the title, a line under it and the actions. */
export function ReportHead({ rep, go, kicker, sub, actions, screen = 'bxreport' }: { rep: Rep; go: Go; kicker: string; sub?: ReactNode; actions?: ReactNode; screen?: string }) {
  const { t } = useT();
  return (
    <header className="xr-head">
      <div data-part={`${screen}.title`}>
        <Crumbs go={go} items={[{ label: t('reports'), to: '/bx/reports' }, { label: t(rep.title) }]} />
        <p className="bx-kicker">{kicker}</p>
        <h1 className="bx-h1">{t(rep.title)}</h1>
        {sub ? <p className="bx-muted xr-sub">{sub}</p> : null}
      </div>
      <div className="xr-head-act" data-part={`${screen}.actions`}>
        {actions}
        <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
      </div>
    </header>
  );
}

/** A report id that does not exist: say so and offer the way back. */
export function NoReport({ go }: { go: Go }) {
  const { t } = useW(XW);
  return (
    <div className="bx-page">
      <h1 className="bx-h1">{t('noReport')}</h1>
      <p className="bx-muted">{t('noReportBody')}</p>
      <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/reports')}>{t('backToReports')}</button>
    </div>
  );
}

/** A change in per cent with an arrow and a word, so colour is never the only sign. `upIsGood` false for costs. */
export function Delta({ pct, upIsGood = true, plain = false }: { pct: number | null; upIsGood?: boolean; plain?: boolean }) {
  const { t } = useW(XW);
  if (pct === null) return <span className="xr-delta xr-flat" title={t('noCompare')}>— <span className="bx-sr">{t('noCompare')}</span></span>;
  if (pct === 0) return <span className="xr-delta xr-flat">= 0% <span className={plain ? 'bx-sr' : 'xr-delta-w'}>{t('same')}</span></span>;
  const good = pct > 0 === upIsGood;
  return (
    <span className={`xr-delta ${good ? 'xr-up' : 'xr-down'}`}>
      <span aria-hidden="true">{pct > 0 ? '▲' : '▼'}</span> {Math.abs(pct)}% <span className={plain ? 'bx-sr' : 'xr-delta-w'}>{pct > 0 ? t('up') : t('down')}</span>
    </span>
  );
}

/** `full`: a name that may be long (a customer, an item). Under its bar it is then cut to two short lines ending in "…"; the whole
 *  name stays in the bar's hover text and in the report's table (tester #29, 3 Dec 2026: long names ran into each other). */
export type Step = { k: string; label: string; value: number; total?: boolean; full?: string };
/** A waterfall drawn in SVG: each step starts where the one before ended; totals stand on zero. Rises in green with +, falls in
 *  berry with −, totals in ink. Right to left in Arabic. */
export function Waterfall({ steps, ar, label }: { steps: Step[]; ar: boolean; label: string }) {
  const { t } = useW(XW);
  const W = 84, top = 22;
  let run = 0;
  const bars = steps.map((s) => {
    const from = s.total ? 0 : run;
    const to = s.total ? s.value : run + s.value;
    run = to;
    return { ...s, from, to };
  });
  const lo = Math.min(0, ...bars.map((b) => Math.min(b.from, b.to)));
  const hi = Math.max(1, ...bars.map((b) => Math.max(b.from, b.to)));
  // A bar that ends below zero carries its amount under it, so the chart needs room there (tester, 3 Dec 2026: minus signs were lost).
  const bottom = lo < 0 ? 58 : 40, H = lo < 0 ? 238 : 220;
  const y = (v: number) => top + ((hi - v) / (hi - lo || 1)) * (H - top - bottom);
  const n = bars.length;
  const x = (i: number) => (ar ? n - 1 - i : i) * W;
  // A long label wraps onto two lines at the space nearest its middle; it is never cut (erp-master, 2 Dec 2026).
  const lines = (s: string): string[] => {
    if (s.length <= 12 || !s.includes(' ')) return [s];
    const mid = s.length / 2;
    let best = -1;
    for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    return [s.slice(0, best), s.slice(best + 1)];
  };
  // A long name: at most two lines of 12 characters, the rest cut with "…".
  const clip = (s: string): string[] => {
    const max = 12, out: string[] = [];
    for (const word of s.split(/\s+/).filter(Boolean)) {
      const last = out[out.length - 1];
      if (last !== undefined && `${last} ${word}`.length <= max) out[out.length - 1] = `${last} ${word}`;
      else out.push(word);
    }
    const two = out.slice(0, 2).map((l) => (l.length > max ? `${l.slice(0, max - 1)}…` : l));
    if (out.length > 2 && two[1] && !two[1].endsWith('…')) two[1] = `${two[1].length >= max ? two[1].slice(0, max - 1) : two[1]}…`;
    return two;
  };
  const amt = (v: number) => (Math.round(v / 100) || 0).toLocaleString('en-US');
  return (
    <div className="xr-wf-wrap">
      <svg className="xr-wf" viewBox={`0 0 ${n * W} ${H}`} style={{ minInlineSize: `${n * 64}px`, maxInlineSize: `${n * 110}px` }} role="img" aria-label={label}>
        <line x1={0} x2={n * W} y1={y(0)} y2={y(0)} className="xr-wf-zero" />
        {bars.map((b, i) => {
          const y1 = y(Math.max(b.from, b.to)), h = Math.max(1, Math.abs(y(b.from) - y(b.to)));
          const kind = b.total ? 'total' : b.value >= 0 ? 'rise' : 'fall';
          // Totals show a minus when below zero; changes show + or −. A bar ending below zero has its amount under it.
          const sign = b.total ? (b.value < 0 ? '−' : '') : b.value >= 0 ? '+' : '−';
          const below = Math.min(b.from, b.to) < 0 && (b.total ? b.value < 0 : b.to < 0 && b.value < 0);
          const ty = below ? y(Math.min(b.from, b.to)) + 14 : y1 - 6;
          return (
            <g key={b.k}>
              <title>{`${b.full ?? b.label}: ${sign}${whole(Math.abs(b.value))}`}</title>
              <rect x={x(i) + 12} y={y1} width={W - 24} height={h} className={`xr-wf-${kind}`} rx={2} />
              {i < n - 1 ? <line className="xr-wf-link" x1={ar ? x(i) + 12 : x(i) + W - 12} x2={ar ? x(i) - 12 : x(i) + W + 12} y1={y(b.to)} y2={y(b.to)} /> : null}
              <text x={x(i) + W / 2} y={ty} textAnchor="middle" className="xr-wf-val">{sign}{amt(Math.abs(b.value))}</text>
              <text x={x(i) + W / 2} y={H - 24} textAnchor="middle" className={`xr-wf-lab${b.total ? ' xr-wf-lab-t' : ''}`}>{(b.full ? clip(b.full) : lines(b.label)).map((l, j) => <tspan key={l} x={x(i) + W / 2} dy={j ? 13 : 0}>{l}</tspan>)}</text>
            </g>
          );
        })}
      </svg>
      <p className="bx-legend xr-wf-key"><span><i className="xr-k-rise" />+ {t('wfRise')}</span><span><i className="xr-k-fall" />− {t('wfFall')}</span><span><i className="xr-k-total" />{t('wfTotal')}</span></p>
    </div>
  );
}

/** A line with an area under it and a dot per point, for the dashboard's focus chart. Right to left in Arabic. */
export function Trend({ values, labels, ar, label, fmt = whole }: { values: number[]; labels: string[]; ar: boolean; label: string; fmt?: (n: number) => string }) {
  if (values.length < 2) return <p className="bx-muted bx-small">{label}</p>;
  const W = 600, H = 180, pad = 22;
  const hi = Math.max(1, ...values), lo = Math.min(0, ...values);
  const px = (i: number) => { const p = pad + (i / (values.length - 1)) * (W - pad * 2); return ar ? W - p : p; };
  const py = (v: number) => pad + ((hi - v) / (hi - lo || 1)) * (H - pad * 2);
  const pts = values.map((v, i) => `${px(i)},${py(v)}`).join(' ');
  const area = `${px(0)},${py(lo)} ${pts} ${px(values.length - 1)},${py(lo)}`;
  return (
    <figure className="xr-trend">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        <line x1={pad} x2={W - pad} y1={py(0)} y2={py(0)} className="xr-wf-zero" />
        <polygon points={area} className="xr-trend-area" />
        <polyline points={pts} className="xr-trend-line" />
        {values.map((v, i) => <g key={labels[i] ?? i}><circle cx={px(i)} cy={py(v)} r={4} className="xr-trend-dot" /><title>{`${labels[i] ?? ''}: ${fmt(v)}`}</title></g>)}
      </svg>
      <figcaption className="xr-trend-x">{labels.map((l, i) => <span key={`${l}${i}`}>{l}</span>)}</figcaption>
    </figure>
  );
}
