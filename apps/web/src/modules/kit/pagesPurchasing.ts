import { api } from '../../lib/api';
import { docScreen } from './DocKit';
import { T, listScreen } from './ListKit';

// Purchasing pages in the page kits (new UI, Design Lab 2). Data from the same API as the old pages; sample rows for the sample build.

type Party = { id: string; code?: string; name: string; contact?: string; city?: string; phone?: string; paymentTermsDays?: number | null };
type Named = { id: string; name: string; sku?: string };
type POLine = { itemId: string; itemName?: string; qty: number; unitCostMinor: number; receivedQty?: number; currency?: string };
type PO = {
  id: string; number: string; supplierId: string; supplierName?: string; warehouseId: string; warehouseName?: string; status: 'ordered' | 'received' | 'cancelled';
  lines: POLine[]; totalMinor: number; currency: string; createdAt: string; receivedAt: string | null; promisedDate?: string | null; supplierRef?: string | null;
  approval?: string; partlyReceived?: boolean;
};

const names = async () => {
  const [sup, wh, items] = await Promise.all([
    api<Party[]>('/v1/purchasing/suppliers').catch(() => [] as Party[]),
    api<Named[]>('/v1/inventory/warehouses').catch(() => [] as Named[]),
    api<Named[]>('/v1/inventory/items').catch(() => [] as Named[]),
  ]);
  return {
    sup: (id: string) => sup.find((x) => x.id === id)?.name ?? '',
    wh: (id: string) => wh.find((x) => x.id === id)?.name ?? '',
    item: (id: string) => items.find((x) => x.id === id)?.name ?? id,
  };
};
const withNames = async (o: PO) => {
  const n = await names();
  return { ...o, supplierName: n.sup(o.supplierId), warehouseName: n.wh(o.warehouseId), lines: o.lines.map((l) => ({ ...l, itemName: n.item(l.itemId), currency: o.currency })) };
};
const STATE = { ordered: T('Ordered'), received: T('Received'), cancelled: T('Cancelled') };
const TONE = { ordered: 'watch', received: 'good', cancelled: 'bad' } as const;

const samplePOs: PO[] = [
  { id: 'po1', number: 'PO-0007', supplierId: 's1', supplierName: 'Nile Packaging Co.', warehouseId: 'w1', warehouseName: 'Main warehouse, Cairo', status: 'ordered', totalMinor: 2350000, currency: 'EGP', createdAt: '2026-11-28T09:00:00Z', receivedAt: null, promisedDate: '2026-12-03',
    lines: [{ itemId: 'i1', itemName: 'Pallet wrap 23 micron', qty: 50, unitCostMinor: 32000, currency: 'EGP' }, { itemId: 'i2', itemName: 'Corner boards', qty: 300, unitCostMinor: 2500, currency: 'EGP' }] },
  { id: 'po2', number: 'PO-0006', supplierId: 's2', supplierName: 'Delta Plastics', warehouseId: 'w1', warehouseName: 'Main warehouse, Cairo', status: 'received', totalMinor: 1240000, currency: 'EGP', createdAt: '2026-11-20T09:00:00Z', receivedAt: '2026-11-24T13:00:00Z',
    lines: [{ itemId: 'i3', itemName: 'Stretch film hand roll', qty: 80, unitCostMinor: 15500, receivedQty: 80, currency: 'EGP' }] },
  { id: 'po3', number: 'PO-0005', supplierId: 's1', supplierName: 'Nile Packaging Co.', warehouseId: 'w2', warehouseName: 'Alexandria store', status: 'cancelled', totalMinor: 480000, currency: 'EGP', createdAt: '2026-11-10T09:00:00Z', receivedAt: null,
    lines: [{ itemId: 'i2', itemName: 'Corner boards', qty: 192, unitCostMinor: 2500, currency: 'EGP' }] },
];

export const PurchaseOrdersNew = listScreen<PO>({
  key: 'purchaseorders', section: T('Buy'), title: T('Purchase orders'),
  load: async () => { const [orders, n] = await Promise.all([api<PO[]>('/v1/purchasing/orders'), names()]); return orders.map((o) => ({ ...o, supplierName: n.sup(o.supplierId), warehouseName: n.wh(o.warehouseId) })); },
  sample: samplePOs,
  id: (r) => r.id, open: (r) => `/purchasing/orders/${r.id}`, name: (r) => r.number, nameLabel: T('Order'), sub: (r) => r.supplierName ?? '',
  cols: [
    { key: 'wh', label: T('Warehouse'), get: (r) => r.warehouseName ?? '' },
    { key: 'date', label: T('Ordered'), get: (r) => r.createdAt.slice(0, 10), kind: 'date' },
    { key: 'promised', label: T('Promised date'), get: (r) => r.promisedDate ?? '', kind: 'date' },
    { key: 'total', label: T('Total'), get: (r) => r.totalMinor, kind: 'money', currency: (r) => r.currency },
  ],
  state: { get: (r) => r.status, label: STATE, tone: TONE },
  newTo: '/purchasing/orders/new', newLabel: T('New purchase order'),
});

const sampleSuppliers: Party[] = [
  { id: 's1', code: 'S-00001', name: 'Nile Packaging Co.', contact: 'Ahmed Samir', city: 'Cairo', phone: '+20 2 2789 1234', paymentTermsDays: 30 },
  { id: 's2', code: 'S-00002', name: 'Delta Plastics', contact: 'Rania Ezz', city: '10th of Ramadan', phone: '+20 15 412 3456', paymentTermsDays: 60 },
  { id: 's3', code: 'S-00003', name: 'Suez Logistics', contact: 'Tarek Helmy', city: 'Suez', phone: '+20 62 345 6789', paymentTermsDays: 15 },
];
export const SuppliersNew = listScreen<Party>({
  key: 'suppliers', section: T('Buy'), title: T('Suppliers'),
  load: () => api<Party[]>('/v1/purchasing/suppliers'), sample: sampleSuppliers,
  id: (r) => r.id, name: (r) => r.name, nameLabel: T('Supplier'), sub: (r) => r.city ?? '',
  cols: [
    { key: 'code', label: T('Code'), get: (r) => r.code ?? '', kind: 'code' },
    { key: 'contact', label: T('Contact'), get: (r) => r.contact ?? '' },
    { key: 'phone', label: T('Phone'), get: (r) => r.phone ?? '' },
    { key: 'terms', label: T('Payment terms (days)'), get: (r) => r.paymentTermsDays ?? null, kind: 'num' },
  ],
  group: (r) => r.city ?? '',
});

type BillLine = { orderLineId: string; qty: number; unitCostMinor: number; taxRate?: number; grossMinor?: number; currency?: string };
type Bill = { id: string; number: string; supplierId: string; supplierName?: string; orderId: string; invoiceDate: string; dueDate?: string; currency: string; createdAt: string; totalMinor: number; netMinor?: number; taxMinor?: number; vatDeductible?: boolean; lines: BillLine[] };
const sampleBills: Bill[] = [
  { id: 'pi1', number: 'NP-55120', supplierId: 's2', supplierName: 'Delta Plastics', orderId: 'po2', invoiceDate: '2026-11-24', dueDate: '2027-01-23', currency: 'EGP', createdAt: '2026-11-24T14:00:00Z', totalMinor: 1413600, netMinor: 1240000, taxMinor: 173600, vatDeductible: true,
    lines: [{ orderLineId: 'Stretch film hand roll', qty: 80, unitCostMinor: 15500, taxRate: 14, grossMinor: 1413600, currency: 'EGP' }] },
  { id: 'pi2', number: 'NPC-9931', supplierId: 's1', supplierName: 'Nile Packaging Co.', orderId: 'po0', invoiceDate: '2026-11-05', dueDate: '2026-12-05', currency: 'EGP', createdAt: '2026-11-05T11:00:00Z', totalMinor: 2850000, netMinor: 2500000, taxMinor: 350000, vatDeductible: true,
    lines: [{ orderLineId: 'Pallet wrap 23 micron', qty: 78, unitCostMinor: 32000, taxRate: 14, grossMinor: 2850000, currency: 'EGP' }] },
];
export const PurchaseInvoicesNew = listScreen<Bill>({
  key: 'purchaseinvoices', section: T('Buy'), title: T('Purchase invoices'),
  load: async () => { const [bills, n] = await Promise.all([api<Bill[]>('/v1/purchasing/supplier-invoices'), names()]); return bills.map((b) => ({ ...b, supplierName: n.sup(b.supplierId) })); },
  sample: sampleBills,
  id: (r) => r.id, open: (r) => `/purchasing/invoices/${r.id}`, name: (r) => r.number, nameLabel: T('Invoice'), sub: (r) => r.supplierName ?? '',
  cols: [
    { key: 'date', label: T('Invoice date'), get: (r) => r.invoiceDate, kind: 'date' },
    { key: 'due', label: T('Due date'), get: (r) => r.dueDate ?? '', kind: 'date' },
    { key: 'tax', label: T('VAT'), get: (r) => r.taxMinor ?? null, kind: 'money', currency: (r) => r.currency },
    { key: 'total', label: T('Total'), get: (r) => r.totalMinor, kind: 'money', currency: (r) => r.currency },
  ],
  group: (r) => r.supplierName ?? '',
});

export const PurchaseOrderDocNew = docScreen<PO, POLine>({
  key: 'purchaseorder', section: T('Buy'), kind: T('Purchase order'),
  load: async (id) => withNames(await api<PO>(`/v1/purchasing/orders/${id}`)),
  sample: samplePOs[0] as PO,
  title: (d) => d.number, sub: (d) => d.supplierName ?? '', back: { to: '/purchasing', label: T('Purchase orders') },
  fields: [
    { key: 'supplier', label: T('Supplier'), get: (d) => d.supplierName ?? '' },
    { key: 'wh', label: T('Warehouse'), get: (d) => d.warehouseName ?? '' },
    { key: 'date', label: T('Ordered'), get: (d) => d.createdAt.slice(0, 10), kind: 'date' },
    { key: 'promised', label: T('Promised date'), get: (d) => d.promisedDate ?? '', kind: 'date' },
    { key: 'ref', label: T('Supplier reference'), get: (d) => d.supplierRef ?? '' },
    { key: 'received', label: T('Received'), get: (d) => d.receivedAt?.slice(0, 10) ?? '', kind: 'date' },
  ],
  key3: [
    { key: 'total', label: T('Total'), get: (d) => d.totalMinor, kind: 'money', currency: (d) => d.currency },
    { key: 'lines', label: T('Lines'), get: (d) => d.lines.length, kind: 'num' },
    { key: 'promised', label: T('Promised date'), get: (d) => d.promisedDate ?? '', kind: 'date' },
  ],
  lines: {
    label: T('Item'), get: (d) => d.lines, name: (l) => l.itemName ?? l.itemId,
    cols: [
      { key: 'qty', label: T('Quantity'), get: (l) => l.qty, kind: 'num' },
      { key: 'rec', label: T('Received'), get: (l) => l.receivedQty ?? null, kind: 'num' },
      { key: 'cost', label: T('Unit cost'), get: (l) => l.unitCostMinor, kind: 'money', currency: (l) => l.currency ?? 'EGP' },
      { key: 'total', label: T('Total'), get: (l) => l.qty * l.unitCostMinor, kind: 'money', currency: (l) => l.currency ?? 'EGP' },
    ],
  },
  state: { get: (d) => d.status, label: STATE, tone: TONE, path: ['ordered', 'received'] },
  history: (d) => [...(d.receivedAt ? [{ at: d.receivedAt, text: T('Goods received') }] : []), { at: d.createdAt, text: T('Order placed') }],
  next: (d) => (d.status === 'ordered' ? { label: T('Receive goods'), to: '/inventory/receive', hint: T('Receive what the supplier delivered against this order.') } : null),
});

export const PurchaseInvoiceDocNew = docScreen<Bill, BillLine>({
  key: 'purchaseinvoice', section: T('Buy'), kind: T('Purchase invoice'),
  load: async (id) => {
    const [b, n] = await Promise.all([api<Bill>(`/v1/purchasing/supplier-invoices/${id}`), names()]);
    return { ...b, supplierName: n.sup(b.supplierId), lines: b.lines.map((l) => ({ ...l, currency: b.currency })) };
  },
  sample: sampleBills[0] as Bill,
  title: (d) => d.number, sub: (d) => d.supplierName ?? '', back: { to: '/purchasing/invoices', label: T('Purchase invoices') },
  fields: [
    { key: 'supplier', label: T('Supplier'), get: (d) => d.supplierName ?? '' },
    { key: 'date', label: T('Invoice date'), get: (d) => d.invoiceDate, kind: 'date' },
    { key: 'due', label: T('Due date'), get: (d) => d.dueDate ?? '', kind: 'date' },
    { key: 'net', label: T('Before VAT'), get: (d) => d.netMinor ?? null, kind: 'money', currency: (d) => d.currency },
    { key: 'tax', label: T('VAT'), get: (d) => d.taxMinor ?? null, kind: 'money', currency: (d) => d.currency },
    { key: 'deduct', label: T('VAT deductible'), get: (d) => (d.vatDeductible === undefined ? '' : d.vatDeductible ? T('Yes') : T('No')) },
  ],
  key3: [
    { key: 'total', label: T('Total'), get: (d) => d.totalMinor, kind: 'money', currency: (d) => d.currency },
    { key: 'tax', label: T('VAT'), get: (d) => d.taxMinor ?? null, kind: 'money', currency: (d) => d.currency },
    { key: 'due', label: T('Due date'), get: (d) => d.dueDate ?? '', kind: 'date' },
  ],
  lines: {
    label: T('Lines'), get: (d) => d.lines, name: (l) => l.orderLineId,
    cols: [
      { key: 'qty', label: T('Quantity'), get: (l) => l.qty, kind: 'num' },
      { key: 'cost', label: T('Unit cost'), get: (l) => l.unitCostMinor, kind: 'money', currency: (l) => l.currency ?? 'EGP' },
      { key: 'rate', label: T('VAT rate'), get: (l) => (l.taxRate === undefined ? '' : `${l.taxRate}%`) },
      { key: 'gross', label: T('Total'), get: (l) => l.grossMinor ?? l.qty * l.unitCostMinor, kind: 'money', currency: (l) => l.currency ?? 'EGP' },
    ],
  },
  history: (d) => [{ at: d.createdAt, text: T('Invoice recorded') }],
  next: () => ({ label: T('Record a payment'), to: '/finance/payments', hint: T('Pay this supplier from a bank or cash account.') }),
});
