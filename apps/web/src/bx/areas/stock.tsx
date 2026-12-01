import { act, type Count, type Data, type Item, itemOf, lowItems, type Move, onHand, PEOPLE, type Req, type StockRow, type Transfer, warehouseName } from '../data';
import type { H, ListCfg, Tone } from '../kit/BxList';
import { Facts, Fields, type RecCfg } from '../kit/BxRecord';
import type { Key } from '../words';

// Stock area of the new ERP screens (bx): items, stock on hand, stock requests, transfers and counts, on the shared list and record
// pages. Every decision (approve, reject, issue, dispatch, receive) is the real sample action: the same rules as the database
// (nobody approves their own; an outgoing movement needs an approval) answer here, and their refusal is shown in plain words.

const iname = (h: H, id: string) => (h.ar ? itemOf(h.d, id)?.nameAr : itemOf(h.d, id)?.name) ?? id;
const who = (h: H, id: string | null | undefined) => (id ? (h.ar ? PEOPLE[id]?.nameAr : PEOPLE[id]?.name) ?? id : '—');
const linkTo = (h: H, to: string, text: string) => <a href={to} onClick={(e) => { e.preventDefault(); e.stopPropagation(); h.go(to); }}>{text}</a>;
const badge = (tone: Tone, text: string) => <span className={`bx-badge bx-badge-${tone}`}>{text}</span>;
const qtyLines = (lines: { itemId: string; qty: number }[], h: H) => (
  <table className="bx-table bx-lines">
    <thead><tr><th scope="col">{h.t('code')}</th><th scope="col">{h.t('item')}</th><th scope="col" className="bx-num">{h.t('qty')}</th></tr></thead>
    <tbody>{lines.map((l, i) => { const it = itemOf(h.d, l.itemId); return <tr key={`${l.itemId}${i}`}><td className="bx-muted">{it?.sku}</td><td>{linkTo(h, `/bx/stock/items/${l.itemId}`, iname(h, l.itemId))}</td><td className="bx-num">{l.qty} <span className="bx-muted">{it?.uom}</span></td></tr>; })}</tbody>
  </table>
);
const MOVE: Record<string, Key> = { receipt: 'mvIn', issue: 'mvOut', transfer_out: 'mvTransferOut', transfer_in: 'mvTransferIn' };

// Items
const avail = (d: Data, id: string) => d.stock.filter((s) => s.itemId === id).reduce((n, s) => n + s.available, 0);
const isLow = (d: Data, i: Item) => lowItems(d).some((x) => x.id === i.id);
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
  status: { get: (i, d) => (isLow(d, i) ? 'low' : 'ok'), label: (s, h) => h.t(s === 'low' ? 'stLow' : 'stEnough'), tone: (s) => (s === 'low' ? 'bad' : 'ok'), order: ['low', 'ok'], active: ['low'] },
  facts: (i, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{i.sku}</p><h2 className="bx-h2">{h.ar ? i.nameAr : i.name}</h2></div>{isLow(h.d, i) ? badge('bad', h.t('stLow')) : badge('ok', h.t('stEnough'))}</header>
      <Facts items={[{ label: h.t('onHand'), value: `${onHand(h.d, i.id)} ${i.uom}`, bad: isLow(h.d, i) }, { label: h.t('availableCol'), value: avail(h.d, i.id) }, { label: h.t('reorderAt'), value: i.reorderLevel ?? '—' }]} />
      <ul className="bx-mini-lines">{h.d.stock.filter((s) => s.itemId === i.id).map((s) => <li key={s.warehouseId}><span>{warehouseName(h.d, s.warehouseId)}</span><span className="bx-num">{s.onHand}</span></li>)}</ul>
    </>
  ),
  open: (i) => `/bx/stock/items/${i.id}`,
  actions: [{ label: 'newItem', icon: 'plus', primary: true, to: '/bx/soon/items' }],
};

export const itemRecord: RecCfg<Item> = {
  key: 'bxitem', area: 'stock', areaTo: '/bx/stock/items', list: 'items', listTo: '/bx/stock/items',
  find: (d, id) => d.items.find((i) => i.id === id), all: (d) => d.items, id: (i) => i.id,
  kicker: 'item', title: (i, h) => `${i.sku} · ${h.ar ? i.nameAr : i.name}`,
  status: (i, h) => (isLow(h.d, i) ? { label: h.t('stLow'), tone: 'bad' } : { label: h.t('stEnough'), tone: 'ok' }),
  next: (i, h) => (isLow(h.d, i) ? h.t('nextLow', { n: onHand(h.d, i.id), level: i.reorderLevel ?? 0 }) : h.t('nextEnough')),
  primary: (i, h) => (isLow(h.d, i) ? { label: 'newPurchaseOrder', icon: 'plus', to: '/bx/soon/newPurchaseOrder' } : { label: 'askStock', icon: 'box', to: '/bx/soon/newRequest' }),
  summary: (i, h) => [{ label: 'onHand', value: `${onHand(h.d, i.id)} ${i.uom}` }, { label: 'availableCol', value: avail(h.d, i.id) }, { label: 'reorderAt', value: i.reorderLevel ?? '—' }, { label: 'unit', value: i.uom }],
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

// Stock on hand: one row per item and warehouse; a row opens its item.
type OnHand = StockRow & { id: string };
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
  status: { get: (s) => (s.available <= 0 ? 'none' : 'ok'), label: (s, h) => h.t(s === 'none' ? 'stNoneFree' : 'stInStock'), tone: (s) => (s === 'none' ? 'bad' : 'ok'), order: ['none', 'ok'], active: ['none'] },
  facts: (s, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{warehouseName(h.d, s.warehouseId)}</p><h2 className="bx-h2">{iname(h, s.itemId)}</h2></div></header>
      <Facts items={[{ label: h.t('onHand'), value: s.onHand }, { label: h.t('reserved'), value: s.onHand - s.available }, { label: h.t('availableCol'), value: s.available, bad: s.available <= 0 }]} />
    </>
  ),
  open: (s) => `/bx/stock/items/${s.itemId}`,
  actions: [{ label: 'countStock', icon: 'check', primary: true, to: '/bx/stock/counts' }],
};

// Stock requests (outgoing): approve or reject in place, then issue.
const RQ: Record<string, [Key, Tone]> = { submitted: ['rqWaiting', 'warn'], approved: ['rqApproved', 'ok'], issued: ['rqIssued', 'done'], rejected: ['rqRejected', 'bad'], cancelled: ['st_cancelled', 'off'] };
const rqLabel = (s: string, h: H) => h.t(RQ[s]?.[0] ?? 'st_cancelled');
export const requestsList: ListCfg<Req> = {
  key: 'bxrequests', title: 'requests', area: 'stock', areaTo: '/bx/stock/items',
  rows: (d) => [...d.reqs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), id: (r) => r.id, search: (r) => `${r.number} ${r.reason} ${r.requesterName}`,
  cols: [
    { k: 'number', label: 'number', get: (r) => r.number, sort: (r) => r.number },
    { k: 'reason', label: 'reason', get: (r) => r.reason },
    { k: 'by', label: 'askedBy', get: (r) => r.requesterName, muted: true },
    { k: 'wh', label: 'warehouseCol', get: (r, h) => warehouseName(h.d, r.warehouseId), muted: true },
    { k: 'date', label: 'date', get: (r, h) => h.f.date(r.createdAt), sort: (r) => r.createdAt },
  ],
  status: { get: (r) => r.status, label: rqLabel, tone: (s) => RQ[s]?.[1] ?? 'off', order: ['submitted', 'approved', 'issued', 'rejected', 'cancelled'], active: ['submitted', 'approved'] },
  facts: (r, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{r.requesterName}</p><h2 className="bx-h2">{r.number}</h2></div></header>
      <Facts items={[{ label: h.t('status'), value: rqLabel(r.status, h) }, { label: h.t('reason'), value: r.reason }, { label: h.t('warehouseCol'), value: warehouseName(h.d, r.warehouseId) }]} />
      <ul className="bx-mini-lines">{r.lines.map((l, i) => <li key={`${l.itemId}${i}`}><span>{iname(h, l.itemId)}</span><span className="bx-num">{l.qty}</span></li>)}</ul>
    </>
  ),
  open: (r) => `/bx/stock/requests/${r.id}`,
  actions: [{ label: 'askStock', icon: 'plus', primary: true, to: '/bx/soon/newRequest' }],
};
export const requestRecord: RecCfg<Req> = {
  key: 'bxrequest', area: 'stock', areaTo: '/bx/stock/items', list: 'requests', listTo: '/bx/stock/requests',
  find: (d, id) => d.reqs.find((r) => r.id === id), all: (d) => [...d.reqs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), id: (r) => r.id,
  kicker: 'request', title: (r) => `${r.number} · ${r.reason}`,
  status: (r, h) => ({ label: rqLabel(r.status, h), tone: RQ[r.status]?.[1] ?? 'off' }),
  next: (r, h) => h.t(r.status === 'submitted' ? 'nextRqDecide' : r.status === 'approved' ? 'nextRqIssue' : 'nextNothing'),
  primary: (r, h) => (r.status === 'submitted' ? { label: 'approve', icon: 'check', yes: true, run: () => act.decide(r.id, 'approve'), done: h.t('rqApprovedDone', { n: r.number }) } : r.status === 'approved' ? { label: 'issueGoods', icon: 'truck', run: () => act.issue(r.id), done: h.t('rqIssuedDone', { n: r.number }) } : null),
  no: (r, h) => (r.status === 'submitted' ? { label: 'reject', run: () => act.decide(r.id, 'reject'), done: h.t('rqRejectedDone', { n: r.number }) } : null),
  summary: (r, h) => [{ label: 'askedBy', value: r.requesterName }, { label: 'warehouseCol', value: warehouseName(h.d, r.warehouseId) }, { label: 'date', value: h.f.date(r.createdAt) }, { label: 'linesN', value: r.lines.length }],
  sections: (r, h) => [{ title: 'general', body: <Fields items={[{ label: h.t('reason'), value: r.reason }, { label: h.t('askedBy'), value: r.requesterName }, { label: h.t('warehouseCol'), value: warehouseName(h.d, r.warehouseId) }, { label: h.t('date'), value: h.f.date(r.createdAt) }]} /> }],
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
  actions: [{ label: 'newTransfer', icon: 'plus', primary: true, to: '/bx/soon/transfers' }],
};
export const transferRecord: RecCfg<Transfer> = {
  key: 'bxtransfer', area: 'stock', areaTo: '/bx/stock/items', list: 'transfers', listTo: '/bx/stock/transfers',
  find: (d, id) => d.transfers.find((t) => t.id === id), all: (d) => [...d.transfers].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), id: (t) => t.id,
  kicker: 'transfer', title: (t, h) => `${t.number} · ${route(t, h)}`,
  status: (t, h) => ({ label: trLabel(t.status, h), tone: TR[t.status]?.[1] ?? 'off' }),
  next: (t, h) => h.t(t.status === 'submitted' ? 'nextTrDecide' : t.status === 'approved' ? 'nextTrDispatch' : t.status === 'dispatched' ? 'nextTrReceive' : 'nextNothing'),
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
  actions: [{ label: 'countStock', icon: 'plus', primary: true, to: '/bx/soon/counts' }],
};
export const countRecord: RecCfg<Count> = {
  key: 'bxcount', area: 'stock', areaTo: '/bx/stock/items', list: 'counts', listTo: '/bx/stock/counts',
  find: (d, id) => d.counts.find((c) => c.id === id), all: (d) => [...d.counts].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), id: (c) => c.id,
  kicker: 'count', title: (c, h) => `${c.number} · ${iname(h, c.itemId)}`,
  status: (c, h) => ({ label: ctLabel(c.status, h), tone: CT[c.status]?.[1] ?? 'off' }),
  next: (c, h) => h.t(c.status === 'submitted' ? 'nextCtDecide' : 'nextNothing'),
  primary: (c, h) => (!c.past && c.status === 'submitted' ? { label: 'approve', icon: 'check', yes: true, run: () => act.count(c.id, 'approve'), done: h.t('ctDone', { n: c.number }) } : null),
  no: (c, h) => (!c.past && c.status === 'submitted' ? { label: 'reject', run: () => act.count(c.id, 'reject'), done: h.t('ctDone', { n: c.number }) } : null),
  summary: (c, h) => [{ label: 'inBooks', value: c.expectedQty }, { label: 'counted', value: c.countedQty }, { label: 'difference', value: c.delta }, { label: 'warehouseCol', value: warehouseName(h.d, c.warehouseId) }],
  sections: (c, h) => [{ title: 'general', body: <Fields items={[{ label: h.t('item'), value: linkTo(h, `/bx/stock/items/${c.itemId}`, iname(h, c.itemId)) }, { label: h.t('warehouseCol'), value: warehouseName(h.d, c.warehouseId) }, { label: h.t('inBooks'), value: c.expectedQty }, { label: h.t('counted'), value: c.countedQty }, { label: h.t('difference'), value: <span className={c.delta < 0 ? 'bx-bad' : 'bx-good'}>{c.delta > 0 ? `+${c.delta}` : c.delta}</span> }, { label: h.t('reason'), value: c.reason }, { label: h.t('askedBy'), value: who(h, c.requesterId) }]} /> }],
  side: (_c, h) => [{ title: 'rulesTitle', body: <p className="bx-small">{h.t('rulesBody')}</p> }],
  note: (c, h) => (c.past ? h.t('pastHistory') : null),
};
