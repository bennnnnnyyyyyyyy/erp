import { useState } from 'react';
import { COST, freeQty, onHand, PRICE } from '../../data';
import { Icon } from '../../icons';
import { money, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { cmp, Head, SortTh, StateBadge, useSort, useWords } from './bits';
import { marginPct, type State, stateOf, stockVal } from './facts';
import { cover30, coverWords, Fig, homeCrumbs, ScaleBar, useS } from './s2ishared';

// Items H: Ben's pick D, fixed (critique-stock.md, Items D P1 and P2). The stock bar has one scale per row (0 to twice the reorder
// level, the reorder line always in the middle, inside the tube, its point in words beside it); every column sorts; "Enough" now says
// how long the stock lasts at the last 30 days' pace. Rows that need someone (low or out) stand out with an edge, a tint and a word.

type K = 'item' | 'bar' | 'onhand' | 'free' | 'cover' | 'price' | 'cost' | 'margin' | 'state';
type Chip = 'all' | 'need' | 'nolevel' | 'multi';
const RANK: Record<State, number> = { out: 0, low: 1, ok: 2 };

export function ItemsH({ d, go }: AltProps) {
  const { t, ar } = useS();
  const { u } = useWords();
  const [q, setQ] = useState('');
  const [chip, setChip] = useState<Chip>('all');
  const [s, by] = useSort<K>('state');
  const rows = d.items.map((i) => ({ i, have: onHand(d, i.id), free: freeQty(d, i.id), cover: cover30(d, i.id), st: stateOf(d, i), m: marginPct(i.id), multi: d.stock.filter((r) => r.itemId === i.id && r.onHand > 0).length > 1 }));
  type R = (typeof rows)[number];
  const tests: Record<Chip, (r: R) => boolean> = { all: () => true, need: (r) => r.st !== 'ok', nolevel: (r) => r.i.reorderLevel === null, multi: (r) => r.multi };
  const val = (r: R): number | string | null => {
    switch (s.k) {
      case 'item': return ar ? r.i.nameAr : r.i.name;
      case 'bar': return r.i.reorderLevel ? r.have / r.i.reorderLevel : null;
      case 'onhand': return r.have;
      case 'free': return r.free;
      case 'cover': return r.cover;
      case 'price': return PRICE[r.i.id] ?? null;
      case 'cost': return COST[r.i.id] ?? null;
      case 'margin': return r.m;
      default: return RANK[r.st] * 1e6 + (r.cover ?? 99_999);
    }
  };
  const needle = q.trim().toLowerCase();
  const shown = rows.filter(tests[chip]).filter((r) => !needle || `${r.i.sku} ${r.i.name} ${r.i.nameAr}`.toLowerCase().includes(needle)).sort((a, b) => cmp(val(a), val(b), s.up));
  const need = rows.filter(tests.need);
  const first = [...rows].filter((r) => r.cover !== null).sort((a, b) => (a.cover ?? 0) - (b.cover ?? 0))[0];
  const value = rows.reduce((n, r) => n + stockVal(d, r.i.id), 0);
  const chips: { k: Chip; label: string; n: number }[] = [
    { k: 'all', label: t('chipAll'), n: rows.length },
    { k: 'need', label: t('chipNeed'), n: need.length },
    { k: 'nolevel', label: t('chipNoLevel'), n: rows.filter(tests.nolevel).length },
    { k: 'multi', label: t('chipMulti'), n: rows.filter(tests.multi).length },
  ];

  return (
    <div className="bx-page bx-wide xs2i-page">
      <Head go={go} crumbs={[...homeCrumbs(t), { label: t('items') }]} title={t('items')} titlePart="bxitems.title" actionsPart="bxitems.actions"
        sub={need.length ? t('itemsHSubNeed', { n: need.length }) : t('itemsHSubOk')}
        actions={<>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newItem')}><Icon name="plus" size={16} />{t('newItem')}</button>
          <button type="button" className="bx-btn" onClick={() => go('/bx/stock/counts')}><Icon name="check" size={16} />{t('countStock')}</button>
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
        </>} />

      <section className="xs2i-figs" data-part="bxitems.band" aria-label={t('keyFigures')}>
        <Fig label={t('itemsLabel')} value={rows.length} says={t('itemsSays', { n: rows.filter((r) => r.multi).length })} />
        <Fig label={t('stockValue')} value={whole(value)} says={t('atCost')} />
        <Fig label={t('needOrdering')} value={need.length} tone={need.length ? 'bad' : 'ok'} says={need.length ? t('needSays') : t('nothingToOrder')} onClick={() => setChip(chip === 'need' ? 'all' : 'need')} pressed={chip === 'need'} />
        <Fig label={t('runsOutFirst')} value={first ? (ar ? first.i.nameAr : first.i.name) : '—'} says={first ? coverWords(t, first.cover) : t('noSales30')} tone={first && (first.cover ?? 99) < 7 ? 'warn' : undefined} />
      </section>

      <div className="xs2i-tools" data-part="bxitems.filters">
        <label className="bx-search xs2i-search"><Icon name="search" size={16} /><input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={t('searchItems')} aria-label={t('searchItems')} /></label>
        <div className="xs2i-chips" role="group" aria-label={t('show')} data-part="bxitems.views">
          {chips.map((c) => <button key={c.k} type="button" className="bx-chip xs2i-chip" aria-pressed={chip === c.k} onClick={() => setChip(c.k)}>{c.label}<b>{c.n}</b></button>)}
        </div>
      </div>

      <p className="xs2i-legend"><span className="xs2i-legend-bar" aria-hidden="true"><i /><em /></span>{t('barLegend')}</p>

      <div className="bx-panel xs2i-tablebox" data-part="bxitems.table">
        <div className="xs2i-scroll">
          <table className="bx-table xs2i-table">
            <thead>
              <tr>
                <SortTh s={s} k="item" by={by}>{t('item')}</SortTh>
                <SortTh s={s} k="bar" by={by} title={t('barLegend')}>{t('stockLevel')}</SortTh>
                <SortTh s={s} k="onhand" by={by} num firstUp={false}>{t('onHand')}</SortTh>
                <SortTh s={s} k="free" by={by} num firstUp={false} title={t('freeLong')}>{t('free')}</SortTh>
                <SortTh s={s} k="cover" by={by} title={t('coverLong')}>{t('lasts')}</SortTh>
                <SortTh s={s} k="price" by={by} num firstUp={false}>{t('price')}</SortTh>
                <SortTh s={s} k="cost" by={by} num firstUp={false}>{t('cost')}</SortTh>
                <SortTh s={s} k="margin" by={by} num firstUp={false}>{t('margin')}</SortTh>
                <SortTh s={s} k="state" by={by}>{t('status')}</SortTh>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.i.id} className={r.st !== 'ok' ? `xs2i-need xs2i-need-${r.st}` : undefined} onClick={() => go(`/bx/stock/items/${r.i.id}`)}>
                  <td>
                    <a className="xs2i-name" href={`/bx/stock/items/${r.i.id}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); go(`/bx/stock/items/${r.i.id}`); }}>{ar ? r.i.nameAr : r.i.name}</a>
                    <small className="xs2i-sub">{r.i.sku} · {u(r.i.uom)}</small>
                  </td>
                  <td><ScaleBar have={r.have} level={r.i.reorderLevel} unit={u(r.i.uom)} /></td>
                  <td className="bx-num xs2i-nowrap"><b>{r.have}</b></td>
                  <td className="bx-num xs2i-nowrap">{r.free}</td>
                  <td className="xs2i-nowrap"><span className={r.cover !== null && r.cover < 7 ? 'xs2i-warnword' : undefined}>{coverWords(t, r.cover)}</span></td>
                  <td className="bx-num xs2i-nowrap">{PRICE[r.i.id] ? money(PRICE[r.i.id]!) : '—'}</td>
                  <td className="bx-num xs2i-nowrap bx-muted">{COST[r.i.id] ? money(COST[r.i.id]!) : '—'}</td>
                  <td className="bx-num xs2i-nowrap">{r.m === null ? '—' : `${r.m}%`}</td>
                  <td className="xs2i-nowrap"><StateBadge d={d} i={r.i} /></td>
                </tr>
              ))}
              {shown.length ? null : <tr><td colSpan={9} className="bx-muted">{t('noRows')}</td></tr>}
            </tbody>
            <tfoot>
              <tr><td colSpan={9} className="bx-muted bx-small">{t('footShown', { n: shown.length, m: rows.length, v: whole(shown.reduce((n, r) => n + stockVal(d, r.i.id), 0)) })}</td></tr>
            </tfoot>
          </table>
        </div>
      </div>
      <p className="bx-small bx-muted xs2i-note">{t('paceNote')}</p>
    </div>
  );
}
