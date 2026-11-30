import { useState, type ComponentType, type ReactNode } from 'react';
import { formatMoney } from '@erp/shared';
import { Loading } from '../../components/Loading';
import { demoMode } from '../../lib/demo';
import { formatDay } from '../../lib/format';
import { tr } from '../../lib/i18n';
import { useLabChoice } from '../../lib/labChoice';
import { Link, useParam } from '../../lib/router';
import { useLoad } from '../../lib/useLoad';
import { useSession } from '../../session';
import type { Col, Tone } from './ListKit';
import '../sales/pagekit.css';
import './kit.css';

// The document kit (every page in 5+ versions, 1 Dec 2026): one set of versions for every page that shows one record or document
// (an invoice, a purchase order, a request, a payment, an item, an account…). Each page gives its config (modules/kit/pages*.ts).
//   A  Dynamics document: the general fields, the lines, the totals, a details pane with the key figures.
//   B  Paper: the document as it would print, header left and right, lines, totals at the foot.
//   C  Next step first: where it stands (a path of steps) and the next thing to do, then the rest folded.
//   D  Timeline: what happened to it, newest first, beside a short summary.
//   E  Tabs: a fixed header with the key figures, then General, Lines and History as tabs.

type Rec = Record<string, unknown>;
export type DocCfg<D, L = Rec> = {
  key: string;
  section: string;
  /** What it is ("Sales invoice"). */
  kind: string;
  load: (id: string) => Promise<D>;
  /** The record shown in the sample build when its server does not hold this page's data. */
  sample: D;
  title: (d: D) => string;
  sub?: (d: D) => string;
  back: { to: string; label: string };
  fields: Col<D>[];
  /** The few figures that matter most (details pane, fixed header). */
  key3?: Col<D>[];
  lines?: { label: string; get: (d: D) => L[]; name: (l: L) => string; cols: Col<L>[] };
  state?: { get: (d: D) => string; label: Record<string, string>; tone?: Record<string, Tone>; path?: string[] };
  history?: (d: D) => { at: string; text: string }[];
  next?: (d: D) => { label: string; to?: string; hint?: string } | null;
};

const VERSIONS = ['A', 'B', 'C', 'D', 'E'] as const;

/** A document page from its config: the component the page list shows in the new UI. */
export function docScreen<D, L = Rec>(cfg: DocCfg<D, L>): ComponentType {
  const Screen = () => <DocKit cfg={cfg as unknown as DocCfg<Rec, Rec>} />;
  Screen.displayName = `Doc(${cfg.key})`;
  return Screen;
}

export function DocKit({ cfg }: { cfg: DocCfg<Rec, Rec> }) {
  const version = useLabChoice(cfg.key, VERSIONS, 'A');
  const id = useParam('id');
  const session = useSession();
  const org = session.org ?? null;
  const [tab, setTab] = useState<'general' | 'lines' | 'history'>('general');
  const data = useLoad(async () => {
    try { return { d: await cfg.load(id), sample: false }; } catch (e) { if (demoMode) return { d: cfg.sample, sample: true }; throw e; }
  });
  const part = (p: string) => ({ 'data-part': `${cfg.key}.${p}` });
  const show = <R,>(c: Col<R>, r: R): string => {
    const v = c.get(r);
    if (v === null || v === undefined || v === '') return '';
    if (c.kind === 'money') return formatMoney({ amountMinor: Number(v), currency: c.currency?.(r) ?? org?.defaultCurrency ?? 'EGP' });
    if (c.kind === 'date') return formatDay(String(v), org);
    if (c.kind === 'num') return Number(v).toLocaleString(document.documentElement.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB');
    return tr(String(v));
  };
  const back = <Link to={cfg.back.to} className="kit-back" {...part('back')}>← {tr(cfg.back.label)}</Link>;
  if (!data.data) return <section className="page pk pk-wide">{back}<Loading error={data.error} /></section>;
  const d = data.data.d;
  const st = cfg.state?.get(d) ?? '';
  const pill = cfg.state ? <span className={`kit-pill ${cfg.state.tone?.[st] ?? 'plain'}`}>{tr(cfg.state.label[st] ?? st)}</span> : null;
  const next = cfg.next?.(d) ?? null;
  const lines = cfg.lines ? cfg.lines.get(d) : [];
  const history = cfg.history?.(d) ?? [];
  const key3 = cfg.key3 ?? cfg.fields.filter((f) => f.kind === 'money').slice(0, 3);
  const head = (
    <div className="pk-head kit-doc-head" {...part('title')}>
      <div><p className="pk-kind">{tr(cfg.kind)}</p><h1>{cfg.title(d)} {pill}</h1>{cfg.sub ? <p className="pk-muted">{cfg.sub(d)}</p> : null}</div>
    </div>
  );
  const actions = (
    <div className="pk-bar" role="toolbar" aria-label={tr('Actions')} {...part('actions')}>
      {next ? (next.to ? <Link to={next.to} className="pk-act pk-act-main">{tr(next.label)}</Link> : <button type="button" className="pk-act pk-act-main" disabled title={next.hint ? tr(next.hint) : undefined}>{tr(next.label)}</button>) : null}
      <button type="button" className="pk-act" onClick={() => window.print()}>{tr('Print')}</button>
      <button type="button" className="pk-act" onClick={() => data.reload()}>↻ {tr('Refresh')}</button>
    </div>
  );
  const sampleNote = data.data.sample ? <p className="pk-muted kit-sample" {...part('sample')}>{tr('Sample rows (demo).')}</p> : null;
  const fieldsGrid = (
    <dl className="kit-fields" {...part('fields')}>
      {cfg.fields.map((f) => <div key={f.key} className="kit-field"><dt>{tr(f.label)}</dt><dd><bdi>{show(f, d) || '—'}</bdi></dd></div>)}
    </dl>
  );
  const linesTable = cfg.lines ? (
    <div className="pk-table-wrap" {...part('lines')}>
      <table className="pk-table">
        <thead><tr><th scope="col">{tr(cfg.lines.label)}</th>{cfg.lines.cols.map((c) => <th key={c.key} scope="col" className={c.kind === 'money' || c.kind === 'num' ? 'pk-num' : undefined}>{tr(c.label)}</th>)}</tr></thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={String(l.id ?? i)} className="kit-line"><td>{cfg.lines?.name(l)}</td>{cfg.lines?.cols.map((c) => <td key={c.key} className={c.kind === 'money' || c.kind === 'num' ? 'pk-num' : undefined}><bdi>{show(c, l)}</bdi></td>)}</tr>
          ))}
          {lines.length === 0 ? <tr><td colSpan={1 + (cfg.lines?.cols.length ?? 0)} className="pk-empty">{tr('No lines.')}</td></tr> : null}
        </tbody>
      </table>
    </div>
  ) : null;
  const totals = key3.length ? (
    <dl className="kit-totals" {...part('totals')}>{key3.map((f) => <div key={f.key}><dt>{tr(f.label)}</dt><dd><bdi>{show(f, d) || '—'}</bdi></dd></div>)}</dl>
  ) : null;
  const timeline = (
    <ol className="kit-timeline" {...part('history')}>
      {history.map((h, i) => <li key={`${h.at}-${i}`} className="kit-block"><span className="pk-muted">{formatDay(h.at.slice(0, 10), org)}</span><span>{tr(h.text)}</span></li>)}
      {history.length === 0 ? <li className="kit-block pk-muted">{tr('Nothing has happened to it yet.')}</li> : null}
    </ol>
  );

  let body: ReactNode;
  if (version === 'B') {
    body = (
      <article className="kit-paper" {...part('paper')}>
        <header className="kit-paper-head">
          <div><p className="kit-paper-kind">{tr(cfg.kind)}</p><p className="kit-paper-title">{cfg.title(d)}</p>{cfg.sub ? <p>{cfg.sub(d)}</p> : null}</div>
          <dl>{cfg.fields.slice(0, 4).map((f) => <div key={f.key} className="kit-field"><dt>{tr(f.label)}</dt><dd><bdi>{show(f, d) || '—'}</bdi></dd></div>)}</dl>
        </header>
        {linesTable}
        {totals}
        {cfg.fields.length > 4 ? <dl className="kit-fields kit-paper-more">{cfg.fields.slice(4).map((f) => <div key={f.key} className="kit-field"><dt>{tr(f.label)}</dt><dd><bdi>{show(f, d) || '—'}</bdi></dd></div>)}</dl> : null}
      </article>
    );
  } else if (version === 'C') {
    const path = cfg.state?.path ?? [];
    const at = path.indexOf(st);
    body = (
      <>
        {path.length ? (
          <ol className="pk-steps kit-path" {...part('path')}>
            {path.map((p, i) => <li key={p} className={i < at ? 'done' : i === at ? 'current' : ''}>{tr(cfg.state?.label[p] ?? p)}</li>)}
          </ol>
        ) : null}
        <section className="kit-next" {...part('next')}>
          <p className="kit-next-q">{next ? tr(next.label) : tr('Nothing to do now.')}</p>
          {next?.hint ? <p className="pk-muted">{tr(next.hint)}</p> : null}
          {next?.to ? <Link to={next.to} className="pk-act pk-act-main">{tr(next.label)}</Link> : null}
        </section>
        {totals}
        <details className="pk-fold"><summary>{tr('Details')}</summary>{fieldsGrid}</details>
        {linesTable ? <details className="pk-fold"><summary>{tr(cfg.lines?.label ?? 'Lines')} ({lines.length})</summary>{linesTable}</details> : null}
      </>
    );
  } else if (version === 'D') {
    body = (
      <div className="kit-with-details">
        <section><h2 className="pk-h2">{tr('What happened')}</h2>{timeline}</section>
        <aside className="kit-details" {...part('details')}>
          {pill}
          {totals}
          <dl>{cfg.fields.slice(0, 5).map((f) => <div key={f.key}><dt>{tr(f.label)}</dt><dd><bdi>{show(f, d) || '—'}</bdi></dd></div>)}</dl>
        </aside>
      </div>
    );
  } else if (version === 'E') {
    body = (
      <>
        <div className="kit-sticky" {...part('header')}>{totals}</div>
        <div className="kit-tabs" role="tablist" aria-label={tr('Sections')} {...part('tabs')}>
          {(['general', ...(cfg.lines ? ['lines'] : []), 'history'] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t as typeof tab)}>
              {t === 'general' ? tr('General') : t === 'lines' ? tr(cfg.lines?.label ?? 'Lines') : tr('History')}
            </button>
          ))}
        </div>
        {tab === 'general' ? fieldsGrid : tab === 'lines' ? linesTable : timeline}
      </>
    );
  } else {
    body = (
      <div className="kit-with-details">
        <div>
          <h2 className="pk-h2">{tr('General')}</h2>
          {fieldsGrid}
          {linesTable ? <><h2 className="pk-h2">{tr(cfg.lines?.label ?? 'Lines')}</h2>{linesTable}</> : null}
        </div>
        <aside className="kit-details" {...part('details')}>
          {pill}
          {totals}
          {history.length ? <><p className="pk-label">{tr('Last change')}</p><p>{tr(history[0]?.text ?? '')}</p></> : null}
        </aside>
      </div>
    );
  }
  return (
    <section className={`page pk pk-wide kit kit-doc kit-${version.toLowerCase()}`}>
      {back}
      {head}
      {actions}
      {sampleNote}
      {body}
    </section>
  );
}

/** The part names of every document screen (lab2/kitScreens.ts lists them). */
export const DOC_PARTS = ['back', 'title', 'actions', 'sample', 'fields', 'lines', 'totals', 'history', 'paper', 'path', 'next', 'details', 'header', 'tabs'] as const;
