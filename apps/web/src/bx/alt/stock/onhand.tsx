import { Fragment, useState } from 'react';
import { api } from '../../../lib/api';
import { COST, type Count, type Data, errText, freeQty, type Item, onHand } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import { type AltProps, useW } from '../kit';
import { cmp, Head, HoldMark, signed, SortTh, To, useSort, useWords } from './bits';
import { incoming, isHold, outgoing, sellable, whName } from './facts';
import { W, type WKey } from './words';

// Stock on hand, three new versions (Ben, 2 Dec 2026):
//   E  Dynamics 365 on-hand list: a filter pane, a "show by" choice of dimensions, the quantity columns from physical to total
//      available, and a drill into the movements behind a number.
//   F  Shopify-style inventory by location: one warehouse at a time, the stock split into unavailable / reserved / available, and a
//      count typed in place that goes for approval (the real count request; a second person approves it before stock changes).
//   G  Odoo-style pivot: rows, columns and the measure are chosen; totals both ways; a cell opens the movements behind it.

const MOVE: Record<string, WKey> = { receipt: 'mvIn', issue: 'mvOut', transfer_out: 'mvTransferOut', transfer_in: 'mvTransferIn' };
const crumbs = (t: ReturnType<typeof useW<typeof W>>['t']) => [{ label: t('stock'), to: '/bx/stock/items' }, { label: t('stockOnHand') }];
const iname = (i: Item, ar: boolean) => (ar ? i.nameAr : i.name);

/** The movements behind one number: an item, in one warehouse or all. */
function Moves({ d, itemId, wh, go }: { d: Data; itemId: string; wh?: string; go: AltProps['go'] }) {
  const { t, ar } = useW(W);
  const f = useFmt();
  const ms = d.ledger.filter((m) => m.itemId === itemId && (!wh || m.warehouseId === wh)).sort((a, b) => b.postedAt.localeCompare(a.postedAt)).slice(0, 8);
  if (!ms.length) return <p className="bx-small bx-muted">{t('noMovesHere')}</p>;
  return (
    <table className="bx-table xk-moves">
      <thead><tr><th scope="col">{t('date')}</th><th scope="col">{t('movement')}</th><th scope="col">{t('warehouse')}</th><th scope="col">{t('reference')}</th><th scope="col" className="bx-num">{t('qty')}</th></tr></thead>
      <tbody>{ms.map((m) => (
        <tr key={m.id}><td>{f.date(m.postedAt)}</td><td>{t(MOVE[m.kind] ?? 'mvIn')}</td><td>{whName(d, m.warehouseId, ar)}</td>
          <td>{m.requestId ? <To go={go} to={`/bx/stock/requests/${m.requestId}`}>{m.requestNumber ?? m.ref ?? '—'}</To> : <span className="bx-muted">{m.ref ?? '—'}</span>}</td>
          <td className={`bx-num ${m.qty < 0 ? 'bx-bad' : 'bx-good'}`}>{signed(m.qty)}</td></tr>
      ))}</tbody>
    </table>
  );
}

/** Many warehouses (Ben: "consider people with a lot of branches"): past this many, lists of warehouses get a search box, and the
 *  one-warehouse picker becomes a drop-down list instead of tabs. */
const MANY = 5;

// ---------------------------------------------------------------- E: on-hand list with dimensions
type EKey = 'item' | 'wh' | 'phys' | 'res' | 'avail' | 'onOrder' | 'out' | 'total' | 'value';
export function OnHandE({ d, go }: AltProps) {
  const { t, ar } = useW(W);
  const { p, u } = useWords();
  const [sort, sortBy] = useSort<EKey>('item');
  const [whFind, setWhFind] = useState('');
  const [byWh, setByWh] = useState(true);
  const [paneOpen, setPaneOpen] = useState(true);
  const [text, setText] = useState('');
  const [whs, setWhs] = useState<Set<string>>(() => new Set(d.warehouses.map((w) => w.id)));
  const [hideZero, setHideZero] = useState(true);
  const [onlyLow, setOnlyLow] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const q = text.trim().toLowerCase();
  const items = d.items.filter((i) => (!q || `${i.sku} ${i.name} ${i.nameAr}`.toLowerCase().includes(q)) && (!onlyLow || (i.reorderLevel !== null && onHand(d, i.id) <= i.reorderLevel)));
  const inWh = [...whs];
  type Row = { key: string; i: Item; wh?: string; phys: number; res: number; avail: number; hold: number; onOrder: number; out: number; total: number; value: number };
  const rowFor = (i: Item, list: string[], wh?: string): Row => {
    const s = (f: (w: string) => number) => list.reduce((n, w) => n + f(w), 0);
    const phys = s((w) => onHand(d, i.id, w)), avail = s((w) => freeQty(d, i.id, w)), hold = s((w) => (isHold(d, w) ? onHand(d, i.id, w) : 0));
    const onOrder = s((w) => incoming(d, i.id, w)), out = s((w) => outgoing(d, i.id, w));
    return { key: `${i.id}${wh ? `-${wh}` : ''}`, i, wh, phys, res: phys - avail, avail, hold, onOrder, out, total: s((w) => sellable(d, i.id, w)) + onOrder - out, value: phys * (COST[i.id] ?? 0) };
  };
  const sv = (r: Row): number | string => (sort.k === 'item' ? iname(r.i, ar) : sort.k === 'wh' ? (r.wh ? whName(d, r.wh, ar) : '') : r[sort.k]);
  const rows: Row[] = (byWh ? items.flatMap((i) => inWh.map((w) => rowFor(i, [w], w))) : items.map((i) => rowFor(i, inWh)))
    .filter((r) => !hideZero || r.phys || r.onOrder || r.out)
    .sort((a, b) => cmp(sv(a), sv(b), sort.up) || iname(a.i, ar).localeCompare(iname(b.i, ar)) || (a.wh && b.wh ? whName(d, a.wh, ar).localeCompare(whName(d, b.wh, ar)) : 0));
  const wq = whFind.trim().toLowerCase();
  const whList = [...d.warehouses].sort((a, b) => whName(d, a.id, ar).localeCompare(whName(d, b.id, ar)))
    .filter((w) => !wq || `${w.name} ${w.nameAr ?? ''}`.toLowerCase().includes(wq));
  const many = d.warehouses.length > MANY;
  const valueTotal = rows.reduce((s, r) => s + r.value, 0);
  const flip = (w: string) => { const n = new Set(whs); if (n.has(w)) n.delete(w); else n.add(w); setWhs(n); };
  const filtersOn = (q ? 1 : 0) + (whs.size < d.warehouses.length ? 1 : 0) + (onlyLow ? 1 : 0);
  const cols = byWh ? 10 : 9;

  return (
    <div className="bx-page bx-wide xk-oe">
      <Head go={go} crumbs={crumbs(t)} titlePart="bxonhand.title" actionsPart="bxonhand.actions" title={t('onHandList')} sub={t('onHandListSub')}
        actions={<>
          <button type="button" className="bx-btn" aria-expanded={paneOpen} onClick={() => setPaneOpen(!paneOpen)}><Icon name="filter" size={16} />{t('filters')}{filtersOn ? ` (${filtersOn})` : ''}</button>
          <button type="button" className="bx-btn" onClick={() => go('/bx/soon/newTransfer')}><Icon name="truck" size={16} />{t('moveStock')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/stock/counts')}><Icon name="check" size={16} />{t('countStock')}</button>
        </>} />
      <div className="xk-dims" role="group" aria-label={t('showBy')} data-part="bxonhand.views">
        <span className="bx-small bx-muted">{t('showBy')}</span>
        <label className="xk-check"><input type="checkbox" checked disabled />{t('item')}</label>
        <label className="xk-check"><input type="checkbox" checked={byWh} onChange={(e) => setByWh(e.target.checked)} />{t('warehouse')}</label>
        <span className="bx-small bx-muted">{t('dimsHint')}</span>
      </div>
      <div className={`xk-oe-body${paneOpen ? '' : ' closed'}`}>
        {paneOpen ? (
          <aside className="bx-panel xk-oe-pane" data-part="bxonhand.filters" aria-label={t('filters')}>
            <label className="xk-field">{t('nameOrCode')}<input type="search" value={text} onChange={(e) => setText(e.target.value)} /></label>
            <fieldset className="xk-field xk-oe-whs"><legend>{t('warehouses')} <small className="bx-muted">{t('whShown', { n: whs.size, m: d.warehouses.length })}</small></legend>
              {many ? (
                <>
                  <input type="search" value={whFind} onChange={(e) => setWhFind(e.target.value)} aria-label={t('findWarehouse')} placeholder={t('findWarehouse')} />
                  <span className="xk-acts">
                    <button type="button" className="bx-btn bx-btn-ghost xk-tiny" onClick={() => setWhs(new Set(d.warehouses.map((w) => w.id)))}>{t('allNone')}</button>
                    <button type="button" className="bx-btn bx-btn-ghost xk-tiny" onClick={() => setWhs(new Set())}>{t('noneTicked')}</button>
                  </span>
                </>
              ) : null}
              <div className="xk-oe-whlist">{whList.map((w) => <label key={w.id} className="xk-check"><input type="checkbox" checked={whs.has(w.id)} onChange={() => flip(w.id)} />{whName(d, w.id, ar)}{isHold(d, w.id) ? <> <HoldMark /></> : null}</label>)}</div>
            </fieldset>
            <label className="xk-check"><input type="checkbox" checked={hideZero} onChange={(e) => setHideZero(e.target.checked)} />{t('hideZero')}</label>
            <label className="xk-check"><input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} />{t('onlyLow')}</label>
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => { setText(''); setWhFind(''); setWhs(new Set(d.warehouses.map((w) => w.id))); setOnlyLow(false); setHideZero(true); }}>{t('clearAll')}</button>
          </aside>
        ) : null}
        <div className="bx-panel bx-tablewrap" data-part="bxonhand.table">
          <table className="bx-table xk-oe-table">
            <thead><tr>
              <th scope="col"><span className="bx-sr">{t('open')}</span></th><SortTh s={sort} k="item" by={sortBy}>{t('item')}</SortTh>{byWh ? <SortTh s={sort} k="wh" by={sortBy}>{t('warehouse')}</SortTh> : null}
              <SortTh s={sort} k="phys" by={sortBy} num firstUp={false} title={t('physLong')}>{t('physical')}</SortTh><SortTh s={sort} k="res" by={sortBy} num firstUp={false}>{t('reserved')}</SortTh><SortTh s={sort} k="avail" by={sortBy} num firstUp={false} title={t('availPhysLong')}>{t('availPhys')}</SortTh>
              <SortTh s={sort} k="onOrder" by={sortBy} num firstUp={false}>{t('onOrder')}</SortTh><SortTh s={sort} k="out" by={sortBy} num firstUp={false}>{t('orderedOut')}</SortTh><SortTh s={sort} k="total" by={sortBy} num title={t('totalAvailLong')}>{t('totalAvail')}</SortTh><SortTh s={sort} k="value" by={sortBy} num firstUp={false}>{t('stockValue')}</SortTh>
            </tr></thead>
            <tbody>{rows.map((r) => (
              <Fragment key={r.key}>
                <tr className={open === r.key ? 'xk-open' : undefined}>
                  <td><button type="button" className="bx-btn bx-btn-ghost xk-tiny" aria-expanded={open === r.key} aria-label={t('showMoves', { name: iname(r.i, ar) })} onClick={() => setOpen(open === r.key ? null : r.key)}><Icon name={open === r.key ? 'chevDown' : ar ? 'chevStart' : 'chevEnd'} size={14} /></button></td>
                  <td className="xk-name"><To go={go} to={`/bx/stock/items/${r.i.id}`}>{iname(r.i, ar)}</To><small className="xk-block bx-muted">{r.i.sku} · {u(r.i.uom)}</small></td>
                  {byWh ? <td className="xk-name">{whName(d, r.wh!, ar)}{isHold(d, r.wh!) ? <> <HoldMark /></> : null}</td> : null}
                  <td className="bx-num">{r.phys}</td><td className="bx-num">{r.res || ''}</td><td className="bx-num">{r.avail}{r.hold ? <small className="xk-block bx-muted">⛔ {t('nInHold', { n: r.hold })}</small> : null}</td>
                  <td className="bx-num bx-good">{r.onOrder ? `+${r.onOrder}` : ''}</td><td className="bx-num bx-bad">{r.out ? `-${r.out}` : ''}</td>
                  <td className={`bx-num${r.total < 0 ? ' bx-bad' : ''}`}><b>{r.total}</b></td><td className="bx-num">{whole(r.value)}</td>
                </tr>
                {open === r.key ? <tr className="xk-drill"><td colSpan={cols}><p className="bx-h3">{t('movesBehind')}</p><Moves d={d} itemId={r.i.id} wh={r.wh} go={go} /></td></tr> : null}
              </Fragment>
            ))}</tbody>
            <tfoot><tr><td colSpan={byWh ? 3 : 2}>{p('rows', rows.length)}</td><td colSpan={6} className="bx-small bx-muted xk-name">{t('noQtyTotal')}</td><td className="bx-num" title={t('valueTotalOnly')}><b>{whole(valueTotal)}</b></td></tr></tfoot>
          </table>
          {!rows.length ? <p className="bx-muted xk-pad">{t('noResults')}</p> : null}
        </div>
      </div>
      <p className="bx-small bx-muted xk-pad">{t('onHandHow')}</p>
    </div>
  );
}

// ---------------------------------------------------------------- F: by location, count in place
const REASONS: WKey[] = ['rsMonthly', 'rsDamaged', 'rsFound', 'rsOther'];
type FKey = 'item' | 'unavail' | 'res' | 'avail' | 'have' | 'inc';
export function OnHandF({ d, go, reload }: AltProps) {
  const { t, ar } = useW(W);
  const { u } = useWords();
  const [sort, sortBy] = useSort<FKey>('item');
  const [loc, setLoc] = useState<string>(d.warehouses[0]?.id ?? 'all');
  const [count, setCount] = useState<{ itemId: string; qty: string; reason: WKey } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const one = loc === 'all' ? undefined : loc;
  const hold = one ? isHold(d, one) : false;
  const rows = d.items.map((i) => {
    const have = onHand(d, i.id, one);
    const unavail = one ? (hold ? have : 0) : d.warehouses.filter((w) => isHold(d, w.id)).reduce((n, w) => n + onHand(d, i.id, w.id), 0);
    const res = have - freeQty(d, i.id, one);
    return { i, have, unavail, res, avail: sellable(d, i.id, one), inc: incoming(d, i.id, one), waiting: d.counts.find((c: Count) => c.status === 'submitted' && c.itemId === i.id && (!one || c.warehouseId === one)) };
  }).sort((a, b) => cmp(sort.k === 'item' ? iname(a.i, ar) : a[sort.k], sort.k === 'item' ? iname(b.i, ar) : b[sort.k], sort.up) || a.i.sku.localeCompare(b.i.sku));
  const send = () => {
    if (!count || !one) return;
    const n = Number(count.qty);
    if (count.qty.trim() === '' || !Number.isInteger(n) || n < 0) { setMsg({ ok: false, text: t('countWhole') }); return; }
    setBusy(true);
    void api<Count>('/v1/inventory/adjustments', { method: 'POST', body: JSON.stringify({ itemId: count.itemId, warehouseId: one, countedQty: n, reason: t(count.reason) }) }).then(
      (c) => { setBusy(false); setCount(null); setMsg({ ok: true, text: t('countSent', { n: c.number }) }); reload(); },
      (e) => { setBusy(false); setMsg({ ok: false, text: t('failed', { why: errText(e) }) }); },
    );
  };
  const tabs = [{ id: 'all', label: t('allLocations'), hold: false }, ...d.warehouses.map((w) => ({ id: w.id, label: whName(d, w.id, ar), hold: isHold(d, w.id) }))];
  // Many warehouses: a drop-down list (for sale first, then hold areas, each by name) instead of a long row of tabs.
  const many = d.warehouses.length > MANY;
  const byName = (hold: boolean) => tabs.slice(1).filter((x) => x.hold === hold).sort((a, b) => a.label.localeCompare(b.label));
  const pickLoc = (v: string) => { setLoc(v); setCount(null); };

  return (
    <div className="bx-page bx-wide xk-of2">
      <Head go={go} crumbs={crumbs(t)} titlePart="bxonhand.title" actionsPart="bxonhand.actions" title={t('inventory')} sub={t('inventorySub')}
        actions={<>
          <button type="button" className="bx-btn" onClick={() => go('/bx/stock/counts')}>{t('countsWaiting', { n: d.counts.filter((c) => c.status === 'submitted').length })}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newTransfer')}><Icon name="truck" size={16} />{t('moveStock')}</button>
        </>} />
      {many ? (
        <div className="xk-of2-pick" data-part="bxonhand.views">
          <label>{t('pickWarehouse')}
            <select value={loc} onChange={(e) => pickLoc(e.target.value)}>
              <option value="all">{t('allLocations')}</option>
              <optgroup label={t('forSale')}>{byName(false).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>
              {byName(true).length ? <optgroup label={t('hold')}>{byName(true).map((x) => <option key={x.id} value={x.id}>{t('holdOption', { name: x.label })}</option>)}</optgroup> : null}
            </select>
          </label>
          {hold ? <HoldMark /> : null}
        </div>
      ) : (
        <div className="xk-tabs" role="tablist" aria-label={t('warehouses')} data-part="bxonhand.views">
          {tabs.map((x) => <button key={x.id} type="button" role="tab" aria-selected={loc === x.id} onClick={() => pickLoc(x.id)}>{x.label}{x.hold ? <> <HoldMark /></> : null}</button>)}
        </div>
      )}
      {msg ? <p className={`bx-note ${msg.ok ? 'bx-note-ok' : 'bx-note-bad'}`} role="status">{msg.ok ? '✓ ' : '✕ '}{msg.text}</p> : null}
      {hold ? <p className="bx-note bx-note-info">⛔ {t('holdLong')}</p> : null}
      {!one ? <p className="bx-small bx-muted">{t('pickOneToCount')}</p> : null}
      <div className="bx-panel bx-tablewrap" data-part="bxonhand.table">
        <table className="bx-table xk-of2-table">
          <thead><tr>
            <SortTh s={sort} k="item" by={sortBy}>{t('item')}</SortTh><SortTh s={sort} k="unavail" by={sortBy} num firstUp={false} title={t('unavailLong')}>{t('unavailable')}</SortTh><SortTh s={sort} k="res" by={sortBy} num firstUp={false}>{t('reserved')}</SortTh>
            <SortTh s={sort} k="avail" by={sortBy} num firstUp={false}>{t('freeToSell')}</SortTh><SortTh s={sort} k="have" by={sortBy} num firstUp={false}>{t('onHand')}</SortTh><SortTh s={sort} k="inc" by={sortBy} num firstUp={false}>{t('onTheWay')}</SortTh><th scope="col"><span className="bx-sr">{t('count')}</span></th>
          </tr></thead>
          <tbody>{rows.map((r) => {
            const c = count?.itemId === r.i.id ? count : null;
            const diff = c && c.qty.trim() !== '' && Number.isFinite(Number(c.qty)) ? Number(c.qty) - r.have : null;
            return (
              <Fragment key={r.i.id}>
                <tr>
                  <td className="xk-name"><To go={go} to={`/bx/stock/items/${r.i.id}`}>{iname(r.i, ar)}</To><small className="xk-block bx-muted">{r.i.sku} · {u(r.i.uom)}</small></td>
                  <td className="bx-num">{r.unavail ? <>⛔ {r.unavail}</> : <span className="bx-muted">0</span>}</td><td className="bx-num">{r.res || <span className="bx-muted">0</span>}</td>
                  <td className="bx-num"><b>{r.avail}</b></td><td className="bx-num">{r.have}</td><td className="bx-num">{r.inc ? `+${r.inc}` : <span className="bx-muted">0</span>}</td>
                  <td className="xk-of2-act">{r.waiting ? <To go={go} to={`/bx/stock/counts/${r.waiting.id}`}><span className="bx-badge bx-badge-warn">! {t('countWaiting', { n: r.waiting.number })}</span></To>
                    : <button type="button" className="bx-btn" disabled={!one} aria-expanded={!!c} onClick={() => { setMsg(null); setCount(c ? null : { itemId: r.i.id, qty: String(r.have), reason: 'rsMonthly' }); }}>{t('count')}</button>}</td>
                </tr>
                {c ? (
                  <tr className="xk-drill"><td colSpan={7}>
                    <div className="xk-of2-count">
                      <label>{t('countedQty', { u: u(r.i.uom) })}<input type="number" min={0} step={1} inputMode="numeric" value={c.qty} onChange={(e) => setCount({ ...c, qty: e.target.value })} /></label>
                      <label>{t('reason')}<select value={c.reason} onChange={(e) => setCount({ ...c, reason: e.target.value as WKey })}>{REASONS.map((k) => <option key={k} value={k}>{t(k)}</option>)}</select></label>
                      <p className="xk-of2-diff" aria-live="polite">{t('inBooks')}: <b>{r.have}</b> · {t('difference')}: <b className={diff && diff < 0 ? 'bx-bad' : diff ? 'bx-good' : undefined}>{diff === null ? '—' : signed(diff)}</b></p>
                      <span className="xk-acts">
                        <button type="button" className="bx-btn bx-btn-primary" disabled={busy || !diff} onClick={send}>{busy ? t('sending') : t('sendForApproval')}</button>
                        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setCount(null)}>{t('cancel')}</button>
                      </span>
                    </div>
                    <p className="bx-small bx-muted">{diff === 0 ? t('countSame') : t('countRule')}</p>
                  </td></tr>
                ) : null}
              </Fragment>
            );
          })}</tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- G: pivot
type Dim = 'item' | 'wh' | 'none';
type Measure = 'onHand' | 'free' | 'reserved' | 'value';
const MEASURES: { k: Measure; label: WKey }[] = [{ k: 'onHand', label: 'onHand' }, { k: 'free', label: 'free' }, { k: 'reserved', label: 'reserved' }, { k: 'value', label: 'stockValue' }];
export function OnHandG({ d, go }: AltProps) {
  const { t, ar } = useW(W);
  const { u } = useWords();
  // Sort the rows by their name ('label'), by the total, or by one column's number.
  const [sort, sortBy] = useSort<string>('label');
  const [rowDim, setRowDim] = useState<'item' | 'wh'>('item');
  const [colDim, setColDim] = useState<Dim>('wh');
  const [measure, setMeasure] = useState<Measure>('onHand');
  const [share, setShare] = useState(false);
  const [cell, setCell] = useState<{ item?: string; wh?: string } | null>(null);
  const keysOf = (dim: Dim) => (dim === 'item' ? d.items.map((i) => i.id) : dim === 'wh' ? d.warehouses.map((w) => w.id) : ['']);
  const label = (dim: Dim, k: string) => (dim === 'item' ? iname(d.items.find((i) => i.id === k)!, ar) : dim === 'wh' ? whName(d, k, ar) : t('total'));
  const ck = keysOf(colDim);
  const at = (r: string, c: string) => ({ item: rowDim === 'item' ? r : colDim === 'item' ? c : undefined, wh: rowDim === 'wh' ? r : colDim === 'wh' ? c : undefined });
  const val = (q: { item?: string; wh?: string }) => {
    const ids = q.item ? [q.item] : d.items.map((i) => i.id);
    return ids.reduce((n, id) => {
      const have = onHand(d, id, q.wh), free = freeQty(d, id, q.wh);
      return n + (measure === 'onHand' ? have : measure === 'free' ? free : measure === 'reserved' ? have - free : have * (COST[id] ?? 0));
    }, 0);
  };
  // Quantities of different items are in different units (pairs, rolls, boxes): they add up only along one item, or as money.
  const canAdd = (q: { item?: string }) => measure === 'value' || !!q.item;
  const grand = measure === 'value' ? val({}) : 0;
  const show = (v: number, q: { item?: string }) => {
    if (!canAdd(q)) return <span className="bx-muted" title={t('mixedUnits')}>—</span>;
    const s = measure === 'value' ? whole(v) : String(v);
    return share && measure === 'value' && grand ? <>{s}<small className="xk-block bx-muted">{Math.round((v / grand) * 100)}%</small></> : s;
  };
  const rowQOf = (r: string) => (rowDim === 'item' ? { item: r } : { wh: r });
  const rowSortVal = (r: string): number | string => (sort.k === 'label' ? label(rowDim, r) : sort.k === 'total' ? val(rowQOf(r)) : val(at(r, sort.k)));
  const rk = keysOf(rowDim).sort((a, b) => cmp(rowSortVal(a), rowSortVal(b), sort.up) || label(rowDim, a).localeCompare(label(rowDim, b)));
  const max = Math.max(1, ...rk.flatMap((r) => ck.map((c) => val(at(r, c)))));
  const flipAxes = () => { if (colDim === 'none') return; setRowDim(colDim); setColDim(rowDim); setCell(null); sortBy('label'); };
  const setRows = (v: 'item' | 'wh') => { setRowDim(v); if (colDim === v) setColDim(v === 'item' ? 'wh' : 'item'); setCell(null); sortBy('label'); };
  const setCols = (v: Dim) => { if (v === rowDim) return; setColDim(v); setCell(null); sortBy('label'); };
  const isSel = (q: { item?: string; wh?: string }) => !!cell && cell.item === q.item && cell.wh === q.wh;

  return (
    <div className="bx-page bx-wide xk-pv">
      <Head go={go} crumbs={crumbs(t)} titlePart="bxonhand.title" actionsPart="bxonhand.actions" title={t('stockPivot')} sub={t('pivotSub')}
        actions={<>
          <button type="button" className="bx-btn" onClick={() => go('/bx/soon/export')}><Icon name="download" size={16} />{t('export')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/stock/counts')}><Icon name="check" size={16} />{t('countStock')}</button>
        </>} />
      <div className="bx-panel xk-pv-ctl" data-part="bxonhand.filters">
        <label>{t('rows')}<select value={rowDim} onChange={(e) => setRows(e.target.value as 'item' | 'wh')}><option value="item">{t('items')}</option><option value="wh">{t('warehouses')}</option></select></label>
        <label>{t('columns')}<select value={colDim} onChange={(e) => setCols(e.target.value as Dim)}>
          <option value="wh" disabled={rowDim === 'wh'}>{t('warehouses')}</option><option value="item" disabled={rowDim === 'item'}>{t('items')}</option><option value="none">{t('nothing')}</option>
        </select></label>
        <button type="button" className="bx-btn" onClick={flipAxes} disabled={colDim === 'none'}>⇄ {t('flipAxes')}</button>
        <span className="bx-seg" role="group" aria-label={t('measure')} data-part="bxonhand.views">
          {MEASURES.map((m) => <button key={m.k} type="button" aria-pressed={measure === m.k} onClick={() => setMeasure(m.k)}>{t(m.label)}</button>)}
        </span>
        {measure === 'value' ? <label className="xk-check"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} />{t('showShare')}</label> : null}
      </div>
      <div className="bx-panel bx-tablewrap" data-part="bxonhand.table">
        <table className="bx-table xk-pv-table">
          <thead><tr><SortTh s={sort} k="label" by={sortBy} className="xk-pv-corner">{t(rowDim === 'item' ? 'item' : 'warehouse')}{colDim === 'none' ? '' : ` \\ ${t(colDim === 'item' ? 'item' : 'warehouse')}`}</SortTh>
            {colDim !== 'none' ? ck.map((c) => <SortTh key={c} s={sort} k={c} by={sortBy} num firstUp={false} className="xk-name">{label(colDim, c)}{colDim === 'wh' && isHold(d, c) ? <> <HoldMark /></> : null}</SortTh>) : null}
            <SortTh s={sort} k="total" by={sortBy} num firstUp={false}>{t('total')}</SortTh></tr></thead>
          <tbody>{rk.map((r) => {
            const rowQ = rowQOf(r);
            return (
              <tr key={r}>
                <th scope="row" className="xk-pv-rh">{label(rowDim, r)}{rowDim === 'item' ? <small className="xk-block bx-muted">{u(d.items.find((i) => i.id === r)?.uom ?? '')}</small> : isHold(d, r) ? <> <HoldMark /></> : null}</th>
                {colDim !== 'none' ? ck.map((c) => {
                  const q = at(r, c), v = val(q);
                  return (
                    <td key={c} className="bx-num xk-pv-cell" style={{ ['--xkheat' as string]: String(Math.round((Math.max(0, v) / max) * 40)) }}>
                      <button type="button" aria-pressed={isSel(q)} onClick={() => setCell(isSel(q) ? null : q)}>{show(v, q)}</button>
                    </td>
                  );
                }) : null}
                <td className="bx-num"><button type="button" className="xk-pv-tot" aria-pressed={isSel(rowQ)} onClick={() => setCell(isSel(rowQ) ? null : rowQ)}><b>{show(val(rowQ), rowQ)}</b></button></td>
              </tr>
            );
          })}</tbody>
          <tfoot><tr><th scope="row" className="xk-pv-rh">{t('total')}</th>
            {colDim !== 'none' ? ck.map((c) => { const q = colDim === 'item' ? { item: c } : { wh: c }; return <td key={c} className="bx-num">{show(val(q), q)}</td>; }) : null}
            <td className="bx-num">{show(val({}), {})}</td></tr></tfoot>
        </table>
      </div>
      {cell ? (
        <section className="bx-panel xk-pad xk-pv-drill" aria-live="polite">
          <div className="xk-row-between"><h2 className="bx-h2">{cell.item ? iname(d.items.find((i) => i.id === cell.item)!, ar) : t('allItems')} · {cell.wh ? whName(d, cell.wh, ar) : t('allLocations')}</h2>
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setCell(null)} aria-label={t('close')}><Icon name="x" size={16} /></button></div>
          {cell.item ? <Moves d={d} itemId={cell.item} wh={cell.wh} go={go} /> : (
            <ul className="xk-fact-list">{d.items.map((i) => <li key={i.id}><To go={go} to={`/bx/stock/items/${i.id}`}>{iname(i, ar)}</To><span className="bx-num">{onHand(d, i.id, cell.wh)} {u(i.uom)} · {whole(onHand(d, i.id, cell.wh) * (COST[i.id] ?? 0))}</span></li>)}</ul>
          )}
        </section>
      ) : <p className="bx-small bx-muted xk-pad">{t('pivotHint')}</p>}
    </div>
  );
}
