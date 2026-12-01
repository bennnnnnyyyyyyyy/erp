import { api } from '../../lib/api';
import { type DocCfg, docScreen } from './DocKit';
import { T, listScreen } from './ListKit';

// Sales list pages in the list kit (new UI, Design Lab 2). Data from the same API as the old pages; sample rows for the sample build.

type Party = { id: string; code?: string; name: string; contact?: string; city?: string; phone?: string; paymentTermsDays?: number | null };
const partyCols = [
  { key: 'code', label: T('Code'), get: (r: Party) => r.code ?? '', kind: 'code' as const },
  { key: 'contact', label: T('Contact'), get: (r: Party) => r.contact ?? '' },
  { key: 'city', label: T('City'), get: (r: Party) => r.city ?? '' },
  { key: 'phone', label: T('Phone'), get: (r: Party) => r.phone ?? '' },
  { key: 'terms', label: T('Payment terms (days)'), get: (r: Party) => r.paymentTermsDays ?? null, kind: 'num' as const },
];
const sampleParties = (prefix: string): Party[] => [
  { id: `${prefix}1`, code: `${prefix.toUpperCase()}-00001`, name: 'Al-Ahram Distribution', contact: 'Mona Adel', city: 'Cairo', phone: '+20 2 2345 6789', paymentTermsDays: 30 },
  { id: `${prefix}2`, code: `${prefix.toUpperCase()}-00002`, name: 'Sphinx Retail Group', contact: 'Karim Fawzy', city: 'Giza', phone: '+20 2 3456 7890', paymentTermsDays: 15 },
  { id: `${prefix}3`, code: `${prefix.toUpperCase()}-00003`, name: 'Delta Pharmacies', contact: 'Hoda Nabil', city: 'Alexandria', phone: '+20 3 456 7891', paymentTermsDays: 45 },
];

export const CustomersNew = listScreen<Party>({
  key: 'customers', section: T('Sell'), title: T('Customers'),
  load: () => api<Party[]>('/v1/sales/customers'), sample: sampleParties('c'),
  id: (r) => r.id, open: (r) => `/sales/customers/${r.id}`, name: (r) => r.name, nameLabel: T('Customer'), sub: (r) => r.city ?? '',
  cols: partyCols, group: (r) => r.city ?? '',
});

type Invoice = { id: string; number: string; customerId: string; customerName?: string; invoiceDate: string; dueDate?: string; currency: string; status: 'issued' | 'void'; totalMinor: number; creditedMinor?: number };
const sampleInvoices: Invoice[] = [
  { id: 'si1', number: 'INV-1112', customerId: 'c1', customerName: 'Al-Ahram Distribution', invoiceDate: '2026-11-12', dueDate: '2026-12-12', currency: 'EGP', status: 'issued', totalMinor: 30780000 },
  { id: 'si2', number: 'INV-1111', customerId: 'c2', customerName: 'Sphinx Retail Group', invoiceDate: '2026-11-08', dueDate: '2026-11-23', currency: 'EGP', status: 'issued', totalMinor: 18240000, creditedMinor: 1200000 },
  { id: 'si3', number: 'INV-1110', customerId: 'c3', customerName: 'Delta Pharmacies', invoiceDate: '2026-10-29', dueDate: '2026-12-13', currency: 'EGP', status: 'void', totalMinor: 4560000 },
  { id: 'si4', number: 'INV-1109', customerId: 'c1', customerName: 'Al-Ahram Distribution', invoiceDate: '2026-10-20', dueDate: '2026-11-19', currency: 'EGP', status: 'issued', totalMinor: 22110000 },
];
export const SalesInvoicesNew = listScreen<Invoice>({
  key: 'salesinvoices', section: T('Sell'), title: T('Sales invoices'),
  load: async () => {
    const [inv, cust] = await Promise.all([api<Invoice[]>('/v1/sales/invoices'), api<Party[]>('/v1/sales/customers').catch(() => [] as Party[])]);
    return inv.map((i) => ({ ...i, customerName: cust.find((c) => c.id === i.customerId)?.name ?? '' }));
  },
  sample: sampleInvoices,
  id: (r) => r.id, open: (r) => `/sales/invoices/${r.id}`, name: (r) => r.number, nameLabel: T('Invoice'), sub: (r) => r.customerName ?? '',
  cols: [
    { key: 'date', label: T('Invoice date'), get: (r) => r.invoiceDate, kind: 'date' },
    { key: 'due', label: T('Due date'), get: (r) => r.dueDate ?? '', kind: 'date' },
    { key: 'total', label: T('Total'), get: (r) => r.totalMinor, kind: 'money', currency: (r) => r.currency },
    { key: 'credited', label: T('Credited'), get: (r) => r.creditedMinor ?? 0, kind: 'money', currency: (r) => r.currency },
  ],
  state: { get: (r) => r.status, label: { issued: T('Issued'), void: T('Void') }, tone: { issued: 'good', void: 'bad' } },
});

type PriceList = { id: string; name: string; customerGroupId: string; groupName?: string; currency: string; validFrom: string; validTo: string | null; includesVat: boolean };
type Group = { id: string; name: string };
const samplePriceLists: PriceList[] = [
  { id: 'pl1', name: 'Wholesale 2026', customerGroupId: 'g1', groupName: 'Wholesale', currency: 'EGP', validFrom: '2026-01-01', validTo: null, includesVat: false },
  { id: 'pl2', name: 'Pharmacies Q4', customerGroupId: 'g2', groupName: 'Pharmacies', currency: 'EGP', validFrom: '2026-10-01', validTo: '2026-12-31', includesVat: true },
  { id: 'pl3', name: 'Export (USD)', customerGroupId: 'g3', groupName: 'Export', currency: 'USD', validFrom: '2026-06-01', validTo: null, includesVat: false },
];
export const PricesNew = listScreen<PriceList>({
  key: 'prices', section: T('Sell'), title: T('Prices'),
  load: async () => {
    const [lists, groups] = await Promise.all([api<PriceList[]>('/v1/sales/price-lists'), api<Group[]>('/v1/sales/customer-groups').catch(() => [] as Group[])]);
    return lists.map((l) => ({ ...l, groupName: groups.find((g) => g.id === l.customerGroupId)?.name ?? '' }));
  },
  sample: samplePriceLists,
  id: (r) => r.id, name: (r) => r.name, nameLabel: T('Price list'), sub: (r) => r.groupName ?? '',
  cols: [
    { key: 'currency', label: T('Currency'), get: (r) => r.currency, kind: 'code' },
    { key: 'from', label: T('Valid from'), get: (r) => r.validFrom, kind: 'date' },
    { key: 'to', label: T('Valid to'), get: (r) => r.validTo ?? '', kind: 'date' },
    { key: 'vat', label: T('Prices include VAT'), get: (r) => (r.includesVat ? T('Yes') : T('No')) },
  ],
  group: (r) => r.groupName ?? '',
});

type Online = { id: string; shopify_order_id: string; shopify_name: string | null; status: 'imported' | 'review'; review_reason: string | null; sales_order_id: string | null; total_minor: number | null; currency: string | null; created_at: string };
const sampleOnline: Online[] = [
  { id: 'oo1', shopify_order_id: '5012', shopify_name: '#1042', status: 'imported', review_reason: null, sales_order_id: 'o2', total_minor: 182000, currency: 'EGP', created_at: '2026-11-30T09:12:00Z' },
  { id: 'oo2', shopify_order_id: '5013', shopify_name: '#1043', status: 'review', review_reason: 'Item not found: SKU WRP-009', sales_order_id: null, total_minor: 64000, currency: 'EGP', created_at: '2026-11-30T11:40:00Z' },
  { id: 'oo3', shopify_order_id: '5014', shopify_name: '#1044', status: 'imported', review_reason: null, sales_order_id: 'o1', total_minor: 99500, currency: 'EGP', created_at: '2026-11-29T16:05:00Z' },
];
export const OnlineOrdersNew = listScreen<Online>({
  key: 'onlineorders', section: T('Sell'), title: T('Online orders'),
  load: () => api<Online[]>('/v1/sales/online-orders'), sample: sampleOnline,
  id: (r) => r.id, open: (r) => (r.sales_order_id ? `/sales/orders/${r.sales_order_id}` : '/sales/online-orders'),
  name: (r) => r.shopify_name ?? r.shopify_order_id, nameLabel: T('Order'), sub: (r) => r.review_reason ?? '',
  cols: [
    { key: 'date', label: T('Received'), get: (r) => r.created_at.slice(0, 10), kind: 'date' },
    { key: 'total', label: T('Total'), get: (r) => r.total_minor ?? 0, kind: 'money', currency: (r) => r.currency ?? 'EGP' },
  ],
  state: { get: (r) => r.status, label: { imported: T('Imported'), review: T('Needs review') }, tone: { imported: 'good', review: 'watch' } },
});

// ---------------------------------------------------------------- documents
type InvLine = { id?: string; orderLineId: string; qty: number; unitPriceMinor: number; taxRate?: number; netMinor?: number; taxMinor?: number; grossMinor?: number; currency?: string };
type InvoiceFull = Invoice & { orderId?: string; netMinor?: number; taxMinor?: number; grossMinor?: number; createdAt?: string; lines: InvLine[] };
const sampleInvoiceFull: InvoiceFull = {
  ...(sampleInvoices[0] as Invoice), orderId: 'o2', netMinor: 27000000, taxMinor: 3780000, grossMinor: 30780000, createdAt: '2026-11-12T10:20:00Z',
  lines: [
    { id: 'l1', orderLineId: 'Pallet wrap 23 micron', qty: 300, unitPriceMinor: 45000, taxRate: 14, netMinor: 13500000, taxMinor: 1890000, grossMinor: 15390000, currency: 'EGP' },
    { id: 'l2', orderLineId: 'Stretch film hand roll', qty: 450, unitPriceMinor: 30000, taxRate: 14, netMinor: 13500000, taxMinor: 1890000, grossMinor: 15390000, currency: 'EGP' },
  ],
};
const invoiceDoc: DocCfg<InvoiceFull, InvLine> = {
  key: 'salesinvoice', section: T('Sell'), kind: T('Sales invoice'),
  load: async (id) => {
    const [inv, cust] = await Promise.all([api<InvoiceFull>(`/v1/sales/invoices/${id}`), api<Party[]>('/v1/sales/customers').catch(() => [] as Party[])]);
    return { ...inv, customerName: cust.find((c) => c.id === inv.customerId)?.name ?? '', lines: inv.lines.map((l) => ({ ...l, currency: inv.currency })) };
  },
  sample: sampleInvoiceFull,
  title: (d) => d.number, sub: (d) => d.customerName ?? '', back: { to: '/sales/invoices', label: T('Sales invoices') },
  fields: [
    { key: 'customer', label: T('Customer'), get: (d) => d.customerName ?? '' },
    { key: 'date', label: T('Invoice date'), get: (d) => d.invoiceDate, kind: 'date' },
    { key: 'due', label: T('Due date'), get: (d) => d.dueDate ?? '', kind: 'date' },
    { key: 'currency', label: T('Currency'), get: (d) => d.currency, kind: 'code' },
    { key: 'net', label: T('Before VAT'), get: (d) => d.netMinor ?? null, kind: 'money', currency: (d) => d.currency },
    { key: 'tax', label: T('VAT'), get: (d) => d.taxMinor ?? null, kind: 'money', currency: (d) => d.currency },
    { key: 'credited', label: T('Credited'), get: (d) => d.creditedMinor ?? 0, kind: 'money', currency: (d) => d.currency },
  ],
  key3: [
    { key: 'gross', label: T('Total'), get: (d) => d.grossMinor ?? d.totalMinor, kind: 'money', currency: (d) => d.currency },
    { key: 'tax', label: T('VAT'), get: (d) => d.taxMinor ?? null, kind: 'money', currency: (d) => d.currency },
    { key: 'due', label: T('Due date'), get: (d) => d.dueDate ?? '', kind: 'date' },
  ],
  lines: {
    label: T('Lines'), get: (d) => d.lines, name: (l) => l.orderLineId,
    cols: [
      { key: 'qty', label: T('Quantity'), get: (l) => l.qty, kind: 'num' },
      { key: 'price', label: T('Unit price'), get: (l) => l.unitPriceMinor, kind: 'money', currency: (l) => l.currency ?? 'EGP' },
      { key: 'rate', label: T('VAT rate'), get: (l) => (l.taxRate === undefined ? '' : `${l.taxRate}%`) },
      { key: 'gross', label: T('Total'), get: (l) => l.grossMinor ?? l.qty * l.unitPriceMinor, kind: 'money', currency: (l) => l.currency ?? 'EGP' },
    ],
  },
  state: { get: (d) => d.status, label: { issued: T('Issued'), void: T('Void') }, tone: { issued: 'good', void: 'bad' }, path: ['issued'] },
  history: (d) => [{ at: d.createdAt ?? d.invoiceDate, text: T('Invoice issued') }],
  next: (d) => (d.status === 'issued' ? { label: T('Print or send'), to: `/sales/print/invoice/${d.id}` } : null),
};
export const SalesInvoiceNew = docScreen(invoiceDoc);
/** "Print or send": the same invoice as paper first, with sending as the next step. */
export const PrintSendNew = docScreen<InvoiceFull, InvLine>({
  ...invoiceDoc, key: 'printsend', kind: T('Print or send'),
  next: () => ({ label: T('Send to the customer'), hint: T('By email or WhatsApp, from the company.') }),
});
