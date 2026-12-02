import { useState } from 'react';
import { COST, freeQty, onHand } from '../../data';
import { Icon } from '../../icons';
import { whole } from '../../Shell';
import type { AltProps } from '../kit';
import { cmp, Head, SortTh, useSort, useWords } from './bits';
import { isProblem, stateOf, whName } from './facts';
import { BranchPreview, Fig, homeCrumbs, lowAt, qtyAt, useS, valueAt, withBranches } from './s2ishared';

// Stock on hand H: Ben's pick D, done right for many branches (critique-stock.md, On hand D P1). The branches shown as columns are
// chosen (a list with ticks and a search; at first the four that hold the most value); the rest are summed in "Other branches", so
// the total is always right. The item column stays put while the table scrolls sideways. Totals both ways: a total per item, and per
// branch the stock value and how many items are low there. Low cells carry a sign and a word, not only a colour.

const START = 4;

export function OnHandH({ d: real, go }: AltProps) {
  const { t, ar } = useS();
  const { u } = useWords();
  const [preview, setPreview] = useState(false);
  const d = preview ? withBranches(real) : real;
  const [picked, setPicked] = useState<string[] | null>(null);
  const [chooser, setChooser] = useState(false);
  const [find, setFind] = useState('');
  const [q, setQ] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [s, by] = useSort<string>('value', false);
  const byValue = [...d.warehouses].sort((a, b) => valueAt(d, b.id) - valueAt(d, a.id));
  const cols = (picked ?? byValue.slice(0, START).map((w) => w.id)).filter((id) => d.warehouses.some((w) => w.id === id));
  const rest = d.warehouses.filter((w) => !cols.includes(w.id));
  const name = (id: string) => whName(d, id, ar);
  const otherQty = (itemId: string) => rest.reduce((n, w) => n + qtyAt(d, itemId, w.id), 0);
  const val = (itemId: string): number | string => {
    const it = d.items.find((x) => x.id === itemId)!;
    if (s.k === 'item') return ar ? it.nameAr : it.name;
    if (s.k === 'total') return onHand(d, itemId);
    if (s.k === 'free') return freeQty(d, itemId);
    if (s.k === 'other') return otherQty(itemId);
    if (s.k.startsWith('w:')) return qtyAt(d, itemId, s.k.slice(2));
    return onHand(d, itemId) * (COST[itemId] ?? 0);
  };
  const needle = q.trim().toLowerCase();
  const items = d.items
    .filter((i) => !needle || `${i.sku} ${i.name} ${i.nameAr}`.toLowerCase().includes(needle))
    .filter((i) => !lowOnly || cols.some((w) => lowAt(d, i, w)))
    .sort((a, b) => cmp(val(a.id), val(b.id), s.up));
  const toggle = (id: string) => setPicked(cols.includes(id) ? cols.filter((x) => x !== id) : [...cols, id]);
  const fl = find.trim().toLowerCase();
  const total = d.warehouses.reduce((n, w) => n + valueAt(d, w.id), 0);
  const lowCells = d.items.reduce((n, i) => n + d.warehouses.filter((w) => lowAt(d, i, w.id)).length, 0);
  const restLow = (itemId: string) => { const i = d.items.find((x) => x.id === itemId)!; return rest.filter((w) => lowAt(d, i, w.id)).length; };

  return (
    <div className="bx-page bx-wide xs2i-page">
      <Head go={go} crumbs={[...homeCrumbs(t), { label: t('stockOnHand') }]} title={t('stockOnHand')} titlePart="bxonhand.title" actionsPart="bxonhand.actions"
        sub={t('ohHSub', { n: d.warehouses.length, c: cols.length })}
        actions={<>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/stock/counts')}><Icon name="check" size={16} />{t('countStock')}</button>
          <button type="button" className="bx-btn" onClick={() => go('/bx/soon/newTransfer')}><Icon name="truck" size={16} />{t('moveStock')}</button>
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
        </>} />

      <section className="xs2i-figs" data-part="bxonhand.band" aria-label={t('keyFigures')}>
        <Fig label={t('branchesLabel')} value={d.warehouses.length} says={t('shownAsColumns', { n: cols.length })} />
        <Fig label={t('stockValue')} value={whole(total)} says={t('atCost')} />
        <Fig label={t('lowSpots')} value={lowCells} tone={lowCells ? 'bad' : 'ok'} says={t('lowSpotsSays')} onClick={() => setLowOnly(!lowOnly)} pressed={lowOnly} />
      </section>

      <section className="bx-panel xs2i-branchbar" data-part="bxonhand.filters" aria-label={t('branch')}>
        <div className="xs2i-branchbar-row">
          <button type="button" className="bx-btn" aria-expanded={chooser} aria-controls="xs2i-oh-chooser" onClick={() => setChooser(!chooser)}>
            <Icon name="filter" size={16} />{t('chooseBranches', { n: cols.length, m: d.warehouses.length })}<Icon name="chevDown" size={14} className={chooser ? 'xs2i-flip' : undefined} />
          </button>
          <label className="bx-search xs2i-search"><Icon name="search" size={16} /><input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={t('searchItems')} aria-label={t('searchItems')} /></label>
          <label className="xs2i-inline"><input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />{t('lowOnly')}</label>
          <BranchPreview d={real} on={preview} set={(v) => { setPreview(v); setPicked(null); }} />
        </div>
        {chooser ? (
          <div className="xs2i-chooser" id="xs2i-oh-chooser">
            <div className="xs2i-chooser-top">
              {d.warehouses.length > 6 ? <label className="bx-search xs2i-search-sm"><Icon name="search" size={14} /><input type="search" value={find} maxLength={40} onChange={(e) => setFind(e.target.value)} placeholder={t('findBranch')} aria-label={t('findBranch')} /></label> : null}
              <button type="button" className="bx-btn bx-btn-ghost bx-btn-sm" onClick={() => setPicked(null)}>{t('topByValue', { n: START })}</button>
              <button type="button" className="bx-btn bx-btn-ghost bx-btn-sm" onClick={() => setPicked(d.warehouses.map((w) => w.id))}>{t('tickAll')}</button>
              <button type="button" className="bx-btn bx-btn-ghost bx-btn-sm" onClick={() => setPicked([])}>{t('tickNone')}</button>
            </div>
            <ul className="xs2i-chooser-list">
              {byValue.filter((w) => !fl || name(w.id).toLowerCase().includes(fl)).map((w) => (
                <li key={w.id}><label><input type="checkbox" checked={cols.includes(w.id)} onChange={() => toggle(w.id)} /><span>{name(w.id)}</span><small className="bx-muted bx-num">{whole(valueAt(d, w.id))}</small></label></li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <div className="bx-panel xs2i-tablebox" data-part="bxonhand.table">
        <div className="xs2i-scroll xs2i-scroll-x">
          <table className="bx-table xs2i-table xs2i-grid">
            <thead>
              <tr>
                <SortTh s={s} k="item" by={by} className="xs2i-stick">{t('item')}</SortTh>
                {cols.map((w) => <SortTh key={w} s={s} k={`w:${w}`} by={by} num firstUp={false} title={name(w)} className="xs2i-whcol">{name(w)}</SortTh>)}
                {rest.length ? <SortTh s={s} k="other" by={by} num firstUp={false} title={rest.map((w) => name(w.id)).join(', ')}>{t('otherN', { n: rest.length })}</SortTh> : null}
                <SortTh s={s} k="total" by={by} num firstUp={false}>{t('total')}</SortTh>
                <SortTh s={s} k="free" by={by} num firstUp={false} title={t('freeLong')}>{t('free')}</SortTh>
                <SortTh s={s} k="value" by={by} num firstUp={false}>{t('value')}</SortTh>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <th scope="row" className="xs2i-stick">
                    <a className="xs2i-name" href={`/bx/stock/items/${i.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/stock/items/${i.id}`); }}>{ar ? i.nameAr : i.name}</a>
                    <small className="xs2i-sub">{i.sku} · {u(i.uom)}</small>
                  </th>
                  {cols.map((w) => {
                    // One verdict per branch (stateOf with the branch, from stockVerdict): ✕ out, ! low or runs out soon, ~ watch.
                    const n = qtyAt(d, i.id, w);
                    const st = stateOf(d, i, w);
                    const low = isProblem(st);
                    return <td key={w} className={`bx-num xs2i-nowrap${n <= 0 ? ' xs2i-cell-out' : low ? ' xs2i-cell-low' : st === 'watch' ? ' xs2i-cell-watch' : ''}`} title={n <= 0 ? t('noneHere') : st === 'soon' ? t('soonWord') : low ? t('lowHereLong') : st === 'watch' ? t('watchWord') : undefined}>{n <= 0 ? `✕ ${n}` : low ? `! ${n}` : st === 'watch' ? `~ ${n}` : n}</td>;
                  })}
                  {rest.length ? <td className="bx-num xs2i-nowrap bx-muted">{otherQty(i.id)}{restLow(i.id) ? <small className="xs2i-sub xs2i-badword">! {t('lowInN', { n: restLow(i.id) })}</small> : null}</td> : null}
                  <td className="bx-num xs2i-nowrap"><b>{onHand(d, i.id)}</b></td>
                  <td className="bx-num xs2i-nowrap">{freeQty(d, i.id)}</td>
                  <td className="bx-num xs2i-nowrap">{whole(onHand(d, i.id) * (COST[i.id] ?? 0))}</td>
                </tr>
              ))}
              {items.length ? null : <tr><td colSpan={cols.length + (rest.length ? 5 : 4)} className="bx-muted">{t('noRows')}</td></tr>}
            </tbody>
            <tfoot>
              <tr className="xs2i-total">
                <th scope="row" className="xs2i-stick">{t('valueRow')}</th>
                {cols.map((w) => <td key={w} className="bx-num xs2i-nowrap">{whole(valueAt(d, w))}</td>)}
                {rest.length ? <td className="bx-num xs2i-nowrap">{whole(rest.reduce((n, w) => n + valueAt(d, w.id), 0))}</td> : null}
                <td /><td />
                <td className="bx-num xs2i-nowrap"><b>{whole(total)}</b></td>
              </tr>
              <tr>
                <th scope="row" className="xs2i-stick">{t('lowItemsRow')}</th>
                {cols.map((w) => { const n = d.items.filter((i) => lowAt(d, i, w)).length; return <td key={w} className="bx-num">{n ? <span className="xs2i-badword">! {n}</span> : <span className="xs2i-okword">✓ 0</span>}</td>; })}
                {rest.length ? <td className="bx-num">{rest.reduce((n, w) => n + d.items.filter((i) => lowAt(d, i, w.id)).length, 0)}</td> : null}
                <td colSpan={3} />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      <p className="bx-small bx-muted xs2i-note">{t('lowBranchNote')}{preview ? ` ${t('previewOn')}` : ''}</p>
    </div>
  );
}
