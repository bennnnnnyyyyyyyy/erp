import { type ReactNode, useMemo, useState } from 'react';
import { COST, type Data, type Item, onHand, PRICE } from '../../data';
import { Icon } from '../../icons';
import { ShareBars } from '../../kit/viz';
import { money, useFmt, whole } from '../../Shell';
import { type AltProps, Fold, useW } from '../kit';
import { cmp, Head, HoldMark, SortTh, StateBadge, To, useSort, useWords } from './bits';
import { daysCover, forecast, incoming, isHold, LEAD_DAYS, mainSupplier, marginPct, maxLevel, reservedQty, sellable, type State, stateOf, stockVal, whName } from './facts';
import { unitWord, W, type WKey } from './words';

// The items list, three new versions (Ben, 2 Dec 2026):
//   E  NetSuite-style saved search: pick a saved search, change its criteria and columns, group the results, a summary row.
//   F  Odoo-style replenishment: the items to order first, with min / max rules, a suggested quantity you can change, order by supplier.
//   G  SAP Fiori analytical list page: key figures, small charts that filter the list when clicked, then a chart or a table.

const DAY = 86_400_000;
const crumbs = (t: ReturnType<typeof useW<typeof W>>['t']) => [{ label: t('stock'), to: '/bx/stock/items' }, { label: t('items') }];

// ---------------------------------------------------------------- E: saved search
type ColId = 'code' | 'item' | 'unit' | 'onHand' | 'free' | 'reserved' | 'incoming' | 'reorder' | 'price' | 'cost' | 'margin' | 'value';
type Kind = 'text' | 'qty' | 'money' | 'value' | 'pct';
type Col = { id: ColId; label: WKey; kind: Kind; val: (d: Data, i: Item, ar: boolean) => number | string | null };
const COLS: Col[] = [
  { id: 'code', label: 'code', kind: 'text', val: (_d, i) => i.sku },
  { id: 'item', label: 'item', kind: 'text', val: (_d, i, ar) => (ar ? i.nameAr : i.name) },
  { id: 'unit', label: 'unit', kind: 'text', val: (_d, i, ar) => unitWord(i.uom, ar) },
  { id: 'onHand', label: 'onHand', kind: 'qty', val: (d, i) => onHand(d, i.id) },
  { id: 'free', label: 'freeToSell', kind: 'qty', val: (d, i) => sellable(d, i.id) },
  { id: 'reserved', label: 'reserved', kind: 'qty', val: (d, i) => reservedQty(d, i.id) },
  { id: 'incoming', label: 'onTheWay', kind: 'qty', val: (d, i) => incoming(d, i.id) },
  { id: 'reorder', label: 'reorderAt', kind: 'qty', val: (_d, i) => i.reorderLevel },
  { id: 'price', label: 'price', kind: 'money', val: (_d, i) => PRICE[i.id] ?? null },
  { id: 'cost', label: 'cost', kind: 'money', val: (_d, i) => COST[i.id] ?? null },
  { id: 'margin', label: 'margin', kind: 'pct', val: (_d, i) => marginPct(i.id) },
  { id: 'value', label: 'stockValue', kind: 'value', val: (d, i) => stockVal(d, i.id) },
];
type Need = 'any' | 'need' | State;
type Group = 'none' | 'unit' | 'state';
type Crit = { state: Need; minMargin: number; text: string; onTheWay: boolean };
const ANY: Crit = { state: 'any', minMargin: 0, text: '', onTheWay: false };
const SAVED: { id: string; label: WKey; crit: Crit; cols: ColId[]; group: Group }[] = [
  { id: 'all', label: 'ssAll', crit: ANY, cols: ['code', 'item', 'onHand', 'free', 'incoming', 'reorder', 'value', 'margin'], group: 'none' },
  { id: 'reorder', label: 'ssReorder', crit: { ...ANY, state: 'need' }, cols: ['code', 'item', 'unit', 'onHand', 'reorder', 'incoming', 'free'], group: 'none' },
  { id: 'value', label: 'ssValue', crit: ANY, cols: ['code', 'item', 'onHand', 'cost', 'value'], group: 'state' },
  { id: 'margin', label: 'ssMargin', crit: { ...ANY, minMargin: 35 }, cols: ['code', 'item', 'unit', 'price', 'cost', 'margin'], group: 'unit' },
];
const STATE_WORD: Record<State, WKey> = { out: 'stOut', low: 'stLow', ok: 'stOk' };

export function ItemsE({ d, go }: AltProps) {
  const { t, ar } = useW(W);
  const { p } = useWords();
  const [saved, setSaved] = useState('all');
  const base = SAVED.find((s) => s.id === saved) ?? SAVED[0]!;
  const [crit, setCrit] = useState<Crit>(base.crit);
  const [cols, setCols] = useState<ColId[]>(base.cols);
  const [group, setGroup] = useState<Group>(base.group);
  const [sort, setSort] = useState<{ id: ColId; up: boolean }>({ id: 'item', up: true });
  const edited = JSON.stringify([crit, cols, group]) !== JSON.stringify([base.crit, base.cols, base.group]);
  const open = (id: string) => { const s = SAVED.find((x) => x.id === id)!; setSaved(id); setCrit(s.crit); setCols(s.cols); setGroup(s.group); };
  const shown = COLS.filter((c) => cols.includes(c.id));

  const rows = useMemo(() => {
    const q = crit.text.trim().toLowerCase();
    const r = d.items.filter((i) => {
      const s = stateOf(d, i);
      if (crit.state === 'need' ? s === 'ok' : crit.state !== 'any' && s !== crit.state) return false;
      if (crit.minMargin > 0 && (marginPct(i.id) ?? 0) < crit.minMargin) return false;
      if (crit.onTheWay && incoming(d, i.id) <= 0) return false;
      return !q || `${i.sku} ${i.name} ${i.nameAr}`.toLowerCase().includes(q);
    });
    const col = COLS.find((c) => c.id === sort.id)!;
    return r.sort((a, b) => {
      const x = col.val(d, a, ar) ?? -1, y = col.val(d, b, ar) ?? -1;
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
      return sort.up ? c : -c;
    });
  }, [d, crit, sort, ar]);

  const groups: { key: string; label: string; rows: Item[] }[] = group === 'none' ? [{ key: 'all', label: '', rows }]
    : [...new Set(rows.map((i) => (group === 'unit' ? i.uom : stateOf(d, i))))].map((g) => ({ key: g, label: group === 'unit' ? unitWord(g, ar) : t(STATE_WORD[g as State]), rows: rows.filter((i) => (group === 'unit' ? i.uom : stateOf(d, i)) === g) }));

  const cell = (c: Col, i: Item): ReactNode => {
    const v = c.val(d, i, ar);
    if (v === null) return <span className="bx-muted">—</span>;
    if (c.id === 'item') return <To go={go} to={`/bx/stock/items/${i.id}`}>{v}</To>;
    if (c.kind === 'money') return money(v as number);
    if (c.kind === 'value') return whole(v as number);
    if (c.kind === 'pct') return `${v}%`;
    return v;
  };
  /** NetSuite's summary types: count for text, sum for value, average for prices and margin; quantities sum only in one unit. */
  const summary = (c: Col, rs: Item[]): ReactNode => {
    if (!rs.length) return '';
    const vals = rs.map((i) => c.val(d, i, ar)).filter((v): v is number => typeof v === 'number');
    if (c.id === 'item') return p('items', rs.length);
    if (c.kind === 'value') return whole(vals.reduce((s, v) => s + v, 0));
    if (c.kind === 'money' || c.kind === 'pct') { const avg = vals.length ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length) : 0; return <span title={t('average')}>{t('avgShort')} {c.kind === 'pct' ? `${avg}%` : money(avg)}</span>; }
    if (c.kind === 'qty' && new Set(rs.map((i) => i.uom)).size === 1) return vals.reduce((s, v) => s + v, 0);
    return '';
  };
  const setC = (p: Partial<Crit>) => setCrit({ ...crit, ...p });

  return (
    <div className="bx-page bx-wide xk-e">
      <Head go={go} crumbs={crumbs(t)} titlePart="bxitems.title" actionsPart="bxitems.actions" kicker={t('savedSearch')}
        title={<>{t(base.label)}{edited ? <span className="bx-badge bx-badge-warn xk-ml">✎ {t('edited')}</span> : null}</>}
        sub={t('ssSub')}
        actions={<>
          {edited ? <button type="button" className="bx-btn" onClick={() => open(saved)}>{t('resetSearch')}</button> : null}
          <button type="button" className="bx-btn" onClick={() => go('/bx/soon/export')}><Icon name="download" size={16} />{t('export')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newItem')}><Icon name="plus" size={16} />{t('newItem')}</button>
        </>} />
      <div className="xk-e-body">
        <nav className="xk-e-saved" aria-label={t('savedSearches')} data-part="bxitems.views">
          <p className="bx-h3">{t('savedSearches')}</p>
          {SAVED.map((s) => <button key={s.id} type="button" aria-pressed={saved === s.id} onClick={() => open(s.id)}>{t(s.label)}</button>)}
        </nav>
        <div className="xk-e-main">
          <div className="bx-panel xk-e-crit" data-part="bxitems.filters">
            <Fold title={<><Icon name="filter" size={16} />{t('criteria')}</>}>
              <div className="xk-e-fields">
                <label>{t('stockState')}
                  <select value={crit.state} onChange={(e) => setC({ state: e.target.value as Need })}>
                    <option value="any">{t('anyState')}</option><option value="need">{t('needOrdering')}</option>
                    <option value="out">{t('stOut')}</option><option value="low">{t('stLow')}</option><option value="ok">{t('stOk')}</option>
                  </select>
                </label>
                <label>{t('marginAtLeast')}
                  <span className="xk-unit"><input type="number" min={0} max={100} inputMode="numeric" value={crit.minMargin} onChange={(e) => setC({ minMargin: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })} /><span>%</span></span>
                </label>
                <label>{t('nameOrCode')}<input type="search" value={crit.text} onChange={(e) => setC({ text: e.target.value })} /></label>
                <label className="xk-check"><input type="checkbox" checked={crit.onTheWay} onChange={(e) => setC({ onTheWay: e.target.checked })} />{t('onlyOnTheWay')}</label>
                <label>{t('groupBy')}
                  <select value={group} onChange={(e) => setGroup(e.target.value as Group)}>
                    <option value="none">{t('noGrouping')}</option><option value="unit">{t('unit')}</option><option value="state">{t('stockState')}</option>
                  </select>
                </label>
              </div>
            </Fold>
            <Fold title={<><Icon name="list" size={16} />{t('resultColumns', { n: cols.length })}</>} open={false}>
              <div className="xk-e-cols">{COLS.map((c) => (
                <label key={c.id} className="xk-check"><input type="checkbox" checked={cols.includes(c.id)} disabled={c.id === 'item'}
                  onChange={(e) => setCols(e.target.checked ? COLS.filter((x) => x.id === c.id || cols.includes(x.id)).map((x) => x.id) : cols.filter((x) => x !== c.id))} />{t(c.label)}</label>
              ))}</div>
            </Fold>
          </div>
          <p className="bx-small bx-muted" role="status">{p('results', rows.length)}</p>
          <div className="bx-panel bx-tablewrap" data-part="bxitems.table">
            <table className="bx-table xk-e-table">
              <thead><tr>{shown.map((c) => (
                <th key={c.id} scope="col" className={c.kind === 'text' ? undefined : 'bx-num'} aria-sort={sort.id === c.id ? (sort.up ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" className="xk-sort" onClick={() => setSort({ id: c.id, up: sort.id === c.id ? !sort.up : c.kind === 'text' })}>{t(c.label)}<span className="xk-arrow" aria-hidden="true">{sort.id === c.id ? (sort.up ? '▲' : '▼') : '↕'}</span></button>
                </th>
              ))}</tr></thead>
              {groups.map((g) => (
                <tbody key={g.key}>
                  {group !== 'none' ? <tr className="xk-e-group"><th scope="rowgroup" colSpan={shown.length}>{g.label} · {p('items', g.rows.length)}</th></tr> : null}
                  {g.rows.map((i) => <tr key={i.id} className="xk-row" onClick={() => go(`/bx/stock/items/${i.id}`)}>{shown.map((c) => <td key={c.id} className={c.kind === 'text' ? (c.id === 'item' ? 'xk-name' : undefined) : 'bx-num'}>{cell(c, i)}</td>)}</tr>)}
                  {group !== 'none' ? <tr className="xk-e-sub">{shown.map((c, k) => <td key={c.id} className={c.kind === 'text' ? undefined : 'bx-num'}>{k === 0 && c.id !== 'item' ? t('subtotal') : summary(c, g.rows)}</td>)}</tr> : null}
                </tbody>
              ))}
              <tfoot><tr>{shown.map((c, k) => <td key={c.id} className={c.kind === 'text' ? undefined : 'bx-num'}>{k === 0 && c.id !== 'item' ? t('total') : summary(c, rows)}</td>)}</tr></tfoot>
            </table>
            {!rows.length ? <p className="bx-muted xk-pad">{t('noResults')}</p> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- F: replenishment
type Rule = { min: number; max: number };
type FKey = 'item' | 'onHand' | 'forecast' | 'min' | 'max' | 'toOrder' | 'supplier' | 'lead';
export function ItemsF({ d, go }: AltProps) {
  const { t, ar } = useW(W);
  const { p, u } = useWords();
  const [sort, sortBy] = useSort<FKey>('toOrder', false);
  const f = useFmt();
  const [tab, setTab] = useState<'need' | 'all' | 'snoozed'>('need');
  const [rules, setRules] = useState<Record<string, Rule>>({});
  const [qty, setQty] = useState<Record<string, number>>({});
  const [snoozed, setSnoozed] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<{ id: string; min: string; max: string } | null>(null);
  const [plan, setPlan] = useState(false);
  const ruleOf = (i: Item): Rule | null => rules[i.id] ?? (i.reorderLevel === null ? null : { min: i.reorderLevel, max: maxLevel(i) ?? i.reorderLevel });
  const suggest = (i: Item) => { const r = ruleOf(i); const fc = forecast(d, i.id); return r && fc < r.min ? Math.max(0, r.max - fc) : 0; };
  const toOrder = (i: Item) => qty[i.id] ?? suggest(i);
  const needs = d.items.filter((i) => suggest(i) > 0 && !snoozed.has(i.id));
  const [picked, setPicked] = useState<Set<string>>(() => new Set(needs.map((i) => i.id)));
  const sortVal = (i: Item): number | string | null => {
    const r = ruleOf(i);
    switch (sort.k) {
      case 'item': return ar ? i.nameAr : i.name;
      case 'onHand': return onHand(d, i.id);
      case 'forecast': return forecast(d, i.id);
      case 'min': return r?.min ?? null;
      case 'max': return r?.max ?? null;
      case 'toOrder': return toOrder(i);
      case 'supplier': return mainSupplier(d, i.id)?.name ?? null;
      case 'lead': return LEAD_DAYS[i.id] ?? 7;
    }
  };
  const rows = (tab === 'need' ? needs : tab === 'snoozed' ? d.items.filter((i) => snoozed.has(i.id)) : d.items).slice().sort((a, b) => cmp(sortVal(a), sortVal(b), sort.up) || a.sku.localeCompare(b.sku));
  const chosen = d.items.filter((i) => picked.has(i.id) && toOrder(i) > 0 && !snoozed.has(i.id));
  const bySupplier = [...new Set(chosen.map((i) => mainSupplier(d, i.id)?.id ?? ''))].map((s) => ({ id: s, name: d.suppliers.find((x) => x.id === s)?.name ?? t('noSupplier'), items: chosen.filter((i) => (mainSupplier(d, i.id)?.id ?? '') === s) }));
  const cost = chosen.reduce((s, i) => s + toOrder(i) * (COST[i.id] ?? 0), 0);
  const flip = (id: string) => { const n = new Set(picked); if (n.has(id)) n.delete(id); else n.add(id); setPicked(n); };
  const snooze = (id: string) => { const n = new Set(snoozed); if (n.has(id)) n.delete(id); else n.add(id); setSnoozed(n); };
  const saveRule = () => {
    if (!editing) return;
    const min = Math.max(0, Math.round(Number(editing.min) || 0)), max = Math.max(min, Math.round(Number(editing.max) || 0));
    setRules({ ...rules, [editing.id]: { min, max } }); setEditing(null);
  };
  const tabs: { k: typeof tab; label: WKey; n: number }[] = [{ k: 'need', label: 'tabToOrder', n: needs.length }, { k: 'all', label: 'tabAllItems', n: d.items.length }, { k: 'snoozed', label: 'tabSnoozed', n: snoozed.size }];

  return (
    <div className="bx-page bx-wide xk-f">
      <Head go={go} crumbs={crumbs(t)} titlePart="bxitems.title" actionsPart="bxitems.actions" kicker={t('items')} title={t('replenish')} sub={t('replenishSub')}
        actions={<>
          <button type="button" className="bx-btn" onClick={() => go('/bx/soon/newItem')}><Icon name="plus" size={16} />{t('newItem')}</button>
          <button type="button" className="bx-btn bx-btn-primary" disabled={!chosen.length} onClick={() => setPlan(true)}><Icon name="cart" size={16} />{t('orderPicked', { n: chosen.length })}</button>
        </>} />
      <div className="xk-f-band" data-part="bxitems.band">
        <div><span className="bx-kicker">{t('needOrdering')}</span><b>{needs.length}</b><small>{p('ofItems', d.items.length)}</small></div>
        <div><span className="bx-kicker">{t('pickedToOrder')}</span><b>{chosen.length}</b><small>{p('fromSuppliers', bySupplier.length)}</small></div>
        <div><span className="bx-kicker">{t('orderCost')}</span><b>{whole(cost)}</b><small>{t('atLastCost')}</small></div>
      </div>
      {plan ? (
        <section className="bx-panel xk-f-plan" aria-labelledby="xki-f-plan-h">
          <div className="bx-panel-head"><h2 className="bx-h2" id="xki-f-plan-h">{p('poToMake', bySupplier.length)}</h2><button type="button" className="bx-btn bx-btn-ghost" onClick={() => setPlan(false)} aria-label={t('close')}><Icon name="x" size={16} /></button></div>
          <div className="xk-f-plan-grid">{bySupplier.map((s) => (
            <article key={s.id} className="xk-f-po">
              <h3 className="bx-h3">{s.name}</h3>
              <ul>{s.items.map((i) => <li key={i.id}><span>{ar ? i.nameAr : i.name}</span><span className="bx-num">{toOrder(i)} {u(i.uom)}</span></li>)}</ul>
              <p className="bx-small bx-muted">{t('arrivesBy', { date: f.date(new Date(Date.now() + Math.max(...s.items.map((i) => LEAD_DAYS[i.id] ?? 7)) * DAY).toISOString()) })}</p>
              <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newPurchaseOrder')}>{t('makePo')}</button>
            </article>
          ))}</div>
          <p className="bx-small bx-muted xk-pad">{t('planNote')}</p>
        </section>
      ) : null}
      <div className="xk-tabs" role="tablist" aria-label={t('replenish')} data-part="bxitems.views">
        {tabs.map((x) => <button key={x.k} type="button" role="tab" aria-selected={tab === x.k} onClick={() => setTab(x.k)}>{t(x.label)} <span className="xk-count">{x.n}</span></button>)}
      </div>
      <div className="bx-panel bx-tablewrap" data-part="bxitems.table">
        <table className="bx-table xk-f-table">
          <thead><tr>
            <th scope="col"><span className="bx-sr">{t('pick')}</span></th>
            <SortTh s={sort} k="item" by={sortBy}>{t('item')}</SortTh><SortTh s={sort} k="onHand" by={sortBy} num firstUp={false}>{t('onHand')}</SortTh>
            <SortTh s={sort} k="forecast" by={sortBy} num title={t('forecastLong')}>{t('forecast')}</SortTh><SortTh s={sort} k="min" by={sortBy} num>{t('min')}</SortTh><SortTh s={sort} k="max" by={sortBy} num>{t('max')}</SortTh>
            <SortTh s={sort} k="toOrder" by={sortBy} num firstUp={false}>{t('toOrder')}</SortTh><SortTh s={sort} k="supplier" by={sortBy}>{t('supplier')}</SortTh><SortTh s={sort} k="lead" by={sortBy} num>{t('leadTime')}</SortTh><th scope="col"><span className="bx-sr">{t('actionsCol')}</span></th>
          </tr></thead>
          <tbody>{rows.map((i) => {
            const r = ruleOf(i), fc = forecast(d, i.id), need = suggest(i) > 0;
            const ed = editing?.id === i.id ? editing : null;
            return (
              <tr key={i.id} className={need ? 'xk-f-need' : undefined}>
                <td><input type="checkbox" aria-label={t('pickItem', { name: ar ? i.nameAr : i.name })} checked={picked.has(i.id)} disabled={toOrder(i) <= 0 || snoozed.has(i.id)} onChange={() => flip(i.id)} /></td>
                <td className="xk-name"><To go={go} to={`/bx/stock/items/${i.id}`}>{ar ? i.nameAr : i.name}</To><small className="xk-block bx-muted">{i.sku}</small></td>
                <td className="bx-num">{onHand(d, i.id)} <small className="bx-muted">{u(i.uom)}</small></td>
                <td className={`bx-num${r && fc < r.min ? ' bx-bad' : ''}`}>{fc}{r && fc < r.min ? <small className="xk-block">{t('belowMin')}</small> : null}</td>
                {ed ? (
                  <td colSpan={2} className="bx-num"><span className="xk-f-rule">
                    <input type="number" min={0} inputMode="numeric" aria-label={t('min')} value={ed.min} onChange={(e) => setEditing({ ...ed, min: e.target.value })} />
                    <input type="number" min={0} inputMode="numeric" aria-label={t('max')} value={ed.max} onChange={(e) => setEditing({ ...ed, max: e.target.value })} />
                  </span></td>
                ) : r ? <><td className="bx-num">{r.min}</td><td className="bx-num">{r.max}</td></> : <td colSpan={2} className="bx-num bx-muted">{t('noRule')}</td>}
                <td className="bx-num"><input className="xk-qty" type="number" min={0} inputMode="numeric" aria-label={t('toOrderFor', { name: ar ? i.nameAr : i.name })} value={toOrder(i)}
                  onChange={(e) => { const v = Math.max(0, Math.round(Number(e.target.value) || 0)); setQty({ ...qty, [i.id]: v }); if (v > 0 && !picked.has(i.id)) setPicked(new Set([...picked, i.id])); }} /></td>
                <td className="xk-name">{mainSupplier(d, i.id)?.name ?? <span className="bx-muted">{t('noSupplier')}</span>}</td>
                <td className="bx-num">{p('days', LEAD_DAYS[i.id] ?? 7)}</td>
                <td className="xk-f-acts">
                  {ed ? <><button type="button" className="bx-btn bx-btn-yes" onClick={saveRule}>{t('save')}</button><button type="button" className="bx-btn bx-btn-ghost" onClick={() => setEditing(null)}>{t('cancel')}</button></>
                    : <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setEditing({ id: i.id, min: String(r?.min ?? 0), max: String(r?.max ?? 0) })}>{r ? t('editRule') : t('setRule')}</button>}
                  {need || snoozed.has(i.id) ? <button type="button" className="bx-btn bx-btn-ghost" aria-pressed={snoozed.has(i.id)} onClick={() => snooze(i.id)}>{snoozed.has(i.id) ? t('unsnooze') : t('snooze')}</button> : null}
                </td>
              </tr>
            );
          })}</tbody>
        </table>
        {!rows.length ? <p className="bx-muted xk-pad">{tab === 'need' ? t('nothingToOrder') : t('noResults')}</p> : null}
      </div>
      <p className="bx-small bx-muted xk-pad">{t('replenishHow')}</p>
    </div>
  );
}

// ---------------------------------------------------------------- G: analytical list page
type GKey = 'item' | 'state' | 'onHand' | 'free' | 'cover' | 'value' | 'margin';
const TONE: Record<State, string> = { out: 'xk-g-out', low: 'xk-g-low', ok: 'xk-g-ok' };
const VIEW = { both: 'xk-g-both', chart: 'xk-g-chart', table: 'xk-g-table' } as const;
const STATE_RANK: Record<State, number> = { out: 0, low: 1, ok: 2 };
export function ItemsG({ d, go }: AltProps) {
  const { t, ar } = useW(W);
  const { p, u } = useWords();
  const [sort, sortBy] = useSort<GKey>('value', false);
  const [states, setStates] = useState<Set<State>>(new Set());
  const [only, setOnly] = useState<string | null>(null);
  const [wh, setWh] = useState<string | null>(null);
  const [view, setView] = useState<'both' | 'chart' | 'table'>('both');
  const gVal = (i: Item): number | string | null => {
    switch (sort.k) {
      case 'item': return ar ? i.nameAr : i.name;
      case 'state': return STATE_RANK[stateOf(d, i)];
      case 'onHand': return onHand(d, i.id);
      case 'free': return sellable(d, i.id);
      case 'cover': return daysCover(d, i.id);
      case 'value': return stockVal(d, i.id);
      case 'margin': return marginPct(i.id);
    }
  };
  const rows = d.items.filter((i) => (!states.size || states.has(stateOf(d, i))) && (!only || i.id === only) && (!wh || onHand(d, i.id, wh) > 0))
    .sort((a, b) => cmp(gVal(a), gVal(b), sort.up) || a.sku.localeCompare(b.sku));
  const flipState = (s: State) => { const n = new Set(states); if (n.has(s)) n.delete(s); else n.add(s); setStates(n); };
  const value = d.items.reduce((s, i) => s + stockVal(d, i.id), 0);
  const margins = d.items.map((i) => marginPct(i.id)).filter((m): m is number => m !== null);
  const below = d.items.filter((i) => stateOf(d, i) !== 'ok').length;
  const counts: Record<State, number> = { out: 0, low: 0, ok: 0 };
  for (const i of d.items) counts[stateOf(d, i)] += 1;
  const topVal = [...d.items].sort((a, b) => stockVal(d, b.id) - stockVal(d, a.id)).slice(0, 5);
  const maxVal = Math.max(1, ...topVal.map((i) => stockVal(d, i.id)));
  const whCount = (w: string) => d.items.filter((i) => onHand(d, i.id, w) > 0).length;
  const maxWh = Math.max(1, ...d.warehouses.map((w) => whCount(w.id)));
  // Many warehouses: the ones holding the most items first; the list scrolls inside its card.
  const whByCount = [...d.warehouses].sort((a, b) => whCount(b.id) - whCount(a.id));
  const chips: { k: string; label: string; clear: () => void }[] = [
    ...[...states].map((s) => ({ k: `s${s}`, label: `${t('stockState')}: ${t(STATE_WORD[s])}`, clear: () => flipState(s) })),
    ...(only ? [{ k: 'i', label: `${t('item')}: ${d.items.find((i) => i.id === only)?.[ar ? 'nameAr' : 'name'] ?? only}`, clear: () => setOnly(null) }] : []),
    ...(wh ? [{ k: 'w', label: `${t('warehouse')}: ${whName(d, wh, ar)}`, clear: () => setWh(null) }] : []),
  ];
  const bar = (k: string, label: ReactNode, n: number, max: number, text: string, on: boolean, click: () => void, tone = '') => (
    <button key={k} type="button" className={`xk-g-bar${tone ? ` ${tone}` : ''}`} aria-pressed={on} onClick={click}>
      <span className="xk-g-bar-l">{label}</span><span className="xk-g-bar-t"><span style={{ inlineSize: `${(n / max) * 100}%` }} /></span><b className="bx-num">{text}</b>
    </button>
  );

  return (
    <div className="bx-page bx-wide xk-g">
      <Head go={go} crumbs={crumbs(t)} titlePart="bxitems.title" actionsPart="bxitems.actions" kicker={t('standardView')} title={t('items')} sub={t('alpSub')}
        actions={<>
          <span className="bx-seg" role="group" aria-label={t('showAs')}>
            {(['both', 'chart', 'table'] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{t(v === 'both' ? 'chartAndTable' : v === 'chart' ? 'chart' : 'table')}</button>)}
          </span>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newItem')}><Icon name="plus" size={16} />{t('newItem')}</button>
        </>} />
      <div className="xk-g-kpis" data-part="bxitems.band">
        <div><span>{t('stockValue')}</span><b>{whole(value)}</b><small>{t('atCost')}</small></div>
        <div><span>{t('needOrdering')}</span><b className={below ? 'bx-bad' : 'bx-good'}>{below ? `! ${below}` : '✓ 0'}</b><small>{p('ofItems', d.items.length)}</small></div>
        <div><span>{t('avgMargin')}</span><b>{margins.length ? Math.round(margins.reduce((s, m) => s + m, 0) / margins.length) : 0}%</b><small>{t('priceVsCost')}</small></div>
        <div><span>{t('onTheWay')}</span><b>{d.items.filter((i) => incoming(d, i.id) > 0).length}</b><small>{p('withPo', d.items.filter((i) => incoming(d, i.id) > 0).length)}</small></div>
      </div>
      <div className="xk-g-vf" data-part="bxitems.filters">
        <figure className="bx-panel"><figcaption className="bx-h3">{t('byState')}</figcaption>
          {(['out', 'low', 'ok'] as State[]).map((s) => bar(s, `${s === 'ok' ? '✓' : s === 'low' ? '!' : '✕'} ${t(STATE_WORD[s])}`, counts[s], Math.max(1, d.items.length), String(counts[s]), states.has(s), () => flipState(s), TONE[s]))}
        </figure>
        <figure className="bx-panel"><figcaption className="bx-h3">{t('byValue')}</figcaption>
          {topVal.map((i) => bar(i.id, ar ? i.nameAr : i.name, stockVal(d, i.id), maxVal, whole(stockVal(d, i.id)), only === i.id, () => setOnly(only === i.id ? null : i.id)))}
        </figure>
        <figure className="bx-panel xk-g-many"><figcaption className="bx-h3">{t('byWarehouse')}</figcaption>
          {whByCount.map((w) => bar(w.id, <>{whName(d, w.id, ar)}{isHold(d, w.id) ? <> <HoldMark /></> : null}</>, whCount(w.id), maxWh, p('items', whCount(w.id)), wh === w.id, () => setWh(wh === w.id ? null : w.id)))}
        </figure>
      </div>
      <div className="xk-g-chips" role="status">
        {chips.length ? <>{chips.map((c) => <button key={c.k} type="button" className="bx-chip" onClick={c.clear} aria-label={t('removeFilter', { f: c.label })}>{c.label} <Icon name="x" size={12} /></button>)}
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => { setStates(new Set()); setOnly(null); setWh(null); }}>{t('clearAll')}</button></>
          : <span className="bx-small bx-muted">{t('vfHint')}</span>}
        <span className="bx-small bx-muted xk-push">{p('results', rows.length)}</span>
      </div>
      <div className={`xk-g-hybrid ${VIEW[view]}`}>
        {view !== 'table' ? (
          <section className="bx-panel xk-pad" aria-label={t('chart')}>
            <h2 className="bx-h3">{t('valueOfShown')}</h2>
            <ShareBars rows={[...rows].sort((a, b) => stockVal(d, b.id) - stockVal(d, a.id)).map((i) => ({ k: i.id, label: ar ? i.nameAr : i.name, value: stockVal(d, i.id), onClick: () => go(`/bx/stock/items/${i.id}`) }))} fmt={whole} />
          </section>
        ) : null}
        {view !== 'chart' ? (
          <div className="bx-panel bx-tablewrap" data-part="bxitems.table">
            <table className="bx-table">
              <thead><tr><SortTh s={sort} k="item" by={sortBy}>{t('item')}</SortTh><SortTh s={sort} k="state" by={sortBy}>{t('stockState')}</SortTh><SortTh s={sort} k="onHand" by={sortBy} num firstUp={false}>{t('onHand')}</SortTh><SortTh s={sort} k="free" by={sortBy} num firstUp={false}>{t('freeToSell')}</SortTh><SortTh s={sort} k="cover" by={sortBy} num>{t('cover')}</SortTh><SortTh s={sort} k="value" by={sortBy} num firstUp={false}>{t('stockValue')}</SortTh><SortTh s={sort} k="margin" by={sortBy} num firstUp={false}>{t('margin')}</SortTh></tr></thead>
              <tbody>{rows.map((i) => { const c = daysCover(d, i.id); return (
                <tr key={i.id} className="xk-row" onClick={() => go(`/bx/stock/items/${i.id}`)}>
                  <td className="xk-name"><To go={go} to={`/bx/stock/items/${i.id}`}>{ar ? i.nameAr : i.name}</To><small className="xk-block bx-muted">{i.sku} · {u(i.uom)}</small></td>
                  <td><StateBadge d={d} i={i} /></td>
                  <td className="bx-num">{onHand(d, i.id)}</td><td className="bx-num">{sellable(d, i.id)}</td>
                  <td className="bx-num">{c === null ? <span className="bx-muted">{t('noSales')}</span> : p('days', c)}</td>
                  <td className="bx-num">{whole(stockVal(d, i.id))}</td><td className="bx-num">{marginPct(i.id) === null ? '—' : `${marginPct(i.id)}%`}</td>
                </tr>
              ); })}</tbody>
            </table>
            {!rows.length ? <p className="bx-muted xk-pad">{t('noResults')}</p> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
