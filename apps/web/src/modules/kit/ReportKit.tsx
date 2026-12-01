import { useState, type ComponentType, type ReactNode } from 'react';
import { formatMoney } from '@erp/shared';
import { Loading } from '../../components/Loading';
import { demoMode } from '../../lib/demo';
import { formatDay } from '../../lib/format';
import { tr, trf } from '../../lib/i18n';
import { useLabChoice } from '../../lib/labChoice';
import { useLoad } from '../../lib/useLoad';
import { useSession } from '../../session';
import type { Col } from './ListKit';
import '../sales/pagekit.css';
import './kit.css';

// The report kit (every page in 5+ versions, 1 Dec 2026): one set of versions for every report page (profit and loss, balance sheet,
// money owed, sales by product, stock value, forecasts…). Each page gives its config (modules/kit/pagesReports.ts).
//   A  Dynamics report: period presets, a strip of key figures, the rows in folding groups.
//   B  Read first: what the figures say in plain sentences, then the rows.
//   C  Chart first: one bar per row (full names, ink bars), the table folded under it.
//   D  Shares: each row's share of the total, largest first, with a running share.
//   E  Paper report: the report as it would print.

export type Period = 'month' | 'last' | 'quarter' | 'year';
export type ReportRow = { id: string; label: string; group?: string; value: number; [k: string]: unknown };
export type ReportCfg = {
  key: string;
  section: string;
  title: string;
  load: (p: { from: string; to: string }) => Promise<ReportRow[]>;
  sample: ReportRow[];
  /** What the main value is ("Amount", "Quantity") and whether it is money. */
  valueLabel: string;
  money?: boolean;
  /** More columns besides the label and the main value. */
  cols?: Col<ReportRow>[];
  /** Key figures for the strip, from all rows. */
  figures: (rows: ReportRow[]) => { label: string; value: number; money?: boolean; tone?: 'good' | 'bad' }[];
  /** Plain sentences for version B. */
  sentences: (rows: ReportRow[], fmt: (v: number) => string) => string[];
  /** No period (a position at today, such as a balance sheet or money owed). */
  asAtToday?: boolean;
};

const VERSIONS = ['A', 'B', 'C', 'D', 'E'] as const;
const pad = (n: number) => String(n).padStart(2, '0');
function range(p: Period): { from: string; to: string } {
  const d = new Date();
  const y = d.getFullYear(); const m = d.getMonth() + 1;
  const today = `${y}-${pad(m)}-${pad(d.getDate())}`;
  if (p === 'month') return { from: `${y}-${pad(m)}-01`, to: today };
  if (p === 'last') { const yy = m === 1 ? y - 1 : y; const mm = m === 1 ? 12 : m - 1; return { from: `${yy}-${pad(mm)}-01`, to: `${yy}-${pad(mm)}-${pad(new Date(yy, mm, 0).getDate())}` }; }
  if (p === 'quarter') return { from: `${y}-${pad(Math.floor((m - 1) / 3) * 3 + 1)}-01`, to: today };
  return { from: `${y}-01-01`, to: today };
}

export function reportScreen(cfg: ReportCfg): ComponentType {
  const Screen = () => <ReportKit cfg={cfg} />;
  Screen.displayName = `Report(${cfg.key})`;
  return Screen;
}

export function ReportKit({ cfg }: { cfg: ReportCfg }) {
  const version = useLabChoice(cfg.key, VERSIONS, 'A');
  const session = useSession();
  const org = session.org ?? null;
  const [period, setPeriod] = useState<Period>('month');
  const r = range(period);
  const data = useLoad(async () => {
    try {
      const rows = await cfg.load(r);
      return demoMode && rows.length === 0 ? { rows: cfg.sample, sample: true } : { rows, sample: false };
    } catch (e) { if (demoMode) return { rows: cfg.sample, sample: true }; throw e; }
  });
  const part = (p: string) => ({ 'data-part': `${cfg.key}.${p}` });
  const cur = org?.defaultCurrency ?? 'EGP';
  const fmt = (v: number, money = cfg.money) => (money ? formatMoney({ amountMinor: v, currency: cur }) : v.toLocaleString(document.documentElement.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB'));
  const show = (c: Col<ReportRow>, row: ReportRow) => {
    const v = c.get(row);
    if (v === null || v === undefined || v === '') return '';
    if (c.kind === 'money') return formatMoney({ amountMinor: Number(v), currency: cur });
    if (c.kind === 'date') return formatDay(String(v), org);
    if (c.kind === 'num') return Number(v).toLocaleString();
    return tr(String(v));
  };
  const head = (
    <div className="pk-head" {...part('title')}>
      <div><p className="pk-kind">{tr(cfg.section)}</p><h1>{tr(cfg.title)}</h1>
        <p className="pk-muted">{cfg.asAtToday ? trf('As at {date}', { date: formatDay(r.to, org) }) : trf('{from} to {to}', { from: formatDay(r.from, org), to: formatDay(r.to, org) })}</p></div>
    </div>
  );
  const bar = (
    <div className="pk-bar" role="toolbar" aria-label={tr('Filters')} {...part('period')}>
      {cfg.asAtToday ? null : (['month', 'last', 'quarter', 'year'] as const).map((p) => (
        <button key={p} type="button" className="tb-chip" aria-pressed={period === p} onClick={() => { setPeriod(p); setTimeout(() => data.reload(), 0); }}>
          {tr(p === 'month' ? 'This month' : p === 'last' ? 'Last month' : p === 'quarter' ? 'This quarter' : 'This year')}
        </button>
      ))}
      <span className="pk-bar-gap" />
      <button type="button" className="pk-act" onClick={() => window.print()}>{tr('Print')}</button>
    </div>
  );
  if (!data.data) return <section className="page pk pk-wide">{head}<Loading error={data.error} /></section>;
  const rows = data.data.rows;
  const total = rows.reduce((s, x) => s + x.value, 0);
  const figures = cfg.figures(rows);
  const strip = (
    <div className="pk-strip" {...part('figures')}>
      {figures.map((f) => <div key={f.label}><span>{tr(f.label)}</span><strong className={f.tone === 'bad' ? 'kit-bad' : f.tone === 'good' ? 'kit-good' : undefined}><bdi>{fmt(f.value, f.money ?? cfg.money)}</bdi></strong></div>)}
    </div>
  );
  const sampleNote = data.data.sample ? <p className="pk-muted kit-sample" {...part('sample')}>{tr('Sample rows (demo).')}</p> : null;
  const groups = [...new Set(rows.map((x) => x.group ?? ''))];
  const table = (list: ReportRow[]) => (
    <table className="pk-table">
      <thead><tr><th scope="col">{tr('Name')}</th>{(cfg.cols ?? []).map((c) => <th key={c.key} scope="col" className={c.kind === 'money' || c.kind === 'num' ? 'pk-num' : undefined}>{tr(c.label)}</th>)}<th scope="col" className="pk-num">{tr(cfg.valueLabel)}</th></tr></thead>
      <tbody>{list.map((x) => <tr key={x.id} className="kit-line"><td>{tr(x.label)}</td>{(cfg.cols ?? []).map((c) => <td key={c.key} className={c.kind === 'money' || c.kind === 'num' ? 'pk-num' : undefined}><bdi>{show(c, x)}</bdi></td>)}<td className="pk-num"><bdi>{fmt(x.value)}</bdi></td></tr>)}</tbody>
    </table>
  );
  const max = Math.max(1, ...rows.map((x) => Math.abs(x.value)));
  let body: ReactNode;
  if (version === 'B') {
    body = (
      <>
        <div className="rp-read kit-read" {...part('read')}>{cfg.sentences(rows, (v) => fmt(v)).map((t) => <p key={t}>{t}</p>)}</div>
        <div className="pk-table-wrap" {...part('table')}>{table(rows)}</div>
      </>
    );
  } else if (version === 'C') {
    body = (
      <>
        <div className="tb-bars-kind kit-chart" {...part('chart')}>
          <ul>
            {[...rows].sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).map((x) => (
              <li key={x.id}><div className="tb-bar-row kit-line"><span className="tb-bar-name">{tr(x.label)}</span><span className="tb-bar-track" aria-hidden="true"><span className="tb-bar" style={{ inlineSize: `${Math.max(1, (Math.abs(x.value) / max) * 100)}%` }} /></span><span className="tb-bar-v pk-num"><bdi>{fmt(x.value)}</bdi></span></div></li>
            ))}
          </ul>
        </div>
        <details className="pk-fold" {...part('table')}><summary>{tr('The table')}</summary><div className="pk-table-wrap">{table(rows)}</div></details>
      </>
    );
  } else if (version === 'D') {
    let run = 0;
    const absTotal = rows.reduce((s, x) => s + Math.abs(x.value), 0) || 1;
    body = (
      <div className="pk-table-wrap" {...part('shares')}>
        <table className="pk-table">
          <thead><tr><th scope="col">{tr('Name')}</th><th scope="col" className="pk-num">{tr(cfg.valueLabel)}</th><th scope="col" className="pk-num">{tr('Share')}</th><th scope="col" className="pk-num">{tr('Running share')}</th></tr></thead>
          <tbody>
            {[...rows].sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).map((x) => {
              const share = (Math.abs(x.value) / absTotal) * 100;
              run += share;
              return <tr key={x.id} className="kit-line"><td>{tr(x.label)}</td><td className="pk-num"><bdi>{fmt(x.value)}</bdi></td><td className="pk-num">{share.toFixed(1)}%</td><td className="pk-num">{Math.min(100, run).toFixed(1)}%</td></tr>;
            })}
          </tbody>
        </table>
      </div>
    );
  } else if (version === 'E') {
    body = (
      <article className="kit-paper" {...part('paper')}>
        <header className="kit-paper-head"><div><p className="kit-paper-kind">{tr(cfg.section)}</p><p className="kit-paper-title">{tr(cfg.title)}</p></div><p>{cfg.asAtToday ? formatDay(r.to, org) : `${formatDay(r.from, org)} – ${formatDay(r.to, org)}`}</p></header>
        <div className="pk-table-wrap">{table(rows)}</div>
        <dl className="kit-totals">{figures.map((f) => <div key={f.label}><dt>{tr(f.label)}</dt><dd><bdi>{fmt(f.value, f.money ?? cfg.money)}</bdi></dd></div>)}</dl>
      </article>
    );
  } else {
    body = (
      <>
        {strip}
        <div {...part('groups')}>
          {groups.map((g) => {
            const list = rows.filter((x) => (x.group ?? '') === g);
            return (
              <details key={g || 'all'} className="pk-fold rp-group" open>
                <summary><span>{g ? tr(g) : tr(cfg.title)}</span><span className="pk-muted"><bdi>{fmt(list.reduce((s, x) => s + x.value, 0))}</bdi></span></summary>
                <div className="pk-table-wrap">{table(list)}</div>
              </details>
            );
          })}
        </div>
      </>
    );
  }
  return (
    <section className={`page pk pk-wide kit kit-report kit-${version.toLowerCase()}`}>
      {head}
      {version === 'E' ? null : bar}
      {sampleNote}
      {version === 'B' || version === 'C' || version === 'D' ? <p className="pk-muted">{trf('Total: {total}', { total: fmt(total) })}</p> : null}
      {body}
    </section>
  );
}

export const REPORT_PARTS = ['title', 'period', 'figures', 'sample', 'groups', 'read', 'table', 'chart', 'shares', 'paper'] as const;
