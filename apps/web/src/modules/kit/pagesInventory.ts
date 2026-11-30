import { api } from '../../lib/api';
import { currentLanguage } from '../../lib/i18n';
import { docScreen } from './DocKit';
import { T, listScreen } from './ListKit';

// Inventory pages in the page kits (new UI, Design Lab 2). Data from the same API as the old pages; sample rows for the sample build.

type Item = { id: string; sku: string; name: string; nameAr?: string; uom: string; reorderLevel: number | null; maxLevel?: number | null; groupId?: string | null; barcode?: string | null };
type Wh = { id: string; name: string; nameAr?: string | null };
type Stock = { itemId: string; warehouseId: string; onHand: number; reserved: number; available: number };
const ar = () => currentLanguage() === 'ar';
const iname = (i?: Item) => (i ? (ar() && i.nameAr ? i.nameAr : i.name) : '');
const wname = (w?: Wh) => (w ? (ar() && w.nameAr ? w.nameAr : w.name) : '');
async function cat() {
  const [items, whs] = await Promise.all([api<Item[]>('/v1/inventory/items').catch(() => [] as Item[]), api<Wh[]>('/v1/inventory/warehouses').catch(() => [] as Wh[])]);
  return { item: (id: string) => items.find((x) => x.id === id), wh: (id: string | null) => whs.find((x) => x.id === id), items, whs };
}

// ---------------------------------------------------------------- stock on hand
type StockRow = Stock & { id: string; sku: string; name: string; uom: string; warehouse: string; reorderLevel: number | null };
const sampleStock: StockRow[] = [
  { id: 'i1:w1', itemId: 'i1', warehouseId: 'w1', sku: 'GLV-001', name: 'Safety gloves', uom: 'pair', warehouse: 'Main warehouse, Cairo', onHand: 420, reserved: 60, available: 360, reorderLevel: 100 },
  { id: 'i2:w1', itemId: 'i2', warehouseId: 'w1', sku: 'TAP-002', name: 'Packing tape', uom: 'roll', warehouse: 'Main warehouse, Cairo', onHand: 18, reserved: 4, available: 14, reorderLevel: 20 },
  { id: 'i3:w2', itemId: 'i3', warehouseId: 'w2', sku: 'CRT-003', name: 'Carton 40x30', uom: 'piece', warehouse: 'Alexandria store', onHand: 950, reserved: 0, available: 950, reorderLevel: null },
];
const loadStock = async (): Promise<StockRow[]> => {
  const [rows, c] = await Promise.all([api<Stock[]>('/v1/inventory/stock'), cat()]);
  return rows.map((r) => { const it = c.item(r.itemId); return { ...r, id: `${r.itemId}:${r.warehouseId}`, sku: it?.sku ?? '', name: iname(it) || r.itemId, uom: it?.uom ?? '', warehouse: wname(c.wh(r.warehouseId)), reorderLevel: it?.reorderLevel ?? null }; });
};
const low = (r: StockRow) => (r.reorderLevel !== null && r.available <= r.reorderLevel ? 'low' : 'ok');
export const StockOnHandNew = listScreen<StockRow>({
  key: 'stockonhand', section: T('Stock'), title: T('Stock on hand'), load: loadStock, sample: sampleStock,
  id: (r) => r.id, open: (r) => `/inventory/items/${r.itemId}`, name: (r) => r.name, nameLabel: T('Item'), sub: (r) => r.sku,
  cols: [
    { key: 'wh', label: T('Warehouse'), get: (r) => r.warehouse },
    { key: 'onhand', label: T('On hand'), get: (r) => r.onHand, kind: 'num' },
    { key: 'reserved', label: T('Reserved'), get: (r) => r.reserved, kind: 'num' },
    { key: 'available', label: T('Available'), get: (r) => r.available, kind: 'num' },
    { key: 'uom', label: T('Unit'), get: (r) => r.uom },
  ],
  state: { get: low, label: { low: T('Low'), ok: T('Enough') }, tone: { low: 'bad', ok: 'good' } },
});

// ---------------------------------------------------------------- items to restock
type Restock = StockRow & { suggested: number };
export const RestockNew = listScreen<Restock>({
  key: 'restock', section: T('Stock'), title: T('Items to restock'),
  load: async () => (await loadStock()).filter((r) => low(r) === 'low').map((r) => ({ ...r, suggested: Math.max(0, (r.reorderLevel ?? 0) * 2 - r.available) })),
  sample: [{ ...(sampleStock[1] as StockRow), suggested: 26 }],
  id: (r) => r.id, open: (r) => `/purchasing/orders/new?item=${r.itemId}&qty=${r.suggested}`, name: (r) => r.name, nameLabel: T('Item'), sub: (r) => r.warehouse,
  cols: [
    { key: 'available', label: T('Available'), get: (r) => r.available, kind: 'num' },
    { key: 'reorder', label: T('Reorder level'), get: (r) => r.reorderLevel, kind: 'num' },
    { key: 'suggested', label: T('Suggested quantity'), get: (r) => r.suggested, kind: 'num' },
    { key: 'uom', label: T('Unit'), get: (r) => r.uom },
  ],
  group: (r) => r.warehouse,
});

// ---------------------------------------------------------------- reorder levels
type Level = { id: string; sku: string; name: string; uom: string; reorderLevel: number | null; maxLevel: number | null };
const sampleLevels: Level[] = [
  { id: 'i1', sku: 'GLV-001', name: 'Safety gloves', uom: 'pair', reorderLevel: 100, maxLevel: 500 },
  { id: 'i2', sku: 'TAP-002', name: 'Packing tape', uom: 'roll', reorderLevel: 20, maxLevel: 80 },
  { id: 'i3', sku: 'CRT-003', name: 'Carton 40x30', uom: 'piece', reorderLevel: null, maxLevel: null },
];
export const ReorderLevelsNew = listScreen<Level>({
  key: 'reorderlevels', section: T('Stock'), title: T('Reorder levels'),
  load: async () => (await api<Item[]>('/v1/inventory/items')).map((i) => ({ id: i.id, sku: i.sku, name: iname(i), uom: i.uom, reorderLevel: i.reorderLevel, maxLevel: i.maxLevel ?? null })),
  sample: sampleLevels,
  id: (r) => r.id, open: (r) => `/inventory/items/${r.id}`, name: (r) => r.name, nameLabel: T('Item'), sub: (r) => r.sku,
  cols: [
    { key: 'reorder', label: T('Reorder level'), get: (r) => r.reorderLevel, kind: 'num' },
    { key: 'max', label: T('Maximum'), get: (r) => r.maxLevel, kind: 'num' },
    { key: 'uom', label: T('Unit'), get: (r) => r.uom },
  ],
  state: { get: (r) => (r.reorderLevel === null ? 'none' : 'set'), label: { set: T('Set'), none: T('Not set') }, tone: { set: 'good', none: 'watch' } },
});

// ---------------------------------------------------------------- requests (send goods out)
type Req = { id: string; number: string; requesterName: string; warehouseId: string; warehouse?: string; reason: string; status: string; lines: { itemId: string; itemName?: string; qty: number; uom?: string }[]; createdAt: string; decidedAt: string | null; issuedAt: string | null; decisionComment?: string | null };
const REQ = { submitted: T('Waiting for approval'), approved: T('Approved'), rejected: T('Rejected'), issued: T('Sent out'), cancelled: T('Cancelled') };
const REQ_TONE = { submitted: 'watch', approved: 'good', rejected: 'bad', issued: 'good', cancelled: 'plain' } as const;
const sampleReqs: Req[] = [
  { id: 'r1', number: 'OUT-0341', requesterName: 'Karim Adel', warehouseId: 'w1', warehouse: 'Main warehouse, Cairo', reason: 'Sales order SO-0002', status: 'submitted', createdAt: '2026-11-30T09:10:00Z', decidedAt: null, issuedAt: null,
    lines: [{ itemId: 'i1', itemName: 'Safety gloves', qty: 40, uom: 'pair' }, { itemId: 'i2', itemName: 'Packing tape', qty: 6, uom: 'roll' }] },
  { id: 'r2', number: 'OUT-0340', requesterName: 'Mona Saeed', warehouseId: 'w1', warehouse: 'Main warehouse, Cairo', reason: 'Workshop use', status: 'issued', createdAt: '2026-11-28T08:00:00Z', decidedAt: '2026-11-28T10:00:00Z', issuedAt: '2026-11-28T12:30:00Z',
    lines: [{ itemId: 'i3', itemName: 'Carton 40x30', qty: 120, uom: 'piece' }] },
  { id: 'r3', number: 'OUT-0339', requesterName: 'Karim Adel', warehouseId: 'w2', warehouse: 'Alexandria store', reason: 'Damaged packing', status: 'rejected', createdAt: '2026-11-26T15:00:00Z', decidedAt: '2026-11-26T16:20:00Z', issuedAt: null, decisionComment: 'Use the old stock first',
    lines: [{ itemId: 'i2', itemName: 'Packing tape', qty: 30, uom: 'roll' }] },
];
const reqNames = async (r: Req): Promise<Req> => { const c = await cat(); return { ...r, warehouse: wname(c.wh(r.warehouseId)), lines: r.lines.map((l) => ({ ...l, itemName: iname(c.item(l.itemId)) || l.itemId, uom: c.item(l.itemId)?.uom })) }; };
export const RequestsNew = listScreen<Req>({
  key: 'requests', section: T('Stock'), title: T('Requests'),
  load: async () => { const [rows, c] = await Promise.all([api<Req[]>('/v1/inventory/requests'), cat()]); return rows.map((r) => ({ ...r, warehouse: wname(c.wh(r.warehouseId)) })); },
  sample: sampleReqs,
  id: (r) => r.id, open: (r) => `/inventory/requests/${r.id}`, name: (r) => r.number, nameLabel: T('Request'), sub: (r) => r.reason,
  cols: [
    { key: 'by', label: T('Asked by'), get: (r) => r.requesterName },
    { key: 'wh', label: T('Warehouse'), get: (r) => r.warehouse ?? '' },
    { key: 'lines', label: T('Lines'), get: (r) => r.lines.length, kind: 'num' },
    { key: 'date', label: T('Asked on'), get: (r) => r.createdAt.slice(0, 10), kind: 'date' },
  ],
  state: { get: (r) => r.status, label: REQ, tone: REQ_TONE },
  newTo: '/inventory/requests/new', newLabel: T('Send goods out'),
});
export const RequestDocNew = docScreen<Req, Req['lines'][number]>({
  key: 'request', section: T('Stock'), kind: T('Stock request'),
  load: async (id) => reqNames(await api<Req>(`/v1/inventory/requests/${id}`)), sample: sampleReqs[0] as Req,
  title: (d) => d.number, sub: (d) => d.reason, back: { to: '/inventory/requests', label: T('Requests') },
  fields: [
    { key: 'by', label: T('Asked by'), get: (d) => d.requesterName },
    { key: 'wh', label: T('Warehouse'), get: (d) => d.warehouse ?? '' },
    { key: 'date', label: T('Asked on'), get: (d) => d.createdAt.slice(0, 10), kind: 'date' },
    { key: 'decided', label: T('Decided on'), get: (d) => d.decidedAt?.slice(0, 10) ?? '', kind: 'date' },
    { key: 'issued', label: T('Sent out on'), get: (d) => d.issuedAt?.slice(0, 10) ?? '', kind: 'date' },
    { key: 'comment', label: T('Comment'), get: (d) => d.decisionComment ?? '' },
  ],
  key3: [{ key: 'lines', label: T('Lines'), get: (d) => d.lines.length, kind: 'num' }, { key: 'qty', label: T('Quantity'), get: (d) => d.lines.reduce((s, l) => s + l.qty, 0), kind: 'num' }],
  lines: { label: T('Item'), get: (d) => d.lines, name: (l) => l.itemName ?? l.itemId, cols: [{ key: 'qty', label: T('Quantity'), get: (l) => l.qty, kind: 'num' }, { key: 'uom', label: T('Unit'), get: (l) => l.uom ?? '' }] },
  state: { get: (d) => d.status, label: REQ, tone: REQ_TONE, path: ['submitted', 'approved', 'issued'] },
  history: (d) => [
    ...(d.issuedAt ? [{ at: d.issuedAt, text: T('Goods sent out') }] : []),
    ...(d.decidedAt ? [{ at: d.decidedAt, text: d.status === 'rejected' ? T('Rejected') : T('Approved') }] : []),
    { at: d.createdAt, text: T('Request made') },
  ],
  next: (d) => (d.status === 'submitted' ? { label: T('Approve or reject'), to: '/inventory/approvals', hint: T('Someone other than the person who asked decides.') } : d.status === 'approved' ? { label: T('Send the goods out'), hint: T('The storekeeper sends the goods and the stock goes down.') } : null),
});

// ---------------------------------------------------------------- transfers
type Tr = { id: string; number: string; fromWarehouseId: string; toWarehouseId: string; from?: string; to?: string; reason: string; status: string; createdAt: string; decidedAt: string | null; dispatchedAt: string | null; receivedAt: string | null; lines: { itemId: string; itemName?: string; qty: number; uom?: string }[] };
const TR = { submitted: T('Waiting for approval'), approved: T('Approved'), dispatched: T('On the way'), received: T('Received'), rejected: T('Rejected'), cancelled: T('Cancelled') };
const TR_TONE = { submitted: 'watch', approved: 'good', dispatched: 'watch', received: 'good', rejected: 'bad', cancelled: 'plain' } as const;
const sampleTrs: Tr[] = [
  { id: 't1', number: 'TRF-0012', fromWarehouseId: 'w1', toWarehouseId: 'w2', from: 'Main warehouse, Cairo', to: 'Alexandria store', reason: 'Refill the branch', status: 'dispatched', createdAt: '2026-11-29T08:00:00Z', decidedAt: '2026-11-29T09:00:00Z', dispatchedAt: '2026-11-29T13:00:00Z', receivedAt: null,
    lines: [{ itemId: 'i1', itemName: 'Safety gloves', qty: 80, uom: 'pair' }] },
  { id: 't2', number: 'TRF-0011', fromWarehouseId: 'w2', toWarehouseId: 'w1', from: 'Alexandria store', to: 'Main warehouse, Cairo', reason: 'Return extra cartons', status: 'received', createdAt: '2026-11-20T08:00:00Z', decidedAt: '2026-11-20T09:00:00Z', dispatchedAt: '2026-11-20T11:00:00Z', receivedAt: '2026-11-21T10:00:00Z',
    lines: [{ itemId: 'i3', itemName: 'Carton 40x30', qty: 200, uom: 'piece' }] },
];
const trNames = async (t: Tr): Promise<Tr> => { const c = await cat(); return { ...t, from: wname(c.wh(t.fromWarehouseId)), to: wname(c.wh(t.toWarehouseId)), lines: t.lines.map((l) => ({ ...l, itemName: iname(c.item(l.itemId)) || l.itemId, uom: c.item(l.itemId)?.uom })) }; };
export const TransfersNew = listScreen<Tr>({
  key: 'transfers', section: T('Stock'), title: T('Transfers'),
  load: async () => { const [rows, c] = await Promise.all([api<Tr[]>('/v1/inventory/transfers'), cat()]); return rows.map((t) => ({ ...t, from: wname(c.wh(t.fromWarehouseId)), to: wname(c.wh(t.toWarehouseId)) })); },
  sample: sampleTrs,
  id: (r) => r.id, open: (r) => `/inventory/transfers/${r.id}`, name: (r) => r.number, nameLabel: T('Transfer'), sub: (r) => r.reason,
  cols: [
    { key: 'from', label: T('From'), get: (r) => r.from ?? '' },
    { key: 'to', label: T('To'), get: (r) => r.to ?? '' },
    { key: 'lines', label: T('Lines'), get: (r) => r.lines.length, kind: 'num' },
    { key: 'date', label: T('Asked on'), get: (r) => r.createdAt.slice(0, 10), kind: 'date' },
  ],
  state: { get: (r) => r.status, label: TR, tone: TR_TONE },
  newTo: '/inventory/transfers/new', newLabel: T('Move between warehouses'),
});
export const TransferDocNew = docScreen<Tr, Tr['lines'][number]>({
  key: 'transfer', section: T('Stock'), kind: T('Transfer'),
  load: async (id) => trNames(await api<Tr>(`/v1/inventory/transfers/${id}`)), sample: sampleTrs[0] as Tr,
  title: (d) => d.number, sub: (d) => `${d.from ?? ''} → ${d.to ?? ''}`, back: { to: '/inventory/transfers', label: T('Transfers') },
  fields: [
    { key: 'from', label: T('From'), get: (d) => d.from ?? '' },
    { key: 'to', label: T('To'), get: (d) => d.to ?? '' },
    { key: 'reason', label: T('Reason'), get: (d) => d.reason },
    { key: 'date', label: T('Asked on'), get: (d) => d.createdAt.slice(0, 10), kind: 'date' },
    { key: 'sent', label: T('Sent on'), get: (d) => d.dispatchedAt?.slice(0, 10) ?? '', kind: 'date' },
    { key: 'rec', label: T('Received'), get: (d) => d.receivedAt?.slice(0, 10) ?? '', kind: 'date' },
  ],
  key3: [{ key: 'lines', label: T('Lines'), get: (d) => d.lines.length, kind: 'num' }, { key: 'qty', label: T('Quantity'), get: (d) => d.lines.reduce((s, l) => s + l.qty, 0), kind: 'num' }],
  lines: { label: T('Item'), get: (d) => d.lines, name: (l) => l.itemName ?? l.itemId, cols: [{ key: 'qty', label: T('Quantity'), get: (l) => l.qty, kind: 'num' }, { key: 'uom', label: T('Unit'), get: (l) => l.uom ?? '' }] },
  state: { get: (d) => d.status, label: TR, tone: TR_TONE, path: ['submitted', 'approved', 'dispatched', 'received'] },
  history: (d) => [
    ...(d.receivedAt ? [{ at: d.receivedAt, text: T('Received') }] : []),
    ...(d.dispatchedAt ? [{ at: d.dispatchedAt, text: T('Sent on its way') }] : []),
    ...(d.decidedAt ? [{ at: d.decidedAt, text: T('Approved') }] : []),
    { at: d.createdAt, text: T('Transfer asked for') },
  ],
  next: (d) => (d.status === 'dispatched' ? { label: T('Receive it'), hint: T('The receiving warehouse confirms what arrived.') } : d.status === 'submitted' ? { label: T('Approve or reject'), to: '/inventory/approvals' } : null),
});

// ---------------------------------------------------------------- counts
type Count = { id: string; number: string; warehouse: string; status: 'open' | 'submitted' | 'applied' | 'cancelled'; createdAt: string; lines: { itemId: string; itemName: string; expected: number; counted: number | null }[] };
const COUNT = { open: T('Counting'), submitted: T('Waiting for approval'), applied: T('Applied'), cancelled: T('Cancelled') };
const COUNT_TONE = { open: 'watch', submitted: 'watch', applied: 'good', cancelled: 'plain' } as const;
const sampleCounts: Count[] = [
  { id: 'k1', number: 'CNT-0004', warehouse: 'Main warehouse, Cairo', status: 'submitted', createdAt: '2026-11-27T07:30:00Z',
    lines: [{ itemId: 'i1', itemName: 'Safety gloves', expected: 420, counted: 416 }, { itemId: 'i2', itemName: 'Packing tape', expected: 18, counted: 18 }] },
  { id: 'k2', number: 'CNT-0003', warehouse: 'Alexandria store', status: 'applied', createdAt: '2026-10-31T07:30:00Z', lines: [{ itemId: 'i3', itemName: 'Carton 40x30', expected: 960, counted: 950 }] },
];
export const CountsNew = listScreen<Count>({
  key: 'counts', section: T('Stock'), title: T('Counts'), load: () => api<Count[]>('/v1/inventory/counts'), sample: sampleCounts,
  id: (r) => r.id, open: (r) => `/inventory/counts/${r.id}`, name: (r) => r.number, nameLabel: T('Count'), sub: (r) => r.warehouse,
  cols: [
    { key: 'date', label: T('Started'), get: (r) => r.createdAt.slice(0, 10), kind: 'date' },
    { key: 'lines', label: T('Lines'), get: (r) => r.lines?.length ?? null, kind: 'num' },
    { key: 'diff', label: T('Differences'), get: (r) => r.lines?.filter((l) => l.counted !== null && l.counted !== l.expected).length ?? null, kind: 'num' },
  ],
  state: { get: (r) => r.status, label: COUNT, tone: COUNT_TONE },
  newTo: '/inventory/count', newLabel: T('Count stock'),
});
export const CountDocNew = docScreen<Count, Count['lines'][number]>({
  key: 'count', section: T('Stock'), kind: T('Stock count'), load: (id) => api<Count>(`/v1/inventory/counts/${id}`), sample: sampleCounts[0] as Count,
  title: (d) => d.number, sub: (d) => d.warehouse, back: { to: '/inventory/counts', label: T('Counts') },
  fields: [{ key: 'wh', label: T('Warehouse'), get: (d) => d.warehouse }, { key: 'date', label: T('Started'), get: (d) => d.createdAt.slice(0, 10), kind: 'date' }],
  key3: [{ key: 'lines', label: T('Lines'), get: (d) => d.lines.length, kind: 'num' }, { key: 'diff', label: T('Differences'), get: (d) => d.lines.filter((l) => l.counted !== null && l.counted !== l.expected).length, kind: 'num' }],
  lines: { label: T('Item'), get: (d) => d.lines, name: (l) => l.itemName, cols: [
    { key: 'exp', label: T('Expected'), get: (l) => l.expected, kind: 'num' },
    { key: 'cnt', label: T('Counted'), get: (l) => l.counted, kind: 'num' },
    { key: 'diff', label: T('Difference'), get: (l) => (l.counted === null ? null : l.counted - l.expected), kind: 'num' },
  ] },
  state: { get: (d) => d.status, label: COUNT, tone: COUNT_TONE, path: ['open', 'submitted', 'applied'] },
  history: (d) => [{ at: d.createdAt, text: T('Count started') }],
  next: (d) => (d.status === 'submitted' ? { label: T('Approve or reject'), to: '/inventory/approvals', hint: T('Approving puts the counted quantities into the books.') } : null),
});

// ---------------------------------------------------------------- adjustments
type Adj = { id: string; number: string; itemId: string; itemName?: string; warehouseId: string; warehouse?: string; countedQty: number; expectedQty: number; delta: number; reason: string; status: string; createdAt: string };
const ADJ = { submitted: T('Waiting for approval'), applied: T('Applied'), rejected: T('Rejected'), cancelled: T('Cancelled') };
export const AdjustmentsNew = listScreen<Adj>({
  key: 'adjustments', section: T('Stock'), title: T('Adjustments'),
  load: async () => { const [rows, c] = await Promise.all([api<Adj[]>('/v1/inventory/adjustments'), cat()]); return rows.map((a) => ({ ...a, itemName: iname(c.item(a.itemId)) || a.itemId, warehouse: wname(c.wh(a.warehouseId)) })); },
  sample: [
    { id: 'a1', number: 'ADJ-0008', itemId: 'i1', itemName: 'Safety gloves', warehouseId: 'w1', warehouse: 'Main warehouse, Cairo', countedQty: 416, expectedQty: 420, delta: -4, reason: 'Count CNT-0004', status: 'submitted', createdAt: '2026-11-27T09:00:00Z' },
    { id: 'a2', number: 'ADJ-0007', itemId: 'i3', itemName: 'Carton 40x30', warehouseId: 'w2', warehouse: 'Alexandria store', countedQty: 950, expectedQty: 960, delta: -10, reason: 'Water damage', status: 'applied', createdAt: '2026-10-31T09:00:00Z' },
  ],
  id: (r) => r.id, name: (r) => r.number, nameLabel: T('Adjustment'), sub: (r) => r.reason,
  cols: [
    { key: 'item', label: T('Item'), get: (r) => r.itemName ?? '' },
    { key: 'wh', label: T('Warehouse'), get: (r) => r.warehouse ?? '' },
    { key: 'delta', label: T('Difference'), get: (r) => r.delta, kind: 'num' },
    { key: 'date', label: T('Asked on'), get: (r) => r.createdAt.slice(0, 10), kind: 'date' },
  ],
  state: { get: (r) => r.status, label: ADJ, tone: { submitted: 'watch', applied: 'good', rejected: 'bad', cancelled: 'plain' } },
});

// ---------------------------------------------------------------- item groups, batches, ledger
type Group = { id: string; code: string; name: string; parent?: string; items: number };
export const ItemGroupsNew = listScreen<Group>({
  key: 'itemgroups', section: T('Stock'), title: T('Item groups'), load: () => api<Group[]>('/v1/inventory/item-groups'),
  sample: [
    { id: 'g1', code: '10', name: 'Packing', items: 0 }, { id: 'g2', code: '1010', name: 'Tape and film', parent: 'Packing', items: 2 },
    { id: 'g3', code: '1020', name: 'Cartons', parent: 'Packing', items: 1 }, { id: 'g4', code: '20', name: 'Safety', items: 0 }, { id: 'g5', code: '2010', name: 'Gloves', parent: 'Safety', items: 1 },
  ],
  id: (r) => r.id, name: (r) => r.name, nameLabel: T('Group'), sub: (r) => r.parent ?? '',
  cols: [{ key: 'code', label: T('Code'), get: (r) => r.code, kind: 'code' }, { key: 'items', label: T('Items'), get: (r) => r.items ?? null, kind: 'num' }],
  group: (r) => r.parent ?? '',
});
type Batch = { id: string; batchNo: string; itemName: string; warehouse: string; qty: number; expiryDate: string | null };
const today = new Date().toISOString().slice(0, 10);
export const BatchesNew = listScreen<Batch>({
  key: 'batches', section: T('Stock'), title: T('Batches and expiry'), load: () => api<Batch[]>('/v1/inventory/batches'),
  sample: [
    { id: 'b1', batchNo: 'L2311-A', itemName: 'Safety gloves', warehouse: 'Main warehouse, Cairo', qty: 120, expiryDate: '2026-11-20' },
    { id: 'b2', batchNo: 'L2312-B', itemName: 'Safety gloves', warehouse: 'Main warehouse, Cairo', qty: 300, expiryDate: '2026-12-20' },
    { id: 'b3', batchNo: 'T-0099', itemName: 'Packing tape', warehouse: 'Alexandria store', qty: 18, expiryDate: '2027-06-30' },
  ],
  id: (r) => r.id, name: (r) => r.batchNo, nameLabel: T('Batch'), sub: (r) => r.itemName,
  cols: [{ key: 'wh', label: T('Warehouse'), get: (r) => r.warehouse }, { key: 'qty', label: T('Quantity'), get: (r) => r.qty, kind: 'num' }, { key: 'exp', label: T('Expiry date'), get: (r) => r.expiryDate ?? '', kind: 'date' }],
  state: { get: (r) => (!r.expiryDate ? 'none' : r.expiryDate < today ? 'expired' : 'good'), label: { expired: T('Expired'), good: T('In date'), none: T('No expiry') }, tone: { expired: 'bad', good: 'good', none: 'plain' } },
});
type Move = { id: number; itemId: string; itemName?: string; warehouseId: string; warehouse?: string; qty: number; kind: string; ref: string | null; requestNumber?: string | null; postedBy: string; postedAt: string };
const KIND = { receipt: T('Received'), issue: T('Sent out'), transfer_out: T('Moved out'), transfer_in: T('Moved in') };
export const LedgerNew = listScreen<Move>({
  key: 'ledger', section: T('Stock'), title: T('Stock ledger'),
  load: async () => { const [rows, c] = await Promise.all([api<Move[]>('/v1/inventory/ledger'), cat()]); return rows.map((m) => ({ ...m, itemName: iname(c.item(m.itemId)) || m.itemId, warehouse: wname(c.wh(m.warehouseId)) })); },
  sample: [
    { id: 3, itemId: 'i1', itemName: 'Safety gloves', warehouseId: 'w1', warehouse: 'Main warehouse, Cairo', qty: -40, kind: 'issue', ref: null, requestNumber: 'OUT-0340', postedBy: 'Mona Saeed', postedAt: '2026-11-28T12:30:00Z' },
    { id: 2, itemId: 'i3', itemName: 'Carton 40x30', warehouseId: 'w2', warehouse: 'Alexandria store', qty: 200, kind: 'transfer_in', ref: 'TRF-0011', postedBy: 'Karim Adel', postedAt: '2026-11-21T10:00:00Z' },
    { id: 1, itemId: 'i2', itemName: 'Packing tape', warehouseId: 'w1', warehouse: 'Main warehouse, Cairo', qty: 80, kind: 'receipt', ref: 'PO-0006', postedBy: 'Layla Hassan', postedAt: '2026-11-20T09:00:00Z' },
  ],
  id: (r) => String(r.id), name: (r) => r.itemName ?? r.itemId, nameLabel: T('Item'), sub: (r) => r.requestNumber ?? r.ref ?? '',
  cols: [
    { key: 'wh', label: T('Warehouse'), get: (r) => r.warehouse ?? '' },
    { key: 'qty', label: T('Quantity'), get: (r) => r.qty, kind: 'num' },
    { key: 'by', label: T('Posted by'), get: (r) => r.postedBy },
    { key: 'date', label: T('Date'), get: (r) => r.postedAt.slice(0, 10), kind: 'date' },
  ],
  state: { get: (r) => r.kind, label: KIND, tone: { receipt: 'good', transfer_in: 'good', issue: 'plain', transfer_out: 'plain' } },
});

// ---------------------------------------------------------------- an item (record)
type ItemRec = Item & { stock: { warehouse: string; onHand: number; available: number }[] };
export const ItemDocNew = docScreen<ItemRec, ItemRec['stock'][number] & { id?: string }>({
  key: 'item', section: T('Stock'), kind: T('Item'),
  load: async (id) => {
    const [c, stock] = await Promise.all([cat(), api<Stock[]>('/v1/inventory/stock').catch(() => [] as Stock[])]);
    const it = c.item(id);
    if (!it) throw new Error('not_found');
    return { ...it, name: iname(it), stock: stock.filter((s) => s.itemId === id).map((s) => ({ warehouse: wname(c.wh(s.warehouseId)), onHand: s.onHand, available: s.available })) };
  },
  sample: { id: 'i1', sku: 'GLV-001', name: 'Safety gloves', uom: 'pair', reorderLevel: 100, maxLevel: 500, barcode: '6221234500017', stock: [{ warehouse: 'Main warehouse, Cairo', onHand: 420, available: 360 }, { warehouse: 'Alexandria store', onHand: 35, available: 35 }] },
  title: (d) => d.name, sub: (d) => d.sku, back: { to: '/inventory/stock', label: T('Stock on hand') },
  fields: [
    { key: 'sku', label: T('Code'), get: (d) => d.sku, kind: 'code' },
    { key: 'uom', label: T('Unit'), get: (d) => d.uom },
    { key: 'reorder', label: T('Reorder level'), get: (d) => d.reorderLevel, kind: 'num' },
    { key: 'max', label: T('Maximum'), get: (d) => d.maxLevel ?? null, kind: 'num' },
    { key: 'barcode', label: T('Barcode'), get: (d) => d.barcode ?? '', kind: 'code' },
  ],
  key3: [
    { key: 'onhand', label: T('On hand'), get: (d) => d.stock.reduce((s, x) => s + x.onHand, 0), kind: 'num' },
    { key: 'available', label: T('Available'), get: (d) => d.stock.reduce((s, x) => s + x.available, 0), kind: 'num' },
    { key: 'reorder', label: T('Reorder level'), get: (d) => d.reorderLevel, kind: 'num' },
  ],
  lines: { label: T('Warehouse'), get: (d) => d.stock, name: (l) => l.warehouse, cols: [{ key: 'onhand', label: T('On hand'), get: (l) => l.onHand, kind: 'num' }, { key: 'available', label: T('Available'), get: (l) => l.available, kind: 'num' }] },
  next: (d) => ({ label: T('Order more'), to: `/purchasing/orders/new?item=${d.id}` }),
});
