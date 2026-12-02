import type { ReactNode } from 'react';

// Small visuals for the new ERP screens (bx): each says its number in words too, so colour is never the only sign.

/** A colour initial for a name (items, customers, suppliers): the same name always gets the same tint. */
export function Initial({ name }: { name: string }) {
  let n = 0;
  for (const ch of name) n = (n * 31 + ch.charCodeAt(0)) % 360;
  return <span className="bx-initial" style={{ ['--hue' as string]: String(n) }} aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>;
}
/** A name with its initial, and a small second line. */
export const Named = ({ name, sub }: { name: string; sub?: ReactNode }) => (
  <span className="bx-named"><Initial name={name} /><span><b>{name}</b>{sub ? <small>{sub}</small> : null}</span></span>
);
/** Stock against its reorder level: the tube fills to on hand; the line inside it is the reorder level, and the note says it in
 *  words (Ben, 2 Dec 2026: the line sat outside the tube). */
export function StockBar({ have, level, label, note }: { have: number; level: number | null; label: string; note?: string }) {
  const max = Math.max(have, (level ?? 0) * 2, 1);
  const tone = have <= 0 ? 'out' : level !== null && have <= level ? 'low' : 'ok';
  return (
    <span className={`bx-stockbar bx-stockbar-${tone}`} title={label}>
      <span className="bx-stockbar-track"><span className="bx-stockbar-fill" style={{ inlineSize: `${Math.min(100, (have / max) * 100)}%` }} />{level !== null ? <span className="bx-stockbar-tick" style={{ insetInlineStart: `${(level / max) * 100}%` }} /> : null}</span>
      {note ? <small className="bx-stockbar-note" aria-hidden="true">{note}</small> : null}
      <span className="bx-sr">{label}</span>
    </span>
  );
}
/** A share of a limit (credit used): turns warn at 70%, bad at 90%. */
export function Meter({ used, of, label }: { used: number; of: number; label: string }) {
  const p = of > 0 ? Math.min(100, Math.round((used / of) * 100)) : 0;
  return <span className={`bx-meter${p >= 90 ? ' bad' : p >= 70 ? ' warn' : ''}`} title={label}><span className="bx-meter-track"><span style={{ inlineSize: `${p}%` }} /></span><small>{p}%</small></span>;
}
/** Money owed split by age (0-30, 31-60, 61-90, 90+ days): one stacked bar, darker when older. */
export function AgeBar({ parts, total, label, notDue }: { parts: number[]; total: number; label: string; /** Not due yet: drawn first, in grey. */ notDue?: number }) {
  return (
    <span className={notDue !== undefined ? 'bx-agebar late' : 'bx-agebar'} title={label}>
      <span className="bx-agebar-track">{notDue && total > 0 ? <span className="nd" style={{ inlineSize: `${(notDue / total) * 100}%` }} /> : null}{parts.map((v, i) => (v > 0 && total > 0 ? <span key={i} className={`a${i}`} style={{ inlineSize: `${(v / total) * 100}%` }} /> : null))}</span>
      <span className="bx-sr">{label}</span>
    </span>
  );
}
/** A row of key figures for a page's band. */
export const Kpis = ({ items }: { items: { label: string; value: ReactNode; tone?: 'bad' | 'warn' | 'ok'; onClick?: () => void }[] }) => (
  <div className="bx-kpis">{items.map((k) => {
    const inner = <><span className="bx-kpi-label">{k.label}</span><b className={k.tone ? `bx-${k.tone}` : undefined}>{k.value}</b></>;
    return k.onClick ? <button key={k.label} type="button" className="bx-kpi" onClick={k.onClick}>{inner}</button> : <div key={k.label} className="bx-kpi">{inner}</div>;
  })}</div>
);

/** Grouped bars per period (sales and cost per month): each bar is labelled with its value in its title, the table below says it in full. */
export function Bars({ labels, series, height = 160 }: { labels: string[]; series: { name: string; values: number[]; tone: 'a' | 'b' | 'c' }[]; height?: number }) {
  const max = Math.max(1, ...series.flatMap((s) => s.values.map((v) => Math.abs(v))));
  const gw = 100 / Math.max(1, labels.length);
  const bw = (gw * 0.7) / Math.max(1, series.length);
  return (
    <figure className="bx-bars">
      <svg viewBox={`0 0 100 ${height / 4}`} preserveAspectRatio="none" role="img" aria-label={series.map((s) => s.name).join(', ')} style={{ blockSize: `${height}px` }}>
        {labels.map((l, i) => series.map((s, j) => { const v = Math.max(0, s.values[i] ?? 0); const hgt = (v / max) * (height / 4 - 2); return <rect key={`${l}${s.name}`} className={`bx-bar-${s.tone}`} x={i * gw + gw * 0.15 + j * bw} y={height / 4 - hgt} width={bw * 0.9} height={hgt}><title>{`${l} · ${s.name}`}</title></rect>; }))}
      </svg>
      <figcaption className="bx-bars-x">{labels.map((l) => <span key={l}>{l}</span>)}</figcaption>
      <p className="bx-legend">{series.map((s) => <span key={s.name}><i className={`bx-bar-k-${s.tone}`} />{s.name}</span>)}</p>
    </figure>
  );
}
/** Horizontal bars with the value and the share of the total (sales by customer, stock value by item). */
export function ShareBars({ rows, fmt }: { rows: { k: string; label: ReactNode; value: number; onClick?: () => void }[]; fmt: (n: number) => string }) {
  const total = rows.reduce((s, r) => s + r.value, 0) || 1;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="bx-sharebars">{rows.map((r) => (
      <div key={r.k} className="bx-sharebar" onClick={r.onClick} onKeyDown={undefined} role={r.onClick ? 'link' : undefined}>
        <span className="bx-sharebar-l">{r.label}</span>
        <span className="bx-sharebar-t"><span style={{ inlineSize: `${(r.value / max) * 100}%` }} /></span>
        <b className="bx-num">{fmt(r.value)}</b><span className="bx-muted bx-num">{Math.round((r.value / total) * 100)}%</span>
      </div>
    ))}</div>
  );
}
/** A tiny line of the last months, for a report card. */
export function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const max = Math.max(...values), min = Math.min(...values, 0);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${30 - ((v - min) / (max - min || 1)) * 28}`).join(' ');
  return <svg className="bx-spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><polyline points={pts} /></svg>;
}
