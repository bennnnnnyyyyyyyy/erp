import { Fragment, useState } from 'react';
import { COST } from '../../data';
import { Icon } from '../../icons';
import { whole } from '../../Shell';
import type { AltProps } from '../kit';
import { cmp, Head, SortTh, useSort, useWords } from './bits';
import { whName } from './facts';
import { BranchPreview, Fig, homeCrumbs, isPreviewBranch, qtyAt, soldIn, useS, valueAt, withBranches } from './s2ishared';

// Stock on hand J: the money in stock, by branch. One row per branch (2 or 40 look the same): the value at cost, its share as a bar,
// and the part of it that did not sell from that branch in the last 30 days ("slow"), drawn darker in the same bar and said in words.
// A row opens to the branch's items by value. Beside it, the slow stock by item: what to sell, move or stop buying.

type K = 'wh' | 'value' | 'share' | 'items' | 'slow';

export function OnHandJ({ d: real, go }: AltProps) {
  const { t, ar } = useS();
  const { u } = useWords();
  const [preview, setPreview] = useState(false);
  const d = preview ? withBranches(real) : real;
  const [open, setOpen] = useState<string | null>(null);
  const [s, by] = useSort<K>('value', false);
  const name = (id: string) => whName(d, id, ar);
  const slowAt = (itemId: string, wh: string) => qtyAt(d, itemId, wh) > 0 && soldIn(d, itemId, 30, 0, wh) === 0;
  const total = d.warehouses.reduce((n, w) => n + valueAt(d, w.id), 0);
  const rows = d.warehouses.map((w) => {
    const its = d.items.map((i) => ({ i, n: qtyAt(d, i.id, w.id), v: qtyAt(d, i.id, w.id) * (COST[i.id] ?? 0), slow: slowAt(i.id, w.id), sold: soldIn(d, i.id, 30, 0, w.id) })).filter((x) => x.n > 0).sort((a, b) => b.v - a.v);
    const value = valueAt(d, w.id);
    return { w, its, value, share: total ? value / total : 0, slow: its.filter((x) => x.slow).reduce((n, x) => n + x.v, 0) };
  });
  type R = (typeof rows)[number];
  const val = (r: R): number | string => (s.k === 'wh' ? name(r.w.id) : s.k === 'items' ? r.its.length : s.k === 'slow' ? r.slow : r.value);
  const list = [...rows].sort((a, b) => cmp(val(a), val(b), s.up));
  const maxV = Math.max(1, ...rows.map((r) => r.value));
  const slowAll = rows.reduce((n, r) => n + r.slow, 0);
  const top = [...rows].sort((a, b) => b.value - a.value)[0];
  const said = top ? t('valueSays', { v: whole(top.value), p: Math.round(top.share * 100), b: name(top.w.id), s: whole(slowAll) }) : '';
  const slowItems = d.items.map((i) => {
    const per = d.warehouses.filter((w) => slowAt(i.id, w.id));
    return { i, v: per.reduce((n, w) => n + qtyAt(d, i.id, w.id) * (COST[i.id] ?? 0), 0), n: per.reduce((n, w) => n + qtyAt(d, i.id, w.id), 0), where: per.length };
  }).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);

  return (
    <div className="bx-page bx-wide xs2i-page">
      <Head go={go} crumbs={[...homeCrumbs(t), { label: t('stockOnHand') }]} title={t('valueTitle')} titlePart="bxonhand.title" actionsPart="bxonhand.actions"
        sub={said}
        actions={<>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newTransfer')}><Icon name="truck" size={16} />{t('moveStock')}</button>
          <button type="button" className="bx-btn" onClick={() => go('/bx/stock/counts')}><Icon name="check" size={16} />{t('countStock')}</button>
        </>} />

      <section className="xs2i-figs" data-part="bxonhand.band" aria-label={t('keyFigures')}>
        <Fig label={t('stockValue')} value={whole(total)} says={t('atCost')} />
        <Fig label={t('slowValue')} value={whole(slowAll)} tone={slowAll ? 'warn' : 'ok'} says={total ? t('slowShare', { p: Math.round((slowAll / total) * 100) }) : undefined} />
        <Fig label={t('branchesLabel')} value={d.warehouses.length} says={preview ? t('withPreview') : t('yourWarehouses')} />
      </section>

      <div className="xs2i-tools" data-part="bxonhand.filters">
        <p className="xs2i-legend"><span className="xs2i-vbar-key" aria-hidden="true"><i /><em /></span>{t('valueLegend')}</p>
        <BranchPreview d={real} on={preview} set={(v) => { setPreview(v); setOpen(null); }} />
      </div>

      <div className="xs2i-split">
        <div className="bx-panel xs2i-tablebox" data-part="bxonhand.table">
          <div className="xs2i-scroll">
            <table className="bx-table xs2i-table">
              <thead><tr>
                <SortTh s={s} k="wh" by={by}>{t('branch')}</SortTh>
                <SortTh s={s} k="value" by={by} num firstUp={false}>{t('value')}</SortTh>
                <SortTh s={s} k="share" by={by} firstUp={false} title={t('shareLong')}>{t('share')}</SortTh>
                <SortTh s={s} k="items" by={by} num firstUp={false} title={t('itemsHereLong')}>{t('itemsHere')}</SortTh>
                <SortTh s={s} k="slow" by={by} num firstUp={false} title={t('slowLong')}>{t('slow')}</SortTh>
                <th scope="col"><span className="bx-sr">{t('more')}</span></th>
              </tr></thead>
              <tbody>
                {list.map((r) => {
                  const isOpen = open === r.w.id;
                  return (
                    <Fragment key={r.w.id}>
                      <tr className={r.value && r.slow / r.value >= 0.5 ? 'xs2i-need xs2i-need-low' : undefined}>
                        <td>{name(r.w.id)}{isPreviewBranch(r.w.id) ? <small className="bx-muted"> · {t('sampleWord')}</small> : null}</td>
                        <td className="bx-num xs2i-nowrap"><b>{whole(r.value)}</b></td>
                        <td>
                          <span className="xs2i-vbar" title={t('vbarTitle', { p: Math.round(r.share * 100), s: whole(r.slow) })}>
                            <span className="xs2i-vbar-track" aria-hidden="true">
                              <span className="xs2i-vbar-fill" style={{ inlineSize: `${(r.value / maxV) * 100}%` }}>
                                <span className="xs2i-vbar-slow" style={{ inlineSize: `${r.value ? (r.slow / r.value) * 100 : 0}%` }} />
                              </span>
                            </span>
                            <small>{Math.round(r.share * 100)}%</small>
                          </span>
                        </td>
                        <td className="bx-num">{r.its.length}</td>
                        <td className="bx-num xs2i-nowrap">{r.slow ? <span className="xs2i-warnword">! {whole(r.slow)}</span> : <span className="xs2i-okword">✓ 0</span>}</td>
                        <td className="xs2i-nowrap">
                          <button type="button" className="bx-btn bx-btn-ghost bx-btn-sm" aria-expanded={isOpen} aria-controls={`xs2i-oj-${r.w.id}`} onClick={() => setOpen(isOpen ? null : r.w.id)}>
                            {isOpen ? t('hideItems') : t('showItems')}<Icon name="chevDown" size={14} className={isOpen ? 'xs2i-flip' : undefined} />
                          </button>
                        </td>
                      </tr>
                      {isOpen ? (
                        <tr className="xs2i-open-row" id={`xs2i-oj-${r.w.id}`}>
                          <td colSpan={6}>
                            <table className="bx-table xs2i-inner">
                              <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('onHand')}</th><th scope="col" className="bx-num">{t('value')}</th><th scope="col" className="bx-num" title={t('soldHereLong')}>{t('soldHere')}</th><th scope="col">{t('status')}</th></tr></thead>
                              <tbody>
                                {r.its.map((x) => (
                                  <tr key={x.i.id}>
                                    <td><a className="xs2i-name" href={`/bx/stock/items/${x.i.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/stock/items/${x.i.id}`); }}>{ar ? x.i.nameAr : x.i.name}</a></td>
                                    <td className="bx-num">{x.n} <small className="bx-muted">{u(x.i.uom)}</small></td>
                                    <td className="bx-num">{whole(x.v)}</td>
                                    <td className="bx-num">{x.sold}</td>
                                    <td>{x.slow ? <span className="xs2i-warnword">! {t('slowWord')}</span> : <span className="xs2i-okword">✓ {t('sellsWord')}</span>}</td>
                                  </tr>
                                ))}
                                {r.its.length ? null : <tr><td colSpan={5} className="bx-muted">{t('emptyBranch')}</td></tr>}
                              </tbody>
                              <tfoot><tr><th scope="row">{t('total')}</th><td /><td className="bx-num"><b>{whole(r.value)}</b></td><td colSpan={2} /></tr></tfoot>
                            </table>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
              <tfoot><tr className="xs2i-total"><th scope="row">{t('total')}</th><td className="bx-num"><b>{whole(total)}</b></td><td>100%</td><td /><td className="bx-num">{whole(slowAll)}</td><td /></tr></tfoot>
            </table>
          </div>
        </div>

        <aside className="bx-panel xs2i-side" data-part="bxonhand.side" aria-labelledby="xs2i-oj-slow">
          <h2 className="bx-h3" id="xs2i-oj-slow">{t('slowItems')}</h2>
          <p className="bx-small bx-muted">{t('slowItemsHint')}</p>
          {slowItems.length ? (
            <ol className="xs2i-slowlist">
              {slowItems.map((x) => (
                <li key={x.i.id}>
                  <a className="xs2i-name" href={`/bx/stock/items/${x.i.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/stock/items/${x.i.id}`); }}>{ar ? x.i.nameAr : x.i.name}</a>
                  <span className="bx-num"><b>{whole(x.v)}</b></span>
                  <small className="bx-muted">{t('slowWhere', { n: x.n, u: u(x.i.uom), b: x.where })}</small>
                </li>
              ))}
            </ol>
          ) : <p className="xs2i-okword">✓ {t('noSlow')}</p>}
        </aside>
      </div>
      <p className="bx-small bx-muted xs2i-note">{t('slowNote')}</p>
    </div>
  );
}
