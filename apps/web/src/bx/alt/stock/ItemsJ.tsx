import { Fragment, useState } from 'react';
import { onHand } from '../../data';
import { Icon } from '../../icons';
import { whole } from '../../Shell';
import type { AltProps } from '../kit';
import { cmp, Head, SortTh, useSort, useWords } from './bits';
import { whName } from './facts';
import { BranchPreview, Fig, freeAt, homeCrumbs, isPreviewBranch, lowAt, qtyAt, useS, valueAt, withBranches } from './s2ishared';

// Items J: many branches. A branch switch on top (buttons for a few, a list with a search for many); each item says in how many
// branches it is, where most of it is (the top two, the rest counted), and in how many it is low; a row opens to every branch with its
// stock, a total row, and "move from here". No column per warehouse, so 2 or 40 branches look the same. The sample has two
// warehouses: a preview switch adds seven sample branches (nothing saved).

type K = 'item' | 'here' | 'total' | 'branches' | 'top' | 'low';
const FEW = 4;

export function ItemsJ({ d: real, go }: AltProps) {
  const { t, ar } = useS();
  const { u } = useWords();
  const [preview, setPreview] = useState(false);
  const d = preview ? withBranches(real) : real;
  const [wh, setWh] = useState('');
  const [find, setFind] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [s, by] = useSort<K>(wh ? 'here' : 'low', false);
  const whs = d.warehouses;
  const pick = whs.some((w) => w.id === wh) ? wh : '';
  const rows = d.items.map((i) => {
    const per = whs.map((w) => ({ w, n: qtyAt(d, i.id, w.id), free: freeAt(d, i.id, w.id), low: lowAt(d, i, w.id) })).sort((a, b) => b.n - a.n);
    return { i, per, total: onHand(d, i.id), here: pick ? qtyAt(d, i.id, pick) : null, branches: per.filter((p) => p.n > 0).length, low: per.filter((p) => p.low).length };
  });
  type R = (typeof rows)[number];
  const val = (r: R): number | string | null => {
    switch (s.k) {
      case 'item': return ar ? r.i.nameAr : r.i.name;
      case 'here': return r.here ?? r.total;
      case 'total': return r.total;
      case 'branches': return r.branches;
      case 'top': return r.per[0]?.n ?? 0;
      default: return r.low;
    }
  };
  const needle = q.trim().toLowerCase();
  const shown = rows.filter((r) => !needle || `${r.i.sku} ${r.i.name} ${r.i.nameAr}`.toLowerCase().includes(needle)).sort((a, b) => cmp(val(a), val(b), s.up));
  const lowPairs = rows.reduce((n, r) => n + r.low, 0);
  const fl = find.trim().toLowerCase();
  const listed = whs.filter((w) => !fl || whName(d, w.id, ar).toLowerCase().includes(fl) || w.id === pick);
  const name = (id: string) => whName(d, id, ar);

  return (
    <div className="bx-page bx-wide xs2i-page">
      <Head go={go} crumbs={[...homeCrumbs(t), { label: t('items') }]} title={t('items')} titlePart="bxitems.title" actionsPart="bxitems.actions"
        sub={pick ? t('itemsJSubOne', { b: name(pick) }) : t('itemsJSubAll', { n: whs.length })}
        actions={<>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newTransfer')}><Icon name="truck" size={16} />{t('moveStock')}</button>
          <button type="button" className="bx-btn" onClick={() => go('/bx/soon/newItem')}><Icon name="plus" size={16} />{t('newItem')}</button>
        </>} />

      <section className="bx-panel xs2i-branchbar" data-part="bxitems.filters" aria-label={t('branch')}>
        <div className="xs2i-branchbar-row">
          <span className="xs2i-branchbar-l">{t('branchShown')}</span>
          {whs.length <= FEW ? (
            <div className="bx-seg" role="group" aria-label={t('branch')}>
              <button type="button" aria-pressed={!pick} className={!pick ? 'on' : undefined} onClick={() => setWh('')}>{t('allBranches')}</button>
              {whs.map((w) => <button key={w.id} type="button" aria-pressed={pick === w.id} className={pick === w.id ? 'on' : undefined} onClick={() => setWh(w.id)}>{name(w.id)}</button>)}
            </div>
          ) : (
            <>
              <label className="bx-search xs2i-search-sm"><Icon name="search" size={14} /><input type="search" value={find} maxLength={40} onChange={(e) => setFind(e.target.value)} placeholder={t('findBranch')} aria-label={t('findBranch')} /></label>
              <select className="xs2i-select" value={pick} onChange={(e) => setWh(e.target.value)} aria-label={t('branch')}>
                <option value="">{t('allBranchesN', { n: whs.length })}</option>
                {listed.map((w) => <option key={w.id} value={w.id}>{name(w.id)}</option>)}
              </select>
            </>
          )}
          <BranchPreview d={real} on={preview} set={(v) => { setPreview(v); setWh(''); setOpen(null); }} />
        </div>
        <label className="bx-search xs2i-search"><Icon name="search" size={16} /><input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={t('searchItems')} aria-label={t('searchItems')} /></label>
      </section>

      <section className="xs2i-figs" data-part="bxitems.band" aria-label={t('keyFigures')}>
        <Fig label={t('branchesLabel')} value={whs.length} says={preview ? t('withPreview') : t('yourWarehouses')} />
        <Fig label={pick ? t('valueHere') : t('stockValue')} value={whole(pick ? valueAt(d, pick) : whs.reduce((n, w) => n + valueAt(d, w.id), 0))} says={t('atCost')} />
        <Fig label={t('lowSpots')} value={lowPairs} tone={lowPairs ? 'warn' : 'ok'} says={t('lowSpotsSays')} />
      </section>

      <div className="bx-panel xs2i-tablebox" data-part="bxitems.table">
        <div className="xs2i-scroll">
          <table className="bx-table xs2i-table">
            <thead>
              <tr>
                <SortTh s={s} k="item" by={by}>{t('item')}</SortTh>
                {pick ? <SortTh s={s} k="here" by={by} num firstUp={false} title={name(pick)}>{t('here')}</SortTh> : null}
                <SortTh s={s} k="total" by={by} num firstUp={false} title={t('totalLong')}>{t('total')}</SortTh>
                <SortTh s={s} k="branches" by={by} num firstUp={false} title={t('inBranchesLong')}>{t('inBranches')}</SortTh>
                <SortTh s={s} k="top" by={by} firstUp={false} title={t('mostAtLong')}>{t('mostAt')}</SortTh>
                <SortTh s={s} k="low" by={by} num firstUp={false} title={t('lowInLong')}>{t('lowIn')}</SortTh>
                <th scope="col"><span className="bx-sr">{t('more')}</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const isOpen = open === r.i.id;
                const top = r.per.filter((p) => p.n > 0).slice(0, 2);
                const rest = r.branches - top.length;
                const hereLow = pick ? lowAt(d, r.i, pick) : false;
                return (
                  <Fragment key={r.i.id}>
                    <tr className={hereLow ? 'xs2i-need xs2i-need-low' : undefined}>
                      <td>
                        <a className="xs2i-name" href={`/bx/stock/items/${r.i.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/stock/items/${r.i.id}`); }}>{ar ? r.i.nameAr : r.i.name}</a>
                        <small className="xs2i-sub">{r.i.sku} · {u(r.i.uom)}</small>
                      </td>
                      {pick ? <td className="bx-num xs2i-nowrap"><b>{r.here}</b>{hereLow ? <small className="xs2i-sub xs2i-warnword">! {t('lowHere')}</small> : null}</td> : null}
                      <td className="bx-num xs2i-nowrap">{pick ? r.total : <b>{r.total}</b>}</td>
                      <td className="bx-num xs2i-nowrap">{t('nOfM', { n: r.branches, m: whs.length })}</td>
                      <td>
                        <div className="xs2i-where">
                          {top.map((p) => <span key={p.w.id} className="xs2i-where-chip">{name(p.w.id)} <b>{p.n}</b></span>)}
                          {rest > 0 ? <span className="bx-muted bx-small">{t('plusMore', { n: rest })}</span> : null}
                          {top.length ? null : <span className="xs2i-badword">✕ {t('nowhere')}</span>}
                        </div>
                      </td>
                      <td className="bx-num xs2i-nowrap">{r.low ? <span className="xs2i-warnword">! {r.low}</span> : <span className="xs2i-okword">✓ 0</span>}</td>
                      <td className="xs2i-nowrap">
                        <button type="button" className="bx-btn bx-btn-ghost bx-btn-sm" aria-expanded={isOpen} aria-controls={`xs2i-j-${r.i.id}`} onClick={() => setOpen(isOpen ? null : r.i.id)}>
                          {isOpen ? t('hideBranches') : t('everyBranch')}<Icon name="chevDown" size={14} className={isOpen ? 'xs2i-flip' : undefined} />
                        </button>
                      </td>
                    </tr>
                    {isOpen ? (
                      <tr className="xs2i-open-row" id={`xs2i-j-${r.i.id}`}>
                        <td colSpan={pick ? 7 : 6}>
                          <table className="bx-table xs2i-inner">
                            <thead><tr><th scope="col">{t('branch')}</th><th scope="col" className="bx-num">{t('onHand')}</th><th scope="col" className="bx-num">{t('free')}</th><th scope="col" className="bx-num">{t('share')}</th><th scope="col">{t('status')}</th><th scope="col"><span className="bx-sr">{t('more')}</span></th></tr></thead>
                            <tbody>
                              {r.per.map((p) => (
                                <tr key={p.w.id} className={p.w.id === pick ? 'xs2i-picked' : undefined}>
                                  <td>{name(p.w.id)}{isPreviewBranch(p.w.id) ? <small className="bx-muted"> · {t('sampleWord')}</small> : null}</td>
                                  <td className="bx-num">{p.n}</td>
                                  <td className="bx-num">{p.free}</td>
                                  <td className="bx-num bx-muted">{r.total ? `${Math.round((p.n / r.total) * 100)}%` : '—'}</td>
                                  <td>{p.n <= 0 ? <span className="xs2i-badword">✕ {t('none')}</span> : p.low ? <span className="xs2i-warnword">! {t('lowWord')}</span> : <span className="xs2i-okword">✓ {t('okWord')}</span>}</td>
                                  <td>{p.free > 0 ? <button type="button" className="bx-btn bx-btn-ghost bx-btn-sm" onClick={() => go('/bx/soon/newTransfer')}><Icon name="truck" size={14} />{t('moveFromHere')}</button> : null}</td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot><tr><th scope="row">{t('total')}</th><td className="bx-num"><b>{r.total}</b></td><td className="bx-num"><b>{r.per.reduce((n, p) => n + p.free, 0)}</b></td><td className="bx-num">100%</td><td colSpan={2} /></tr></tfoot>
                          </table>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
              {shown.length ? null : <tr><td colSpan={pick ? 7 : 6} className="bx-muted">{t('noRows')}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      <p className="bx-small bx-muted xs2i-note">{t('lowBranchNote')}</p>
    </div>
  );
}
