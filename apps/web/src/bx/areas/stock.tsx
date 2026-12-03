import { ActionHost, liveTo, personName, useLiveBasics } from '../live/actions';
import { AW } from '../live/actionWords';
import { useW } from '../alt/kit';
import { act, freeQty, type Count, type Data, type Item, itemOf, type Move, onHand, PEOPLE, type Req, SAMPLE, type StockRow, stockVerdict, type Transfer, warehouseName } from '../data';
import { costOf, priceOf, useLiveStock, valueKnown, valueOf } from '../live/stock';
import { useState } from 'react';
import { Icon } from '../icons';
import { Kpis, Named, StockBar } from '../kit/viz';
import { money, whole } from '../Shell';
import type { H, ListCfg, Tone } from '../kit/BxList';
import { Facts, Fields, type RecCfg } from '../kit/BxRecord';
import type { Key } from '../words';

// Stock area of the new ERP screens (bx): items, stock on hand, stock requests, transfers and counts, on the shared list and record
// pages. Every decision (approve, reject, issue, dispatch, receive) is the real sample action: the same rules as the database
// (nobody approves their own; an outgoing movement needs an approval) answer here, and their refusal is shown in plain words.

const iname = (h: H, id: string) => (h.ar ? itemOf(h.d, id)?.nameAr : itemOf(h.d, id)?.name) ?? id;
/** Who asked (transfers, counts): the sample people in the sample build; on real data the company's members by name (personName, as the
 *  stock requests), never the raw id (tester, 3 Dec 2026). <Who> draws again when the names arrive. */
function Who({ id, ar }: { id: string; ar: boolean }) { useLiveBasics(); return <>{personName(id, ar)}</>; }
const who = (h: H, id: string | null | undefined) => (!id ? '—' : SAMPLE ? (h.ar ? PEOPLE[id]?.nameAr : PEOPLE[id]?.name) ?? id : <Who id={id} ar={h.ar} />);
const linkTo = (h: H, to: string, text: string) => <a href={to} onClick={(e) => { e.preventDefault(); e.stopPropagation(); h.go(to); }}>{text}</a>;
const badge = (tone: Tone, text: string) => <span className={`bx-badge bx-badge-${tone}`}>{text}</span>;
const qtyLines = (lines: { itemId: string; qty: number }[], h: H) => (
  <table className="bx-table bx-lines">
    <thead><tr><th scope="col">{h.t('code')}</th><th scope="col">{h.t('item')}</th><th scope="col" className="bx-num">{h.t('qty')}</th></tr></thead>
    <tbody>{lines.map((l, i) => { const it = itemOf(h.d, l.itemId); return <tr key={`${l.itemId}${i}`}><td className="bx-muted">{it?.sku}</td><td>{linkTo(h, `/bx/stock/items/${l.itemId}`, iname(h, l.itemId))}</td><td className="bx-num">{l.qty} <span className="bx-muted">{it?.uom}</span></td></tr>; })}</tbody>
  </table>
);
const MOVE: Record<string, Key> = { receipt: 'mvIn', issue: 'mvOut', transfer_out: 'mvTransferOut', transfer_in: 'mvTransferIn' };

// Items: a product list with a grid / list switch, a stock bar per item (on hand against its reorder level), price, cost and margin;
// quick filters; the side panel has the stock per warehouse and the last purchases and sales.
const avail = (d: Data, id: string) => d.stock.filter((s) => s.itemId === id).reduce((n, s) => n + s.available, 0);
// The one stock verdict (stockVerdict in data.ts, erp-master 2 Dec 2026), for an item or an item in one warehouse. Problem has three
// words: out of stock (nothing on hand), low (at or below the reorder level), runs out soon (lasts less than the supplier's lead time);
// then watch (lasts less than the lead time + 7 days) and enough. Each has a word and a symbol, never colour alone.
type VState = 'out' | 'low' | 'soon' | 'watch' | 'ok';
const vstate = (d: Data, i: Item, wh?: string): VState => {
  const have = onHand(d, i.id, wh);
  if (have <= 0) return 'out';
  const { v, days, lead } = stockVerdict(d, i.id, wh);
  if (v === 'problem') return days !== null && days < lead && !(i.reorderLevel !== null && have <= i.reorderLevel) ? 'soon' : 'low';
  return v;
};
const V_ORDER: VState[] = ['out', 'low', 'soon', 'watch', 'ok'];
const V_MARK: Record<VState, string> = { out: '✕', low: '!', soon: '!', watch: '~', ok: '✓' };
const V_TONE: Record<VState, Tone> = { out: 'bad', low: 'bad', soon: 'bad', watch: 'warn', ok: 'ok' };
const V_KEY: Record<VState, Key> = { out: 'stOut', low: 'stLow', soon: 'stSoon', watch: 'stWatch', ok: 'stEnough' };
const vLabel = (s: VState, h: H, okKey: Key = 'stEnough') => `${V_MARK[s]} ${h.t(s === 'ok' ? okKey : V_KEY[s])}`;
const vBadge = (h: H, s: VState) => badge(V_TONE[s], vLabel(s, h));
/** Out, low or runs out soon: a stock problem. */
const isLow = (d: Data, i: Item, wh?: string) => { const s = vstate(d, i, wh); return s === 'out' || s === 'low' || s === 'soon'; };
const isOut = (d: Data, i: Item) => onHand(d, i.id) <= 0;
const vStatus = (okKey: Key): NonNullable<ListCfg<Item>['status']> => ({ get: (i, d) => vstate(d, i), label: (s, h) => vLabel(s as VState, h, okKey), tone: (s) => V_TONE[s as VState], order: V_ORDER, active: ['out', 'low', 'soon'] });
const marginPct = (id: string) => { const p = priceOf(id), c = costOf(id); return p && (SAMPLE || c !== undefined) ? Math.round(((p - (c ?? 0)) / p) * 100) : null; };
/** On real data the costs and prices come after the page data: the list's band (called in the list's own draw) keeps the list drawn
 *  again when they arrive. The sample build never calls it (SAMPLE is fixed while the app runs). */
const watchStock = (d: Data, prices: boolean) => {
  // biome-ignore lint/correctness/useHookAtTopLevel: called once per draw from BxList's band; SAMPLE never changes while the app runs
  if (!SAMPLE) useLiveStock(prices ? d.items.slice(0, 300).map((i) => i.id) : undefined);  // one price call per item: at most 300
};
/** A stock value in whole money, or "—" on real data while the costs are not known. */
const valText = (minor: number) => (valueKnown() ? whole(minor) : '—');
const bar = (h: H, i: Item) => <StockBar have={onHand(h.d, i.id)} level={i.reorderLevel} label={h.t('stockBarLabel', { n: onHand(h.d, i.id), level: i.reorderLevel ?? '—' })} note={i.reorderLevel !== null ? h.t('reorderShort', { n: i.reorderLevel }) : undefined} />;
function lastMoves(h: H, i: Item) {
  const buys = h.d.pos.filter((p) => p.status === 'received' && p.lines.some((l) => l.itemId === i.id)).slice(0, 3);
  const sells = h.d.orders.filter((o) => o.status !== 'cancelled' && o.lines.some((l) => l.itemId === i.id)).slice(0, 3);
  return (
    <>
      <p className="bx-mini-h">{h.t('lastPurchases')}</p>
      <ul className="bx-mini-lines">{buys.length ? buys.map((p) => { const l = p.lines.find((x) => x.itemId === i.id)!; return <li key={p.id}><span>{p.number} · {h.f.short(p.createdAt)}</span><span className="bx-num">{l.qty} × {money(l.unitCostMinor)}</span></li>; }) : <li><span className="bx-muted">{h.t('none')}</span></li>}</ul>
      <p className="bx-mini-h">{h.t('lastSales')}</p>
      <ul className="bx-mini-lines">{sells.length ? sells.map((o) => { const l = o.lines.find((x) => x.itemId === i.id)!; return <li key={o.id}><span>{o.number} · {h.f.short(o.createdAt)}</span><span className="bx-num">{l.qty} × {money(l.unitPriceMinor)}</span></li>; }) : <li><span className="bx-muted">{h.t('none')}</span></li>}</ul>
    </>
  );
}
/** Version D (page-specific design, 1 Dec 2026); A, B and C stay as Ben picked them. */
const itemsListD: ListCfg<Item> = {
  key: 'bxitems', title: 'items', area: 'stock', areaTo: '/bx/stock/items',
  rows: (d) => d.items, id: (i) => i.id, search: (i) => `${i.sku} ${i.name} ${i.nameAr}`,
  cols: [
    { k: 'name', label: 'item', get: (i, h) => <Named name={h.ar ? i.nameAr : i.name} sub={`${i.sku} · ${i.uom}`} />, sort: (i) => i.name },
    { k: 'bar', label: 'stockLevel', get: (i, h) => bar(h, i), sort: (i, h) => onHand(h.d, i.id) - (i.reorderLevel ?? 0) },
    { k: 'onhand', label: 'onHand', get: (i, h) => { const s = vstate(h.d, i); return <span className={s === 'ok' ? undefined : s === 'watch' ? 'bx-cell-low' : 'bx-cell-out'}>{onHand(h.d, i.id)}</span>; }, sort: (i, h) => onHand(h.d, i.id), num: true },
    { k: 'price', label: 'unitPrice', get: (i) => { const p = priceOf(i.id); return p ? money(p) : '—'; }, sort: (i) => priceOf(i.id) ?? 0, num: true },
    { k: 'cost', label: 'unitCost', get: (i) => { const c = costOf(i.id); return c ? money(c) : '—'; }, num: true, muted: true },
    { k: 'margin', label: 'margin', get: (i) => (marginPct(i.id) === null ? '—' : `${marginPct(i.id)}%`), sort: (i) => marginPct(i.id) ?? 0, num: true },
  ],
  status: vStatus('stEnough'),
  quick: [
    { k: 'low', label: 'qLow', test: (i, d) => isLow(d, i) },
    { k: 'highMargin', label: 'qHighMargin', test: (i) => (marginPct(i.id) ?? 0) >= 35 },
    { k: 'w2', label: 'qInBoth', test: (i, d) => d.stock.filter((s) => s.itemId === i.id && s.onHand > 0).length > 1 },
  ],
  band: (_rows, h) => {
    watchStock(h.d, true);
    const value = h.d.items.reduce((s, i) => s + valueOf(i.id, onHand(h.d, i.id)), 0);
    return <Kpis items={[{ label: h.t('itemsCount'), value: h.d.items.length }, { label: h.t('stockValue'), value: valText(value) }, { label: h.t('stLowSoon'), value: h.d.items.filter((i) => isLow(h.d, i) && !isOut(h.d, i)).length, tone: 'bad' }, { label: h.t('stWatch'), value: h.d.items.filter((i) => vstate(h.d, i) === 'watch').length, tone: 'warn' }, { label: h.t('stOut'), value: h.d.items.filter((i) => isOut(h.d, i)).length, tone: h.d.items.some((i) => isOut(h.d, i)) ? 'bad' : undefined }]} />;
  },
  card: (i, h) => (
    <>
      <Named name={h.ar ? i.nameAr : i.name} sub={i.sku} />
      {bar(h, i)}
      <span className="bx-row-top"><span className="bx-muted">{h.t('onHand')}: <b>{onHand(h.d, i.id)} {i.uom}</b></span><b>{priceOf(i.id) ? money(priceOf(i.id)!) : ''}</b></span>
    </>
  ),
  facts: (i, h) => (
    <>
      <header className="bx-fact-head"><Named name={h.ar ? i.nameAr : i.name} sub={i.sku} />{vBadge(h, vstate(h.d, i))}</header>
      {bar(h, i)}
      <p className="bx-mini-h">{h.t('byWarehouse')}</p>
      <ul className="bx-mini-lines">{h.d.stock.filter((s) => s.itemId === i.id).map((s) => <li key={s.warehouseId}><span>{warehouseName(h.d, s.warehouseId)}</span><span className="bx-num">{s.onHand}</span></li>)}</ul>
      {lastMoves(h, i)}
    </>
  ),
  open: (i) => `/bx/stock/items/${i.id}`,
  actions: [{ label: 'newItem', icon: 'plus', primary: true, to: liveTo('/bx/soon/items') }],
};

export const itemsList: ListCfg<Item> = {
  key: 'bxitems', title: 'items', area: 'stock', areaTo: '/bx/stock/items',
  rows: (d) => d.items, id: (i) => i.id, search: (i) => `${i.sku} ${i.name} ${i.nameAr}`,
  cols: [
    { k: 'sku', label: 'code', get: (i) => i.sku, sort: (i) => i.sku },
    { k: 'name', label: 'item', get: (i, h) => (h.ar ? i.nameAr : i.name), sort: (i) => i.name },
    { k: 'uom', label: 'unit', get: (i) => i.uom, muted: true },
    { k: 'onhand', label: 'onHand', get: (i, h) => onHand(h.d, i.id), sort: (i, h) => onHand(h.d, i.id), num: true },
    { k: 'avail', label: 'availableCol', get: (i, h) => avail(h.d, i.id), sort: (i, h) => avail(h.d, i.id), num: true },
    { k: 'reorder', label: 'reorderAt', get: (i) => i.reorderLevel ?? '—', num: true, muted: true },
  ],
  status: vStatus('stEnough'),
  facts: (i, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{i.sku}</p><h2 className="bx-h2">{h.ar ? i.nameAr : i.name}</h2></div>{vBadge(h, vstate(h.d, i))}</header>
      <Facts items={[{ label: h.t('onHand'), value: `${onHand(h.d, i.id)} ${i.uom}`, bad: isLow(h.d, i) }, { label: h.t('availableCol'), value: avail(h.d, i.id) }, { label: h.t('reorderAt'), value: i.reorderLevel ?? '—' }]} />
      <ul className="bx-mini-lines">{h.d.stock.filter((s) => s.itemId === i.id).map((s) => <li key={s.warehouseId}><span>{warehouseName(h.d, s.warehouseId)}</span><span className="bx-num">{s.onHand}</span></li>)}</ul>
    </>
  ),
  open: (i) => `/bx/stock/items/${i.id}`,
  actions: [{ label: 'newItem', icon: 'plus', primary: true, to: liveTo('/bx/soon/items') }],
  D: itemsListD,
};

export const itemRecord: RecCfg<Item> = {
  key: 'bxitem', area: 'stock', areaTo: '/bx/stock/items', list: 'items', listTo: '/bx/stock/items',
  find: (d, id) => {
    // biome-ignore lint/correctness/useHookAtTopLevel: called once per draw from BxRecord's find; SAMPLE never changes while the app runs
    if (!SAMPLE) useLiveStock([id]);
    return d.items.find((i) => i.id === id);
  },
  all: (d) => d.items, id: (i) => i.id,
  kicker: 'item', title: (i, h) => `${i.sku} · ${h.ar ? i.nameAr : i.name}`,
  status: (i, h) => { const s = vstate(h.d, i); return { label: vLabel(s, h), tone: V_TONE[s] }; },
  next: (i, h) => {
    const s = vstate(h.d, i), { days, lead } = stockVerdict(h.d, i.id);
    return s === 'ok' ? h.t('nextEnough') : s === 'soon' ? h.t('nextSoon', { days: days ?? 0, lead }) : s === 'watch' ? h.t('nextWatch', { days: days ?? 0, lead }) : h.t('nextLow', { n: onHand(h.d, i.id), level: i.reorderLevel ?? 0 });
  },
  primary: (i, h) => (isLow(h.d, i) ? { label: 'newPurchaseOrder', icon: 'plus', to: liveTo('/bx/soon/newPurchaseOrder') } : { label: 'askStock', icon: 'box', to: liveTo('/bx/soon/askStock') }),
  // On real data the unit cost, sales price and stock value (bx/live/stock.ts) take the place of the unit, which the title shows.
  summary: (i, h) => [{ label: 'onHand', value: `${onHand(h.d, i.id)} ${i.uom}` }, { label: 'availableCol', value: avail(h.d, i.id) }, { label: 'reorderAt', value: i.reorderLevel ?? '—' },
    ...(SAMPLE ? [{ label: 'unit' as Key, value: i.uom }] : [
      { label: 'unitPrice' as Key, value: priceOf(i.id) ? money(priceOf(i.id)!) : '—' }, { label: 'unitCost' as Key, value: costOf(i.id) ? money(costOf(i.id)!) : '—' },
      { label: 'stockValue' as Key, value: valText(valueOf(i.id, onHand(h.d, i.id))) },
    ])],
  sections: (i, h) => {
    const moves = h.d.ledger.filter((m) => m.itemId === i.id).sort((a, b) => b.postedAt.localeCompare(a.postedAt));
    return [
      { title: 'general', body: <Fields items={[{ label: h.t('code'), value: i.sku }, { label: h.t('nameEn'), value: i.name }, { label: h.t('nameAr'), value: i.nameAr }, { label: h.t('unit'), value: i.uom }, { label: h.t('reorderAt'), value: i.reorderLevel ?? '—' }]} /> },
      { title: 'byWarehouse', open: true, body: <table className="bx-table"><thead><tr><th scope="col">{h.t('warehouseCol')}</th><th scope="col" className="bx-num">{h.t('onHand')}</th><th scope="col" className="bx-num">{h.t('reserved')}</th><th scope="col" className="bx-num">{h.t('availableCol')}</th></tr></thead><tbody>{h.d.stock.filter((s) => s.itemId === i.id).map((s) => <tr key={s.warehouseId}><td>{warehouseName(h.d, s.warehouseId)}</td><td className="bx-num">{s.onHand}</td><td className="bx-num">{s.onHand - s.available}</td><td className="bx-num">{s.available}</td></tr>)}</tbody></table> },
      { title: 'movements', open: true, body: moves.length ? <table className="bx-table"><thead><tr><th scope="col">{h.t('date')}</th><th scope="col">{h.t('movement')}</th><th scope="col">{h.t('warehouseCol')}</th><th scope="col">{h.t('reference')}</th><th scope="col" className="bx-num">{h.t('qty')}</th></tr></thead><tbody>{moves.slice(0, 12).map((m: Move) => <tr key={m.id}><td className="bx-muted">{h.f.date(m.postedAt)}</td><td>{h.t(MOVE[m.kind] ?? 'mvIn')}</td><td>{warehouseName(h.d, m.warehouseId)}</td><td className="bx-muted">{m.requestNumber ?? (m.requestId ? h.d.reqs.find((r) => r.id === m.requestId)?.number : null) ?? m.ref ?? '—'}</td><td className={`bx-num ${m.qty < 0 ? 'bx-bad' : 'bx-good'}`}>{m.qty > 0 ? `+${m.qty}` : m.qty}</td></tr>)}</tbody></table> : <p className="bx-muted">{h.t('noMoves')}</p> },
    ];
  },
  side: (i, h) => [{ title: 'stockFacts', body: <Facts items={[{ label: h.t('onHand'), value: onHand(h.d, i.id), bad: isLow(h.d, i) }, { label: h.t('availableCol'), value: avail(h.d, i.id) }]} /> }],
};


// Stock on hand: a warehouse x item matrix (low and out highlighted, with the value per warehouse), and a card per warehouse with its
// value and what to do there (transfer, ask for stock). Batch expiry is not in the sample data yet.
type OnHand = StockRow & { id: string };
const qtyIn = (d: Data, itemId: string, wh: string) => d.stock.find((s) => s.itemId === itemId && s.warehouseId === wh)?.onHand ?? 0;
const MAX_WH_COLS = 4;
const whValue = (d: Data, wh: string) => d.stock.filter((s) => s.warehouseId === wh).reduce((n, r) => n + valueOf(r.itemId, r.onHand), 0);
/** Items low or out in one warehouse: only the items it keeps (a stock row there); a warehouse never holding an item is not short of
 *  it. A hold area (quarantine, returns) is never short (its stock is not for use). The sample build keeps its count. */
const lowIn = (d: Data, wh: string) => (SAMPLE ? d.items.filter((i) => isLow(d, i, wh)).length
  : d.warehouses.find((w) => w.id === wh)?.holdArea ? 0
  : d.items.filter((i) => d.stock.some((r) => r.itemId === i.id && r.warehouseId === wh) && isLow(d, i, wh)).length);
/** One row per warehouse (a company may have dozens): what needs attention first, then by stock value. The table scrolls past about
 *  six rows and can be searched; a row picks that warehouse for the matrix below. */
function WarehouseTable({ h }: { h: H }) {
  const [q, setQ] = useState('');
  const all = [...h.d.warehouses].sort((a, b) => lowIn(h.d, b.id) - lowIn(h.d, a.id) || whValue(h.d, b.id) - whValue(h.d, a.id));
  const list = q.trim() ? all.filter((w) => warehouseName(h.d, w.id).toLowerCase().includes(q.trim().toLowerCase())) : all;
  return (
    <section className="bx-panel bx-whtable">
      <header className="bx-whtable-head">
        <h2 className="bx-h3">{h.t('warehousesN', { n: all.length })}</h2>
        <span className="bx-muted bx-small">{h.t('whPickHint')}</span>
        {all.length > 6 ? <label className="bx-search bx-search-in"><Icon name="search" size={16} /><input type="search" value={q} maxLength={40} onChange={(e) => setQ(e.target.value)} placeholder={h.t('findWh')} aria-label={h.t('findWh')} /></label> : null}
        {h.scope ? <button type="button" className="bx-link" onClick={() => h.setScope?.('')}>{h.t('allWarehouses')}</button> : null}
      </header>
      <div className="bx-whtable-scroll">
        <table className="bx-table">
          <thead><tr><th scope="col">{h.t('warehouseCol')}</th><th scope="col" className="bx-num">{h.t('itemsInStock')}</th><th scope="col" className="bx-num">{h.t(SAMPLE ? 'lowHere' : 'itemsLowHere')}</th><th scope="col" className="bx-num">{h.t('stockValue')}</th><th scope="col"><span className="bx-sr">{h.t('more')}</span></th></tr></thead>
          <tbody>{list.map((w) => { const low = lowIn(h.d, w.id); return (
            <tr key={w.id} className={h.scope === w.id ? 'sel' : undefined}>
              <td><button type="button" className="bx-link" aria-pressed={h.scope === w.id} onClick={() => h.setScope?.(h.scope === w.id ? '' : w.id)}>{warehouseName(h.d, w.id)}</button></td>
              <td className="bx-num">{h.d.stock.filter((r) => r.warehouseId === w.id && r.onHand > 0).length}</td>
              <td className={`bx-num${low ? ' bx-bad' : ''}`}>{low}</td>
              <td className="bx-num">{valText(whValue(h.d, w.id))}</td>
              <td className="bx-whtable-acts"><button type="button" className="bx-btn bx-btn-ghost bx-btn-sm" onClick={() => h.go(liveTo('/bx/soon/newTransfer'))}><Icon name="truck" size={14} />{h.t('moveStock')}</button>{w.holdArea ? null : <button type="button" className="bx-btn bx-btn-ghost bx-btn-sm" onClick={() => h.go(liveTo('/bx/soon/newRequest'))}><Icon name="box" size={14} />{h.t('askStock')}</button>}</td>
            </tr>
          ); })}</tbody>
        </table>
      </div>
    </section>
  );
}
/** Version D (page-specific design, 1 Dec 2026); A, B and C stay as Ben picked them. */
const onHandListD: ListCfg<Item> = {
  key: 'bxonhand', title: 'stockOnHand', area: 'stock', areaTo: '/bx/stock/items',
  rows: (d) => d.items, id: (i) => i.id, search: (i) => `${i.sku} ${i.name} ${i.nameAr}`,
  // Many branches (Ben, 2 Dec 2026: "D needs to consider people with a lot of branches"): up to 4 warehouse columns (MAX_WH_COLS); past
  // that, the warehouses with the most stock value get a column and the rest are summed in "Other warehouses". Picking one warehouse
  // (the picker, or a row of the warehouse table) shows only its stock, with the total of all warehouses beside it.
  cols: (d, scope) => {
    const one = scope ? d.warehouses.filter((w) => w.id === scope) : [];
    const shown = one.length ? one : d.warehouses.length <= MAX_WH_COLS ? d.warehouses : [...d.warehouses].sort((a, b) => whValue(d, b.id) - whValue(d, a.id)).slice(0, MAX_WH_COLS - 1);
    const rest = one.length ? [] : d.warehouses.filter((w) => !shown.includes(w));
    const restQty = (d2: Data, i: Item) => rest.reduce((n, w) => n + qtyIn(d2, i.id, w.id), 0);
    const freeIn = (d2: Data, i: Item) => d2.stock.find((s) => s.itemId === i.id && s.warehouseId === scope)?.available ?? 0;
    return [
      { k: 'item', label: 'item', get: (i: Item, h: H) => <Named name={h.ar ? i.nameAr : i.name} sub={i.sku} />, sort: (i: Item) => i.name },
      ...shown.map((w) => ({ k: w.id, label: 'warehouseCol' as Key, text: warehouseName(d, w.id), num: true, sort: (i: Item, h: H) => qtyIn(h.d, i.id, w.id),
        get: (i: Item, h: H) => { const n = qtyIn(h.d, i.id, w.id), s = vstate(h.d, i, w.id); return <span className={s === 'ok' ? undefined : s === 'watch' ? 'bx-cell-low' : 'bx-cell-out'} title={s === 'ok' ? undefined : vLabel(s, h)}>{s === 'ok' ? n : `${V_MARK[s]} ${n}`}</span>; } })),
      ...(rest.length ? [{ k: 'other', label: 'otherWh' as Key, num: true, muted: true, get: (i: Item, h: H) => restQty(h.d, i), sort: (i: Item, h: H) => restQty(h.d, i) }] : []),
      ...(one.length ? [
        { k: 'freeHere', label: 'freeHere' as Key, num: true, muted: true, get: (i: Item, h: H) => freeIn(h.d, i), sort: (i: Item, h: H) => freeIn(h.d, i) },
        { k: 'valueHere', label: 'stockValue' as Key, num: true, get: (i: Item, h: H) => valText(valueOf(i.id, qtyIn(h.d, i.id, scope))), sort: (i: Item, h: H) => valueOf(i.id, qtyIn(h.d, i.id, scope)) },
        { k: 'total', label: 'allWarehouses' as Key, num: true, muted: true, get: (i: Item, h: H) => onHand(h.d, i.id), sort: (i: Item, h: H) => onHand(h.d, i.id) },
      ] : [
        { k: 'total', label: 'onHand' as Key, get: (i: Item, h: H) => <b>{onHand(h.d, i.id)}</b>, sort: (i: Item, h: H) => onHand(h.d, i.id), num: true },
        { k: 'free', label: 'availableCol' as Key, get: (i: Item, h: H) => freeQty(h.d, i.id), sort: (i: Item, h: H) => freeQty(h.d, i.id), num: true, muted: true },
        { k: 'value', label: 'stockValue' as Key, get: (i: Item, h: H) => valText(valueOf(i.id, onHand(h.d, i.id))), sort: (i: Item, h: H) => valueOf(i.id, onHand(h.d, i.id)), num: true },
      ]),
    ];
  },
  scope: { label: 'warehouseCol', all: 'allWarehouses', options: (h) => h.d.warehouses.map((w) => ({ v: w.id, label: warehouseName(h.d, w.id) })) },
  status: vStatus('stInStock'),
  band: (_rows, h) => { watchStock(h.d, false); return <WarehouseTable h={h} />; },
  facts: (i, h) => (
    <>
      <header className="bx-fact-head"><Named name={h.ar ? i.nameAr : i.name} sub={i.sku} /></header>
      {bar(h, i)}
      <ul className="bx-mini-lines">{h.d.stock.filter((s) => s.itemId === i.id).map((s) => <li key={s.warehouseId}><span>{warehouseName(h.d, s.warehouseId)}</span><span className="bx-num">{s.onHand} <span className="bx-muted">({s.available} {h.t('free')})</span></span></li>)}</ul>
      <div className="bx-fact-acts">
        <button type="button" className="bx-btn" onClick={() => h.go(liveTo('/bx/soon/newTransfer'))}><Icon name="truck" size={16} />{h.t('moveStock')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => h.go(liveTo('/bx/soon/newRequest'))}><Icon name="box" size={16} />{h.t('askStock')}</button>
      </div>
    </>
  ),
  open: (i) => `/bx/stock/items/${i.id}`,
  actions: [{ label: 'countStock', icon: 'check', primary: true, to: '/bx/stock/counts' }],
};

export const onHandList: ListCfg<OnHand> = {
  key: 'bxonhand', title: 'stockOnHand', area: 'stock', areaTo: '/bx/stock/items',
  rows: (d) => d.stock.map((s) => ({ ...s, id: `${s.itemId}-${s.warehouseId}` })), id: (s) => s.id, search: (s, h) => `${itemOf(h.d, s.itemId)?.sku} ${iname(h, s.itemId)} ${warehouseName(h.d, s.warehouseId)}`,
  cols: [
    { k: 'item', label: 'item', get: (s, h) => iname(h, s.itemId), sort: (s, h) => iname(h, s.itemId) },
    { k: 'wh', label: 'warehouseCol', get: (s, h) => warehouseName(h.d, s.warehouseId), sort: (s) => s.warehouseId },
    { k: 'onhand', label: 'onHand', get: (s) => s.onHand, sort: (s) => s.onHand, num: true },
    { k: 'res', label: 'reserved', get: (s) => s.onHand - s.available, num: true, muted: true },
    { k: 'avail', label: 'availableCol', get: (s) => s.available, sort: (s) => s.available, num: true },
  ],
  // The one verdict for the item in this warehouse (stockVerdict with the warehouse).
  status: { get: (s, d) => { const i = itemOf(d, s.itemId); return i ? vstate(d, i, s.warehouseId) : 'ok'; }, label: (s, h) => vLabel(s as VState, h, 'stInStock'), tone: (s) => V_TONE[s as VState], order: V_ORDER, active: ['out', 'low', 'soon'] },
  facts: (s, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{warehouseName(h.d, s.warehouseId)}</p><h2 className="bx-h2">{iname(h, s.itemId)}</h2></div></header>
      <Facts items={[{ label: h.t('onHand'), value: s.onHand }, { label: h.t('reserved'), value: s.onHand - s.available }, { label: h.t('availableCol'), value: s.available, bad: s.available <= 0 }]} />
    </>
  ),
  open: (s) => `/bx/stock/items/${s.itemId}`,
  actions: [{ label: 'countStock', icon: 'check', primary: true, to: '/bx/stock/counts' }],
  // D has its own rows (one per item, a column per warehouse): it replaces rows, id, columns, status and side panel together.
  D: onHandListD as unknown as Partial<ListCfg<OnHand>>,
};
// Stock requests (outgoing): approve or reject in place, then issue.
const RQ: Record<string, [Key, Tone]> = { submitted: ['rqWaiting', 'warn'], approved: ['rqApproved', 'ok'], issued: ['rqIssued', 'done'], rejected: ['rqRejected', 'bad'], cancelled: ['st_cancelled', 'off'] };
const rqLabel = (s: string, h: H) => h.t(RQ[s]?.[0] ?? 'st_cancelled');
/** Who asked: the request's own name when the API gives one; else the company's member (GET /v1/core/people, as the old UI). */
const askedBy = (r: Req, ar = false) => r.requesterName || (SAMPLE ? '' : personName(r.requesterId, ar));
function RequestQueue({ h }: { h: H }) {
  const aw = useW(AW);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const q = h.d.reqs.filter((r) => r.status === 'submitted' || r.status === 'approved');
  // A plain success or refusal message for each decision taken in place (real data and sample alike).
  const run = (p: Promise<unknown>, ok: string) => void p.then(() => { setMsg({ ok: true, text: ok }); h.reload(); }, (e) => setMsg({ ok: false, text: h.t('failed', { why: e instanceof Error ? e.message : String(e) }) }));
  const note = msg ? <p className={msg.ok ? 'bx-note bx-note-ok' : 'bx-note bx-note-bad'} role="status">{msg.text}</p> : null;
  // "Ask for stock" (the list's action) opens its dialog here on real data (?do=ask).
  const host = <ActionHost d={h.d} reload={h.reload} fromUrl />;
  return q.length ? (
    <>{host}{note}<div className="bx-queue">{q.map((r) => (
      // One low row per request (Ben, 2 Dec 2026: "pill for request too tall"): who, where and why on one line, the goods on the
      // next, the decision at the end of the row.
      <article key={r.id} className={`bx-qcard bx-qrow${r.status === 'approved' ? ' ready' : ''}`}>
        <div className="bx-qrow-main">
          <p><b>{r.number}</b> {badge(RQ[r.status]![1], rqLabel(r.status, h))} <span className="bx-muted">{askedBy(r)} · {warehouseName(h.d, r.warehouseId)} · {h.f.short(r.createdAt)}</span></p>
          <p>{r.lines.map((l, i) => <span key={`${l.itemId}${i}`} className="bx-qrow-line"><b>{l.qty} {itemOf(h.d, l.itemId)?.uom}</b> {iname(h, l.itemId)} <span className="bx-muted">({h.t('onHandShort', { n: onHand(h.d, l.itemId, r.warehouseId) })})</span></span>)}<span className="bx-muted"> · {h.t('why')}: {r.reason}</span></p>
        </div>
        <div className="bx-qcard-acts">{r.status === 'submitted' ? (
          <><button type="button" className="bx-btn bx-btn-yes" onClick={() => run(act.decide(r.id, 'approve'), aw.t('approvedDone', { n: r.number }))}><Icon name="check" size={18} />{h.t('approve')}</button>
          <button type="button" className="bx-btn bx-btn-no" onClick={() => run(act.decide(r.id, 'reject'), aw.t('rejectedDone', { n: r.number }))}><Icon name="x" size={18} />{h.t('reject')}</button></>
        ) : <button type="button" className="bx-btn bx-btn-primary" onClick={() => run(act.issue(r.id), aw.t('issuedDone', { n: r.number }))}><Icon name="truck" size={18} />{h.t('issueGoods')}</button>}</div>
      </article>
    ))}</div></>
  ) : <>{host}{note}<p className="bx-muted">{h.t('queueEmpty')}</p></>;
}

/** Version D (page-specific design, 1 Dec 2026); A, B and C stay as Ben picked them. */
const requestsListD: ListCfg<Req> = {
  key: 'bxrequests', title: 'requests', area: 'stock', areaTo: '/bx/stock/items',
  rows: (d) => [...d.reqs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), id: (r) => r.id, search: (r) => `${r.number} ${r.reason} ${askedBy(r)}`,
  cols: [
    { k: 'number', label: 'number', get: (r) => r.number, sort: (r) => r.number },
    { k: 'reason', label: 'reason', get: (r) => r.reason },
    { k: 'by', label: 'askedBy', get: (r) => askedBy(r), muted: true },
    { k: 'wh', label: 'warehouseCol', get: (r, h) => warehouseName(h.d, r.warehouseId), muted: true },
    { k: 'date', label: 'date', get: (r, h) => h.f.date(r.createdAt), sort: (r) => r.createdAt },
  ],
  status: { get: (r) => r.status, label: rqLabel, tone: (s) => RQ[s]?.[1] ?? 'off', order: ['submitted', 'approved', 'issued', 'rejected', 'cancelled'], active: ['submitted', 'approved'] },
  facts: (r, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{askedBy(r)}</p><h2 className="bx-h2">{r.number}</h2></div></header>
      <Facts items={[{ label: h.t('status'), value: rqLabel(r.status, h) }, { label: h.t('reason'), value: r.reason }, { label: h.t('warehouseCol'), value: warehouseName(h.d, r.warehouseId) }]} />
      <ul className="bx-mini-lines">{r.lines.map((l, i) => <li key={`${l.itemId}${i}`}><span>{iname(h, l.itemId)}</span><span className="bx-num">{l.qty}</span></li>)}</ul>
    </>
  ),
  open: (r) => `/bx/stock/requests/${r.id}`,
  actions: [{ label: 'askStock', icon: 'plus', primary: true, to: liveTo('/bx/soon/newRequest') }],
  // The page's job is deciding: a queue of what waits, with who asked, what and why, and big Approve / Reject in place.
  band: (_rows, h) => <RequestQueue h={h} />,
};

export const requestsList: ListCfg<Req> = {
  key: 'bxrequests', title: 'requests', area: 'stock', areaTo: '/bx/stock/items',
  rows: (d) => [...d.reqs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), id: (r) => r.id, search: (r) => `${r.number} ${r.reason} ${askedBy(r)}`,
  cols: [
    { k: 'number', label: 'number', get: (r) => r.number, sort: (r) => r.number },
    { k: 'reason', label: 'reason', get: (r) => r.reason },
    { k: 'by', label: 'askedBy', get: (r) => askedBy(r), muted: true },
    { k: 'wh', label: 'warehouseCol', get: (r, h) => warehouseName(h.d, r.warehouseId), muted: true },
    { k: 'date', label: 'date', get: (r, h) => h.f.date(r.createdAt), sort: (r) => r.createdAt },
  ],
  status: { get: (r) => r.status, label: rqLabel, tone: (s) => RQ[s]?.[1] ?? 'off', order: ['submitted', 'approved', 'issued', 'rejected', 'cancelled'], active: ['submitted', 'approved'] },
  facts: (r, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{askedBy(r)}</p><h2 className="bx-h2">{r.number}</h2></div></header>
      <Facts items={[{ label: h.t('status'), value: rqLabel(r.status, h) }, { label: h.t('reason'), value: r.reason }, { label: h.t('warehouseCol'), value: warehouseName(h.d, r.warehouseId) }]} />
      <ul className="bx-mini-lines">{r.lines.map((l, i) => <li key={`${l.itemId}${i}`}><span>{iname(h, l.itemId)}</span><span className="bx-num">{l.qty}</span></li>)}</ul>
    </>
  ),
  open: (r) => `/bx/stock/requests/${r.id}`,
  actions: [{ label: 'askStock', icon: 'plus', primary: true, to: liveTo('/bx/soon/newRequest') }],
  D: requestsListD,
};
export const requestRecord: RecCfg<Req> = {
  key: 'bxrequest', area: 'stock', areaTo: '/bx/stock/items', list: 'requests', listTo: '/bx/stock/requests',
  find: (d, id) => d.reqs.find((r) => r.id === id), all: (d) => [...d.reqs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), id: (r) => r.id,
  kicker: 'request', title: (r) => r.number,
  status: (r, h) => ({ label: rqLabel(r.status, h), tone: RQ[r.status]?.[1] ?? 'off' }),
  next: (r, h) => h.t(r.status === 'submitted' ? 'nextRqDecide' : r.status === 'approved' ? 'nextRqIssue' : 'nextNothingDone'),
  primary: (r, h) => (r.status === 'submitted' ? { label: 'approve', icon: 'check', yes: true, run: () => act.decide(r.id, 'approve'), done: h.t('rqApprovedDone', { n: r.number }) } : r.status === 'approved' ? { label: 'issueGoods', icon: 'truck', run: () => act.issue(r.id), done: h.t('rqIssuedDone', { n: r.number }) } : null),
  no: (r, h) => (r.status === 'submitted' ? { label: 'reject', run: () => act.decide(r.id, 'reject'), done: h.t('rqRejectedDone', { n: r.number }) } : null),
  summary: (r, h) => [{ label: 'askedBy', value: askedBy(r) }, { label: 'warehouseCol', value: warehouseName(h.d, r.warehouseId) }, { label: 'date', value: h.f.date(r.createdAt) }, { label: 'linesN', value: r.lines.length }],
  sections: (r, h) => [{ title: 'general', body: <Fields items={[{ label: h.t('reason'), value: r.reason }, { label: h.t('askedBy'), value: askedBy(r) }, { label: h.t('warehouseCol'), value: warehouseName(h.d, r.warehouseId) }, { label: h.t('date'), value: h.f.date(r.createdAt) }]} /> }],
  lines: (r, h) => qtyLines(r.lines, h),
  side: (_r, h) => [{ title: 'rulesTitle', body: <p className="bx-small">{h.t('rulesBody')}</p> }],
};

// Transfers between warehouses: approve, dispatch, receive.
const TR: Record<string, [Key, Tone]> = { submitted: ['rqWaiting', 'warn'], approved: ['trReady', 'ok'], dispatched: ['trOnWay', 'info'], received: ['stReceived', 'done'], rejected: ['rqRejected', 'bad'], cancelled: ['st_cancelled', 'off'] };
const trLabel = (s: string, h: H) => h.t(TR[s]?.[0] ?? 'st_cancelled');
const route = (t: Transfer, h: H) => `${warehouseName(h.d, t.fromWarehouseId)} → ${warehouseName(h.d, t.toWarehouseId)}`;
export const transfersList: ListCfg<Transfer> = {
  key: 'bxtransfers', title: 'transfers', area: 'stock', areaTo: '/bx/stock/items',
  rows: (d) => [...d.transfers].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), id: (t) => t.id, search: (t, h) => `${t.number} ${t.reason} ${route(t, h)}`,
  cols: [
    { k: 'number', label: 'number', get: (t) => t.number, sort: (t) => t.number },
    { k: 'route', label: 'fromTo', get: (t, h) => <bdi>{route(t, h)}</bdi> },
    { k: 'reason', label: 'reason', get: (t) => t.reason, muted: true },
    { k: 'date', label: 'date', get: (t, h) => h.f.date(t.createdAt), sort: (t) => t.createdAt },
  ],
  status: { get: (t) => t.status, label: trLabel, tone: (s) => TR[s]?.[1] ?? 'off', order: ['submitted', 'approved', 'dispatched', 'received', 'rejected', 'cancelled'], active: ['submitted', 'approved', 'dispatched'] },
  facts: (t, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker"><bdi>{route(t, h)}</bdi></p><h2 className="bx-h2">{t.number}</h2></div></header>
      <Facts items={[{ label: h.t('status'), value: trLabel(t.status, h) }, { label: h.t('reason'), value: t.reason }, { label: h.t('askedBy'), value: who(h, t.requesterId) }]} />
      <ul className="bx-mini-lines">{t.lines.map((l, i) => <li key={`${l.itemId}${i}`}><span>{iname(h, l.itemId)}</span><span className="bx-num">{l.qty}</span></li>)}</ul>
    </>
  ),
  open: (t) => `/bx/stock/transfers/${t.id}`,
  actions: [{ label: 'newTransfer', icon: 'plus', primary: true, to: liveTo('/bx/soon/transfers') }],
};
export const transferRecord: RecCfg<Transfer> = {
  key: 'bxtransfer', area: 'stock', areaTo: '/bx/stock/items', list: 'transfers', listTo: '/bx/stock/transfers',
  find: (d, id) => d.transfers.find((t) => t.id === id), all: (d) => [...d.transfers].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), id: (t) => t.id,
  kicker: 'transfer', title: (t, h) => `${t.number} · ${route(t, h)}`,
  status: (t, h) => ({ label: trLabel(t.status, h), tone: TR[t.status]?.[1] ?? 'off' }),
  next: (t, h) => h.t(t.status === 'submitted' ? 'nextTrDecide' : t.status === 'approved' ? 'nextTrDispatch' : t.status === 'dispatched' ? 'nextTrReceive' : 'nextNothingDone'),
  primary: (t, h) => (t.past ? null : t.status === 'submitted' ? { label: 'approve', icon: 'check', yes: true, run: () => act.transfer(t.id, 'approve'), done: h.t('trDone', { n: t.number }) }
    : t.status === 'approved' ? { label: 'dispatch', icon: 'truck', run: () => act.transfer(t.id, 'dispatch'), done: h.t('trDone', { n: t.number }) }
    : t.status === 'dispatched' ? { label: 'receiveGoods', icon: 'box', run: () => act.transfer(t.id, 'receive'), done: h.t('trDone', { n: t.number }) } : null),
  no: (t, h) => (!t.past && t.status === 'submitted' ? { label: 'reject', run: () => act.transfer(t.id, 'reject'), done: h.t('trDone', { n: t.number }) } : null),
  summary: (t, h) => [{ label: 'fromTo', value: <bdi>{route(t, h)}</bdi> }, { label: 'askedBy', value: who(h, t.requesterId) }, { label: 'date', value: h.f.date(t.createdAt) }, { label: 'linesN', value: t.lines.length }],
  sections: (t, h) => [{ title: 'general', body: <Fields items={[{ label: h.t('fromWh'), value: warehouseName(h.d, t.fromWarehouseId) }, { label: h.t('toWh'), value: warehouseName(h.d, t.toWarehouseId) }, { label: h.t('reason'), value: t.reason }, { label: h.t('askedBy'), value: who(h, t.requesterId) }, { label: h.t('sentOn'), value: t.dispatchedAt ? h.f.date(t.dispatchedAt) : '—' }, { label: h.t('receivedOn'), value: t.receivedAt ? h.f.date(t.receivedAt) : '—' }]} /> }],
  lines: (t, h) => qtyLines(t.lines, h),
  side: (_t, h) => [{ title: 'rulesTitle', body: <p className="bx-small">{h.t('rulesBody')}</p> }],
  note: (t, h) => (t.past ? h.t('pastHistory') : null),
};

// Stock counts (adjustments): a count that differs from the books waits for a second person.
const CT: Record<string, [Key, Tone]> = { submitted: ['rqWaiting', 'warn'], applied: ['ctApplied', 'done'], rejected: ['rqRejected', 'bad'], cancelled: ['st_cancelled', 'off'] };
const ctLabel = (s: string, h: H) => h.t(CT[s]?.[0] ?? 'st_cancelled');
export const countsList: ListCfg<Count> = {
  key: 'bxcounts', title: 'counts', area: 'stock', areaTo: '/bx/stock/items',
  rows: (d) => [...d.counts].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), id: (c) => c.id, search: (c, h) => `${c.number} ${iname(h, c.itemId)} ${c.reason}`,
  cols: [
    { k: 'number', label: 'number', get: (c) => c.number, sort: (c) => c.number },
    { k: 'item', label: 'item', get: (c, h) => iname(h, c.itemId) },
    { k: 'wh', label: 'warehouseCol', get: (c, h) => warehouseName(h.d, c.warehouseId), muted: true },
    { k: 'books', label: 'inBooks', get: (c) => c.expectedQty, num: true, muted: true },
    { k: 'counted', label: 'counted', get: (c) => c.countedQty, num: true },
    { k: 'delta', label: 'difference', get: (c) => (c.delta > 0 ? `+${c.delta}` : c.delta), sort: (c) => c.delta, num: true },
  ],
  status: { get: (c) => c.status, label: ctLabel, tone: (s) => CT[s]?.[1] ?? 'off', order: ['submitted', 'applied', 'rejected', 'cancelled'], active: ['submitted'] },
  facts: (c, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{warehouseName(h.d, c.warehouseId)}</p><h2 className="bx-h2">{c.number}</h2></div></header>
      <Facts items={[{ label: h.t('item'), value: iname(h, c.itemId) }, { label: h.t('inBooks'), value: c.expectedQty }, { label: h.t('counted'), value: c.countedQty }, { label: h.t('difference'), value: c.delta, bad: c.delta < 0 }, { label: h.t('reason'), value: c.reason }]} />
    </>
  ),
  open: (c) => `/bx/stock/counts/${c.id}`,
  actions: [{ label: 'countStock', icon: 'plus', primary: true, to: liveTo('/bx/soon/counts') }],
};
export const countRecord: RecCfg<Count> = {
  key: 'bxcount', area: 'stock', areaTo: '/bx/stock/items', list: 'counts', listTo: '/bx/stock/counts',
  find: (d, id) => d.counts.find((c) => c.id === id), all: (d) => [...d.counts].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), id: (c) => c.id,
  kicker: 'count', title: (c, h) => `${c.number} · ${iname(h, c.itemId)}`,
  status: (c, h) => ({ label: ctLabel(c.status, h), tone: CT[c.status]?.[1] ?? 'off' }),
  next: (c, h) => h.t(c.status === 'submitted' ? 'nextCtDecide' : 'nextNothingDone'),
  primary: (c, h) => (!c.past && c.status === 'submitted' ? { label: 'approve', icon: 'check', yes: true, run: () => act.count(c.id, 'approve'), done: h.t('ctDone', { n: c.number }) } : null),
  no: (c, h) => (!c.past && c.status === 'submitted' ? { label: 'reject', run: () => act.count(c.id, 'reject'), done: h.t('ctDone', { n: c.number }) } : null),
  summary: (c, h) => [{ label: 'inBooks', value: c.expectedQty }, { label: 'counted', value: c.countedQty }, { label: 'difference', value: c.delta }, { label: 'warehouseCol', value: warehouseName(h.d, c.warehouseId) }],
  sections: (c, h) => [{ title: 'general', body: <Fields items={[{ label: h.t('item'), value: linkTo(h, `/bx/stock/items/${c.itemId}`, iname(h, c.itemId)) }, { label: h.t('warehouseCol'), value: warehouseName(h.d, c.warehouseId) }, { label: h.t('inBooks'), value: c.expectedQty }, { label: h.t('counted'), value: c.countedQty }, { label: h.t('difference'), value: <span className={c.delta < 0 ? 'bx-bad' : 'bx-good'}>{c.delta > 0 ? `+${c.delta}` : c.delta}</span> }, { label: h.t('reason'), value: c.reason }, { label: h.t('askedBy'), value: who(h, c.requesterId) }]} /> }],
  side: (_c, h) => [{ title: 'rulesTitle', body: <p className="bx-small">{h.t('rulesBody')}</p> }],
  note: (c, h) => (c.past ? h.t('pastHistory') : null),
};
