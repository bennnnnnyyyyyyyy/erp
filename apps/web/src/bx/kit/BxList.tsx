import { isValidElement, type ReactNode, useMemo, useState } from 'react';
import { useLabChoice } from '../../lib/labChoice';
import { ONLY_D, pick } from '../picks';
import type { Data } from '../data';
import { Icon, type IconName } from '../icons';
import { type Go, money, useFmt } from '../Shell';
import { Crumbs, MoreNote } from '../ui';
import { type Key, useT } from '../words';

// The list page of the new ERP screens (bx), shared by every area (customers, invoices, purchase orders, items…). Three versions for
// the Design Lab, the same for every list:
//   A  The Dynamics list: command bar, status view as the title, a folding filter pane, sortable columns, a totals row, and a side
//      panel with the selected row's facts.
//   B  List beside the details: a compact list on one side, the selected row's facts on the other.
//   C  Grouped by status: count chips across the top, then folding groups per status with their totals.
// Each area gives a config (bx/areas/*.tsx): its rows, columns, status, facts and where a row opens.

export type Tone = 'info' | 'warn' | 'ok' | 'done' | 'off' | 'bad';
export type H = { t: ReturnType<typeof useT>['t']; ar: boolean; f: ReturnType<typeof useFmt>; d: Data; go: Go; /** Load the data again after an action taken in place. */ reload: () => void;
  /** The chosen scope (a warehouse) when the page has one; '' = all. */ scope?: string; setScope?: (v: string) => void };
export type Col<R> = { k: string; label: Key; get: (r: R, h: H) => ReactNode; sort?: (r: R, h: H) => string | number; num?: boolean; muted?: boolean; /** Plain text for a column whose label is not a word key (a warehouse name). */ text?: string };
export type ListCfg<R> = {
  key: string; title: Key; area: Key; areaTo?: string;
  rows: (d: Data) => R[]; id: (r: R) => string; search: (r: R, h: H) => string;
  /** The columns; a function when they depend on the data (one column per warehouse) or on the chosen scope. */
  cols: Col<R>[] | ((d: Data, scope: string) => Col<R>[]);
  /** The column sorted first. Default: the 'date' column, newest first (Ben, 2 Dec 2026: "default should be newest"). */
  defaultSort?: { k: string; asc: boolean } | null;
  /** A scope picker in the command bar (one warehouse, or all): for companies with many branches. */
  scope?: { label: Key; all: Key; options: (h: H) => { v: string; label: string }[] };
  status?: { get: (r: R, d: Data) => string; label: (s: string, h: H) => string; tone: (s: string) => Tone; order: string[]; /** Statuses that still need someone: they stand out in B. */ active?: string[] };
  /** The money column summed in the totals row (minor units). */
  total?: (r: R) => number;
  facts?: (r: R, h: H) => ReactNode;
  open?: (r: R) => string;
  actions?: { label: Key; icon: IconName; primary?: boolean; to?: string }[];
  /** The page's own band above the list (figures, a queue, a chart): what makes this page more than a table. */
  band?: (rows: R[], h: H) => ReactNode;
  /** Quick filter chips in the command bar. */
  quick?: { k: string; label: Key; test: (r: R, d: Data) => boolean }[];
  /** A card per row: when given, the page offers a grid / list switch. */
  card?: (r: R, h: H) => ReactNode;
  /** Open on the cards rather than the table. */
  gridFirst?: boolean;
  /** Real data only: true while the rows are still being read (the list then says "Loading…", not "Nothing matches"). */
  loading?: (h: H) => boolean;
  /** Version D: this page's own design (Ben, 1 Dec 2026: "keep what I chose; introduce new versions"). Only used when D is chosen. */
  D?: Partial<ListCfg<R>>;
};

/** The text inside a cell, for sorting a column that shows more than plain text (a name with its initial). */
function textOf(n: ReactNode): string {
  if (n === null || n === undefined || typeof n === 'boolean') return '';
  if (typeof n === 'string' || typeof n === 'number') return String(n);
  if (Array.isArray(n)) return n.map(textOf).join(' ');
  if (isValidElement(n)) { const p = n.props as { children?: ReactNode; name?: string; label?: string }; return [p.name, textOf(p.children)].filter(Boolean).join(' '); }
  return '';
}

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`bx-badge bx-badge-${tone}`}>{children}</span>;
}

export function BxList<R>({ cfg: base, d, go, reload }: { cfg: ListCfg<R>; d: Data; go: Go; reload: () => void }) {
  const { t, ar } = useT();
  const f = useFmt();
  const [scope, setScope] = useState('');
  const h: H = { t, ar, f, d, go, reload, scope, setScope };
  const [qk, setQk] = useState('');
  const [gridSet, setGrid] = useState<boolean | null>(null);
  // B first: Ben picked B for the sales orders list (1 Dec 2026), so every area's list opens on B until he picks otherwise.
  const lab = useLabChoice(base.key, ['A', 'B', 'C', 'D'] as const, pick(base.key));
  const chosen = ONLY_D.has(base.key) ? 'D' : lab;
  // D is A's layout with the page's own content; a page without a D shows A.
  const cfg: ListCfg<R> = chosen === 'D' && base.D ? { ...base, ...base.D, key: base.key } : base;
  const version = chosen === 'D' ? 'A' : chosen;
  const cols = typeof cfg.cols === 'function' ? cfg.cols(d, scope) : cfg.cols;
  const grid = gridSet ?? !!cfg.gridFirst;
  const part = (id: string) => ({ 'data-part': `${cfg.key}.${id}` });
  const all = useMemo(() => cfg.rows(d), [cfg, d]);
  // A Home tile can open the list on one status (?view=ordered).
  const [st, setSt] = useState(() => { const v = new URLSearchParams(window.location.search).get('view') ?? ''; return cfg.status?.order.includes(v) ? v : ''; });
  const [q, setQ] = useState('');
  const [paneSet, setPane] = useState<boolean | null>(null);
  // Version D pages carry their own band, so their filter pane starts folded (the table gets the width). Declared here, after the
  // state it reads (it was read before its declaration in dee2dd5 and broke every list page).
  const pane = paneSet ?? chosen !== 'D';
  const [sortSet, setSort] = useState<{ k: string; asc: boolean } | null | undefined>(undefined);
  // Every column sorts; a list opens newest first when it has a date column (Ben, 2 Dec 2026).
  const sort = sortSet !== undefined ? sortSet : cfg.defaultSort !== undefined ? cfg.defaultSort : cols.some((c) => c.k === 'date') ? { k: 'date', asc: false } : null;
  const [sel, setSel] = useState<string | null>(null);
  const [closed, setClosed] = useState<string[]>([]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = all.filter((r) => (!st || cfg.status?.get(r, d) === st) && (!qk || !!cfg.quick?.find((x) => x.k === qk)?.test(r, d)) && (!s || cfg.search(r, h).toLowerCase().includes(s)));
    const col = sort ? cols.find((c) => c.k === sort.k) : null;
    if (!col) return list;
    const key = (r: R) => (col.sort ? col.sort(r, h) : textOf(col.get(r, h)));
    const cmp = (x: string | number, y: string | number) => (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), ar ? 'ar' : 'en', { numeric: true }));
    return [...list].sort((a, b) => cmp(key(a), key(b)) * (sort?.asc ? 1 : -1));
    // biome-ignore lint/correctness/useExhaustiveDependencies: h is rebuilt each render from the same inputs
  }, [all, st, q, qk, sort?.k, sort?.asc, cfg, scope]);
  const picked = rows.find((r) => cfg.id(r) === sel) ?? (version === 'B' ? rows[0] : undefined) ?? null;
  const total = cfg.total ? rows.reduce((s, r) => s + cfg.total!(r), 0) : null;
  const open = (r: R) => { if (cfg.open) go(cfg.open(r)); };
  const statusBadge = (r: R) => (cfg.status ? <Badge tone={cfg.status.tone(cfg.status.get(r, d))}>{cfg.status.label(cfg.status.get(r, d), h)}</Badge> : null);
  const count = (s: string) => all.filter((r) => !s || cfg.status?.get(r, d) === s).length;

  const head = (
    <header className="bx-list-head" {...part('title')}>
      <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, ...(cfg.area === cfg.title ? [] : [{ label: t(cfg.area), to: cfg.areaTo }]), { label: t(cfg.title) }]} />
      <div className="bx-list-title">
        <h1 className="bx-h1">{t(cfg.title)}</h1>
        <MoreNote d={d} />
        {cfg.status ? (
          <label className="bx-viewpick"><span className="bx-sr">{t('view')}</span>
            <select value={st} onChange={(e) => setSt(e.target.value)}>
              <option value="">{t('allStatuses')} ({all.length})</option>
              {cfg.status.order.map((s) => <option key={s} value={s}>{cfg.status!.label(s, h)} ({count(s)})</option>)}
            </select>
          </label>
        ) : null}
      </div>
    </header>
  );
  const cmd = (
    <div className="bx-cmd" role="toolbar" aria-label={t('more')} {...part('actions')}>
      {(cfg.actions ?? []).map((a) => <button key={a.label} type="button" className={a.primary ? 'bx-btn bx-btn-primary' : 'bx-btn bx-btn-ghost'} onClick={() => a.to && go(a.to)}><Icon name={a.icon} size={16} />{t(a.label)}</button>)}
      <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
      <button type="button" className="bx-btn bx-btn-ghost"><Icon name="download" size={16} />{t('export')}</button>
      {cfg.quick ? <span className="bx-quick" role="group" aria-label={t('filters')}>{cfg.quick.map((x) => <button key={x.k} type="button" className="bx-chip" aria-pressed={qk === x.k} onClick={() => setQk(qk === x.k ? '' : x.k)}>{t(x.label)} <b>{all.filter((r) => x.test(r, d)).length}</b></button>)}</span> : null}
      <span className="bx-cmd-gap" />
      {cfg.scope ? <label className="bx-viewpick bx-scopepick"><span>{t(cfg.scope.label)}</span><select value={scope} onChange={(e) => setScope(e.target.value)}><option value="">{t(cfg.scope.all)}</option>{cfg.scope.options(h).map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}</select></label> : null}
      {cfg.card ? <span className="bx-seg" role="group" aria-label={t('view')}><button type="button" aria-pressed={!grid} onClick={() => setGrid(false)} aria-label={t('viewList')} title={t('viewList')}><Icon name="list" size={16} /></button><button type="button" aria-pressed={grid} onClick={() => setGrid(true)} aria-label={t('viewGrid')} title={t('viewGrid')}><Icon name="grid" size={16} /></button></span> : null}
      <label className="bx-search bx-search-in"><Icon name="search" size={16} /><input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={t('searchAny')} aria-label={t('searchAny')} /></label>
      {version === 'A' && cfg.status ? <button type="button" className="bx-btn bx-btn-ghost" aria-pressed={pane} onClick={() => setPane(!pane)}><Icon name="filter" size={16} />{pane ? t('hideFilters') : t('showFilters')}</button> : null}
    </div>
  );
  const cell = (c: Col<R>, r: R, i: number) => {
    const v = c.get(r, h);
    const inner = i === 0 && cfg.open ? <a href={cfg.open(r)} onClick={(e) => { e.preventDefault(); e.stopPropagation(); open(r); }}>{v}</a> : v;
    return <td key={c.k} className={[c.num ? 'bx-num' : '', c.muted ? 'bx-muted' : ''].join(' ').trim() || undefined}>{inner}</td>;
  };
  const table = (list: R[], withHead = true, withSel = true) => (
    <table className="bx-table bx-table-rows">
      {withHead ? (
        <thead><tr>
          {cols.map((c) => (
            <th key={c.k} scope="col" className={c.num ? 'bx-num' : undefined} aria-sort={sort?.k === c.k ? (sort.asc ? 'ascending' : 'descending') : 'none'}>
              <button type="button" className="bx-th-btn" onClick={() => setSort({ k: c.k, asc: sort?.k === c.k ? !sort.asc : true })} aria-label={t('sortBy', { col: c.text ?? t(c.label) })}>{c.text ?? t(c.label)}{sort?.k === c.k ? <span aria-hidden="true">{sort.asc ? ' ▲' : ' ▼'}</span> : null}</button>
            </th>
          ))}
          {cfg.status ? <th scope="col">{t('status')}</th> : null}
        </tr></thead>
      ) : null}
      <tbody>
        {list.map((r) => (
          <tr key={cfg.id(r)} className={withSel && picked && cfg.id(r) === cfg.id(picked) ? 'sel' : undefined} onClick={() => (cfg.facts && withSel ? setSel(cfg.id(r)) : open(r))}>
            {cols.map((c, i) => cell(c, r, i))}
            {cfg.status ? <td>{statusBadge(r)}</td> : null}
          </tr>
        ))}
      </tbody>
      {withHead && total !== null ? <tfoot><tr><td colSpan={cols.length - 1}>{(list.length === 1 ? t('rowOne') : t('rowsN', { n: list.length }))}</td><td className="bx-num">{money(total)}</td>{cfg.status ? <td /> : null}</tr></tfoot> : null}
    </table>
  );
  const factsBox = (r: R) => (
    <>
      {cfg.facts!(r, h)}
      {cfg.open ? <button type="button" className="bx-btn bx-btn-primary bx-fact-open" onClick={() => open(r)}>{t('open')}</button> : null}
    </>
  );

  let body: ReactNode;
  if (version === 'B' && cfg.facts) {
    const nameCol = cols[0]!; const sub = cols[1];
    body = (
      <div className="bx-twopane">
        <ul className="bx-rowlist" aria-label={t(cfg.title)} {...part('table')}>
          {rows.map((r) => (
            <li key={cfg.id(r)}>
              <button type="button" className={`${picked && cfg.id(r) === cfg.id(picked) ? 'on ' : ''}${cfg.status?.active ? (cfg.status.active.includes(cfg.status.get(r, d)) ? `bx-row-act bx-row-t-${cfg.status.tone(cfg.status.get(r, d))}` : 'bx-row-quiet') : ''}`} onClick={() => setSel(cfg.id(r))}>
                <span className="bx-row-top"><b>{nameCol.get(r, h)}</b>{cfg.total ? <span className="bx-num">{money(cfg.total(r))}</span> : null}</span>
                {sub ? <span className="bx-row-mid">{sub.get(r, h)}</span> : null}
                {cfg.status ? <span className="bx-row-low"><span /> {cfg.status.active?.includes(cfg.status.get(r, d)) ? <span className="bx-badge-strong-wrap">{statusBadge(r)}</span> : statusBadge(r)}</span> : null}
              </button>
            </li>
          ))}
        </ul>
        <section className="bx-panel bx-preview bx-factbox-b" {...part('side')}>{picked ? factsBox(picked) : <p className="bx-empty">{t(rows.length ? 'pickAny' : 'noRowsYet')}</p>}</section>
      </div>
    );
  } else if (version === 'C' && cfg.status) {
    const order = cfg.status.order;
    body = (
      <>
        <div className="bx-chips" role="group" aria-label={t('groupBy')} {...part('views')}>
          {order.map((g) => { const list = all.filter((r) => cfg.status!.get(r, d) === g); return <button key={g} type="button" className="bx-chip" aria-pressed={!closed.includes(g)} onClick={() => setClosed(closed.includes(g) ? closed.filter((x) => x !== g) : [...closed, g])}><Badge tone={cfg.status!.tone(g)}>{cfg.status!.label(g, h)}</Badge><b>{list.length}</b>{cfg.total ? <span className="bx-muted">{money(list.reduce((s, r) => s + cfg.total!(r), 0))}</span> : null}</button>; })}
        </div>
        <div className="bx-panel" {...part('table')}>
          {order.map((g) => {
            const list = rows.filter((r) => cfg.status!.get(r, d) === g);
            if (!list.length) return null;
            const isOpen = !closed.includes(g);
            return (
              <section key={g} className="bx-group">
                <button type="button" className="bx-group-head" aria-expanded={isOpen} onClick={() => setClosed(isOpen ? [...closed, g] : closed.filter((x) => x !== g))}>
                  <Icon name="chevDown" size={14} className={isOpen ? undefined : 'bx-rot-start'} /><b>{cfg.status!.label(g, h)}</b><span className="bx-muted">{(list.length === 1 ? t('rowOne') : t('rowsN', { n: list.length }))}{cfg.total ? ` · ${money(list.reduce((s, r) => s + cfg.total!(r), 0))}` : ''}</span>
                </button>
                {isOpen ? <div className="bx-tablewrap">{table(list, false, false)}</div> : null}
              </section>
            );
          })}
          {!rows.length ? <p className="bx-empty">{t(cfg.loading?.(h) ? 'loading' : 'noMatch')}</p> : null}
        </div>
      </>
    );
  } else {
    const showPane = pane && !!cfg.status;
    body = (
      <div className={`bx-listgrid${showPane ? ' with-pane' : ''}${picked && cfg.facts ? ' with-side' : ''}`}>
        {showPane ? (
          <aside className="bx-panel bx-filters" aria-label={t('filters')} {...part('filters')}>
            <header className="bx-panel-head"><h2 className="bx-h3">{t('filters')}</h2><button type="button" className="bx-link" onClick={() => { setSt(''); setQ(''); }}>{t('clearFilters')}</button></header>
            <div className="bx-filter-body">
              <fieldset className="bx-fieldset"><legend>{t('status')}</legend>
                <label className="bx-radio"><input type="radio" name={`${cfg.key}-st`} checked={!st} onChange={() => setSt('')} />{t('allStatuses')}<span className="bx-muted">{all.length}</span></label>
                {cfg.status!.order.map((s) => <label key={s} className="bx-radio"><input type="radio" name={`${cfg.key}-st`} checked={st === s} onChange={() => setSt(s)} />{cfg.status!.label(s, h)}<span className="bx-muted">{count(s)}</span></label>)}
              </fieldset>
            </div>
          </aside>
        ) : null}
        <div className={grid ? 'bx-cardgrid-wrap' : 'bx-panel bx-tablewrap'} {...part('table')}>{grid && cfg.card ? <div className="bx-cardgrid">{rows.map((r) => <button key={cfg.id(r)} type="button" className={`bx-card${picked && cfg.id(r) === cfg.id(picked) ? ' sel' : ''}`} onClick={() => (cfg.facts ? setSel(cfg.id(r)) : open(r))}>{cfg.card!(r, h)}</button>)}</div> : table(rows)}{!rows.length ? <p className="bx-empty">{t(cfg.loading?.(h) ? 'loading' : 'noMatch')}</p> : null}</div>
        {picked && cfg.facts ? (
          <aside className="bx-panel bx-factbox" aria-label={t('details')} {...part('side')}>
            <button type="button" className="bx-icon-btn bx-fact-x" onClick={() => setSel(null)} aria-label={t('closePanel')}><Icon name="x" size={16} /></button>
            {factsBox(picked)}
          </aside>
        ) : null}
      </div>
    );
  }
  const band = cfg.band ? <section className="bx-band" {...part('band')}>{cfg.band(rows, h)}</section> : null;
  return <div className={`bx-page bx-wide bx-kl bx-kl-${version.toLowerCase()}${chosen === 'D' ? ' bx-kl-d' : ''} bx-page-${cfg.key}`}>{head}{cmd}{band}{body}</div>;
}

export const LIST_PARTS = ['title', 'actions', 'band', 'filters', 'table', 'side', 'views'] as const;
