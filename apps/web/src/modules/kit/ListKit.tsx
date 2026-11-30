import { useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { formatMoney } from '@erp/shared';
import { Loading } from '../../components/Loading';
import { demoMode } from '../../lib/demo';
import { formatDay } from '../../lib/format';
import { tr, trf } from '../../lib/i18n';
import { useLabChoice } from '../../lib/labChoice';
import { Link, navigate } from '../../lib/router';
import { useLoad } from '../../lib/useLoad';
import { useSession } from '../../session';
import '../sales/pagekit.css';
import './kit.css';

// The list kit (Ben via erp-master, 30 Nov 2026: "every page of the app gets at least 5 versions"). One set of versions for every
// list page; each page gives its own title, data, columns and states (modules/kit/pages*.ts) and becomes its own Lab 2 screen.
//   A  Dynamics list: filter tabs by state, a table, a details pane for the row you click.
//   B  List and details side by side: a short list on one side, the whole record on the other.
//   C  Grouped: one section per state (or group), compact rows.
//   D  Cards: each row a small card with its main figures.
//   E  Dense grid: a filter box on every column, sort by any column, a totals line.
// In the sample build, a page whose data the sample server does not hold shows its own sample rows, marked "Sample rows".

/** Marks a text for translation where it is written (page configs); it is translated where it is shown. The kit test checks them. */
export const T = (en: string) => en;

export type Tone = 'good' | 'bad' | 'watch' | 'plain';
export type Col<R> = { key: string; label: string; get: (r: R) => string | number | null | undefined; kind?: 'text' | 'money' | 'date' | 'num' | 'code'; currency?: (r: R) => string };
export type ListCfg<R> = {
  /** The Lab 2 screen key (lab2/kitScreens.ts). */
  key: string;
  section: string;
  title: string;
  load: () => Promise<R[]>;
  /** Rows shown in the sample build when its server has none for this page. */
  sample: R[];
  id: (r: R) => string;
  open?: (r: R) => string;
  name: (r: R) => string;
  /** The first column's heading ("Invoice", "Customer"); "Name" when not given. */
  nameLabel?: string;
  sub?: (r: R) => string;
  cols: Col<R>[];
  state?: { get: (r: R) => string; label: Record<string, string>; tone?: Record<string, Tone> };
  /** Groups for version C when there is no state (e.g. a city or a kind). */
  group?: (r: R) => string;
  newTo?: string;
  newLabel?: string;
};

type Row = Record<string, unknown>;
const VERSIONS = ['A', 'B', 'C', 'D', 'E'] as const;

/** A list page from its config: the component the page list (registry) shows in the new UI. */
export function listScreen<R>(cfg: ListCfg<R>): ComponentType {
  const Screen = () => <ListKit cfg={cfg as unknown as ListCfg<Row>} />;
  Screen.displayName = `List(${cfg.key})`;
  return Screen;
}

function useRows(cfg: ListCfg<Row>) {
  return useLoad(async () => {
    try {
      const r = await cfg.load();
      const rows = Array.isArray(r) ? r : [];
      return demoMode && rows.length === 0 && cfg.sample.length ? { rows: cfg.sample, sample: true } : { rows, sample: false };
    } catch (e) {
      if (demoMode) return { rows: cfg.sample, sample: true };
      throw e;
    }
  });
}

export function ListKit({ cfg }: { cfg: ListCfg<Row> }) {
  const version = useLabChoice(cfg.key, VERSIONS, 'A');
  const session = useSession();
  const data = useRows(cfg);
  const [q, setQ] = useState('');
  const [st, setSt] = useState('all');
  const [sel, setSel] = useState<string | null>(null);
  const part = (id: string) => ({ 'data-part': `${cfg.key}.${id}` });
  const org = session.org ?? null;
  const show = (c: Col<Row>, r: Row): string => {
    const v = c.get(r);
    if (v === null || v === undefined || v === '') return '';
    if (c.kind === 'money') return formatMoney({ amountMinor: Number(v), currency: c.currency?.(r) ?? org?.defaultCurrency ?? 'EGP' });
    if (c.kind === 'date') return formatDay(String(v), org);
    if (c.kind === 'num') return Number(v).toLocaleString(document.documentElement.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB');
    return tr(String(v));
  };
  const all = data.data?.rows ?? [];
  const states = cfg.state ? [...new Set(all.map((r) => cfg.state?.get(r) ?? ''))] : [];
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return all.filter((r) => (st === 'all' || cfg.state?.get(r) === st)
      && (!s || [cfg.name(r), cfg.sub?.(r) ?? '', ...cfg.cols.map((c) => String(c.get(r) ?? ''))].some((x) => x.toLowerCase().includes(s))));
  }, [all, q, st, cfg]);
  const selected = rows.find((r) => cfg.id(r) === sel) ?? null;
  const openRow = (r: Row) => { const to = cfg.open?.(r); if (to) navigate(to); };
  const pill = (r: Row) => {
    if (!cfg.state) return null;
    const s = cfg.state.get(r);
    return <span className={`kit-pill ${cfg.state.tone?.[s] ?? 'plain'}`}>{tr(cfg.state.label[s] ?? s)}</span>;
  };

  const head = (
    <div className="pk-head" {...part('title')}>
      <div><p className="pk-kind">{tr(cfg.section)}</p><h1>{tr(cfg.title)} <span className="pk-muted kit-count">({rows.length})</span></h1></div>
    </div>
  );
  const actions = (
    <div className="pk-bar" role="toolbar" aria-label={tr('Actions')} {...part('actions')}>
      {cfg.newTo ? <Link to={cfg.newTo} className="pk-act pk-act-main">+ {tr(cfg.newLabel ?? 'New')}</Link> : null}
      <button type="button" className="pk-act" onClick={() => data.reload?.()}>↻ {tr('Refresh')}</button>
      <span className="pk-bar-gap" />
      <input className="kit-search" type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={tr('Search')} aria-label={tr('Search')} {...part('search')} />
    </div>
  );
  const filters = cfg.state && states.length > 1 ? (
    <div className="kit-tabs" role="tablist" aria-label={tr('Filters')} {...part('filters')}>
      {['all', ...states].map((s) => (
        <button key={s} type="button" role="tab" aria-selected={st === s} onClick={() => setSt(s)}>
          {s === 'all' ? tr('All') : tr(cfg.state?.label[s] ?? s)} <span className="pk-muted">{s === 'all' ? all.length : all.filter((r) => cfg.state?.get(r) === s).length}</span>
        </button>
      ))}
    </div>
  ) : null;
  const sampleNote = data.data?.sample ? <p className="pk-muted kit-sample" {...part('sample')}>{tr('Sample rows (demo).')}</p> : null;
  const details = (r: Row | null) => (
    <aside className="kit-details" {...part('details')}>
      {r ? (
        <>
          <p className="kit-details-name">{cfg.name(r)}</p>
          {cfg.sub ? <p className="pk-muted">{cfg.sub(r)}</p> : null}
          {pill(r)}
          <dl>{cfg.cols.map((c) => <div key={c.key}><dt>{tr(c.label)}</dt><dd><bdi>{show(c, r) || '—'}</bdi></dd></div>)}</dl>
          {cfg.open ? <button type="button" className="pk-act pk-act-main" onClick={() => openRow(r)}>{tr('Open')}</button> : null}
        </>
      ) : <p className="pk-muted">{tr('Choose a row to see its details here.')}</p>}
    </aside>
  );
  if (!data.data) return <section className="page pk pk-wide">{head}<Loading error={data.error} /></section>;
  const empty = rows.length === 0 ? <p className="pk-empty">{q || st !== 'all' ? tr('Nothing matches.') : tr('Nothing here yet.')}</p> : null;

  let body: ReactNode;
  if (version === 'B') {
    body = (
      <div className="kit-split">
        <ul className="kit-list" {...part('list')}>
          {rows.map((r) => (
            <li key={cfg.id(r)}>
              <button type="button" className={sel === cfg.id(r) ? 'on' : undefined} aria-pressed={sel === cfg.id(r)} onClick={() => setSel(cfg.id(r))}>
                <span className="kit-list-name">{cfg.name(r)}</span>
                <span className="pk-muted">{cfg.sub?.(r) ?? show(cfg.cols[0] as Col<Row>, r)}</span>
                {pill(r)}
              </button>
            </li>
          ))}
        </ul>
        {details(selected ?? rows[0] ?? null)}
      </div>
    );
  } else if (version === 'C') {
    const keyOf = (r: Row) => (cfg.state ? cfg.state.get(r) : cfg.group?.(r) ?? '');
    const keys = [...new Set(rows.map(keyOf))];
    body = (
      <div className="kit-groups" {...part('groups')}>
        {keys.map((k) => (
          <section key={k}>
            <h2 className="pk-h2">{cfg.state ? tr(cfg.state.label[k] ?? k) : k || tr('Other')} <span className="pk-muted">{rows.filter((r) => keyOf(r) === k).length}</span></h2>
            <ul className="kit-rows">
              {rows.filter((r) => keyOf(r) === k).map((r) => (
                <li key={cfg.id(r)}>
                  <button type="button" onClick={() => openRow(r)} disabled={!cfg.open}>
                    <span className="kit-list-name">{cfg.name(r)}</span>
                    <span className="pk-muted">{cfg.cols.slice(0, 3).map((c) => show(c, r)).filter(Boolean).join(' · ')}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    );
  } else if (version === 'D') {
    const money = cfg.cols.find((c) => c.kind === 'money');
    body = (
      <div className="kit-cards" {...part('cards')}>
        {rows.map((r) => (
          <button key={cfg.id(r)} type="button" className="kit-card" onClick={() => openRow(r)} disabled={!cfg.open}>
            <span className="kit-card-top"><span className="kit-list-name">{cfg.name(r)}</span>{pill(r)}</span>
            {cfg.sub ? <span className="pk-muted">{cfg.sub(r)}</span> : null}
            {money ? <span className="kit-card-big"><bdi>{show(money, r)}</bdi></span> : null}
            <span className="pk-muted kit-card-more">{cfg.cols.filter((c) => c !== money).slice(0, 2).map((c) => `${tr(c.label)}: ${show(c, r) || '—'}`).join(' · ')}</span>
          </button>
        ))}
      </div>
    );
  } else if (version === 'E') {
    body = <DenseGrid cfg={cfg} rows={rows} show={show} openRow={openRow} part={part} />;
  } else {
    body = (
      <div className="kit-with-details">
        <div className="pk-table-wrap" {...part('table')}>
          <table className="pk-table">
            <thead><tr><th scope="col">{tr(cfg.nameLabel ?? 'Name')}</th>{cfg.cols.map((c) => <th key={c.key} scope="col" className={c.kind === 'money' || c.kind === 'num' ? 'pk-num' : undefined}>{tr(c.label)}</th>)}{cfg.state ? <th scope="col">{tr('Status')}</th> : null}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={cfg.id(r)} className={sel === cfg.id(r) ? 'pk-sel' : undefined} onClick={() => setSel(cfg.id(r))} onDoubleClick={() => openRow(r)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') openRow(r); }}>
                  <td><strong>{cfg.name(r)}</strong>{cfg.sub ? <div className="pk-muted">{cfg.sub(r)}</div> : null}</td>
                  {cfg.cols.map((c) => <td key={c.key} className={c.kind === 'money' || c.kind === 'num' ? 'pk-num' : undefined}>{c.kind === 'code' ? <code>{show(c, r)}</code> : <bdi>{show(c, r)}</bdi>}</td>)}
                  {cfg.state ? <td>{pill(r)}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {details(selected)}
      </div>
    );
  }
  return (
    <section className={`page pk pk-wide kit kit-${version.toLowerCase()}`}>
      {head}
      {actions}
      {version === 'A' || version === 'C' ? filters : null}
      {sampleNote}
      {empty ?? body}
    </section>
  );
}

function DenseGrid({ cfg, rows, show, openRow, part }: { cfg: ListCfg<Row>; rows: Row[]; show: (c: Col<Row>, r: Row) => string; openRow: (r: Row) => void; part: (id: string) => { 'data-part': string } }) {
  const [f, setF] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<{ key: string; down: boolean } | null>(null);
  const nameCol: Col<Row> = { key: '__name', label: cfg.nameLabel ?? 'Name', get: (r) => cfg.name(r) };
  const stateCol: Col<Row>[] = cfg.state ? [{ key: '__state', label: 'Status', get: (r) => cfg.state?.label[cfg.state.get(r)] ?? cfg.state?.get(r) ?? '' }] : [];
  const cols = [nameCol, ...cfg.cols, ...stateCol];
  const shown = useMemo(() => {
    const out = rows.filter((r) => cols.every((c) => !f[c.key] || show(c, r).toLowerCase().includes((f[c.key] ?? '').toLowerCase())));
    if (sort) {
      const c = cols.find((x) => x.key === sort.key) as Col<Row>;
      out.sort((a, b) => {
        const x = c.get(a); const y = c.get(b);
        const n = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''));
        return sort.down ? -n : n;
      });
    }
    return out;
    // biome-ignore lint/correctness/useExhaustiveDependencies: cols comes from cfg
  }, [rows, f, sort, cfg, show]);
  const totals = cfg.cols.filter((c) => c.kind === 'money' || c.kind === 'num');
  return (
    <div className="pk-table-wrap" {...part('table')}>
      <table className="pk-table kit-dense">
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c.key} scope="col" aria-sort={sort?.key === c.key ? (sort.down ? 'descending' : 'ascending') : 'none'} className={c.kind === 'money' || c.kind === 'num' ? 'pk-num' : undefined}>
                <button type="button" className="kit-sort" onClick={() => setSort((s) => ({ key: c.key, down: s?.key === c.key ? !s.down : false }))}>{tr(c.label)}{sort?.key === c.key ? (sort.down ? ' ↓' : ' ↑') : ''}</button>
              </th>
            ))}
          </tr>
          <tr {...part('colfilters')}>
            {cols.map((c) => <th key={c.key}><input className="kit-colfilter" value={f[c.key] ?? ''} maxLength={40} onChange={(e) => setF({ ...f, [c.key]: e.target.value })} aria-label={trf('Filter {column}', { column: tr(c.label) })} /></th>)}
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr key={cfg.id(r)} onClick={() => openRow(r)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') openRow(r); }}>
              {cols.map((c) => <td key={c.key} className={c.kind === 'money' || c.kind === 'num' ? 'pk-num' : undefined}><bdi>{show(c, r)}</bdi></td>)}
            </tr>
          ))}
        </tbody>
        {totals.length ? (
          <tfoot {...part('totals')}>
            <tr>
              {cols.map((c, i) => {
                if (i === 0) return <th key={c.key} scope="row">{trf('Total of {n} rows', { n: shown.length })}</th>;
                if (!totals.includes(c)) return <td key={c.key} />;
                const sum = shown.reduce((s, r) => s + (Number(c.get(r)) || 0), 0);
                return <td key={c.key} className="pk-num"><strong><bdi>{c.kind === 'money' ? formatMoney({ amountMinor: sum, currency: shown[0] ? c.currency?.(shown[0]) ?? 'EGP' : 'EGP' }) : sum.toLocaleString()}</bdi></strong></td>;
              })}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}

/** The part names of every list screen (lab2/kitScreens.ts lists them for each list page). */
export const LIST_PARTS = ['title', 'actions', 'search', 'filters', 'sample', 'details', 'table', 'list', 'groups', 'cards', 'colfilters', 'totals'] as const;
