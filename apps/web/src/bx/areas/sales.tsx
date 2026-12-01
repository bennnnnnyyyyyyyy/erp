import { CUSTOMER_FACTS, type Customer, type Data, itemOf, type Order, PEOPLE } from '../data';
import { Facts, Fields, type RecCfg } from '../kit/BxRecord';
import type { H, ListCfg } from '../kit/BxList';
import { money, whole } from '../Shell';
import { StatusBadge, withVat } from '../ui';

// Sales area of the new ERP screens (bx): customers and invoices, on the shared list and record pages.
// The sample build has no invoices: every delivered order has one here (sample, marked), paid, unpaid or overdue by its age and the
// customer's overdue amount.

const DAY = 86_400_000;
export type Invoice = { id: string; number: string; order: Order; customerId: string; date: string; due: string; subMinor: number; vatMinor: number; status: 'paid' | 'unpaid' | 'overdue' };
export function invoices(d: Data): Invoice[] {
  return d.orders.filter((o) => o.status === 'delivered').map((o) => {
    const date = new Date(new Date(o.createdAt).getTime() + DAY).toISOString();
    const due = new Date(new Date(date).getTime() + 30 * DAY).toISOString();
    const late = new Date(due).getTime() < Date.now();
    const owes = (CUSTOMER_FACTS[o.customerId]?.overdueMinor ?? 0) > 0;
    const status: Invoice['status'] = late && owes && Number(o.number.slice(-1)) % 3 === 0 ? 'overdue' : late ? 'paid' : 'unpaid';
    return { id: `i-${o.id}`, number: o.number.replace('SO', 'INV'), order: o, customerId: o.customerId, date, due, subMinor: o.totalMinor, vatMinor: withVat(o) - o.totalMinor, status };
  });
}
const nameOf = (d: Data, id: string) => d.customers.find((c) => c.id === id)?.name ?? id;
const itemName = (h: H, id: string) => (h.ar ? itemOf(h.d, id)?.nameAr : itemOf(h.d, id)?.name) ?? id;
const lineTable = (lines: Order['lines'], h: H) => (
  <table className="bx-table bx-lines">
    <thead><tr><th scope="col">{h.t('code')}</th><th scope="col">{h.t('item')}</th><th scope="col" className="bx-num">{h.t('qty')}</th><th scope="col" className="bx-num">{h.t('unitPrice')}</th><th scope="col" className="bx-num">{h.t('vat')}</th><th scope="col" className="bx-num">{h.t('lineTotal')}</th></tr></thead>
    <tbody>{lines.map((l, i) => { const it = itemOf(h.d, l.itemId); return <tr key={`${l.itemId}${i}`}><td className="bx-muted">{it?.sku}</td><td>{itemName(h, l.itemId)}</td><td className="bx-num">{l.qty} <span className="bx-muted">{it?.uom}</span></td><td className="bx-num">{money(l.unitPriceMinor)}</td><td className="bx-num">14%</td><td className="bx-num">{money(l.qty * l.unitPriceMinor)}</td></tr>; })}</tbody>
  </table>
);
const custStatus = (c: Customer) => ((CUSTOMER_FACTS[c.id]?.overdueMinor ?? 0) > 0 ? 'late' : 'ok');

export const customersList: ListCfg<Customer> = {
  key: 'bxcustomers', title: 'customers', area: 'sales', areaTo: '/bx/sales/orders',
  rows: (d) => d.customers, id: (c) => c.id, search: (c) => `${c.name} ${c.city} ${c.contact}`,
  cols: [
    { k: 'name', label: 'customer', get: (c) => c.name, sort: (c) => c.name },
    { k: 'city', label: 'city', get: (c) => c.city, muted: true },
    { k: 'contact', label: 'contact', get: (c) => c.contact },
    { k: 'phone', label: 'phone', get: (c) => <bdi>{c.phone}</bdi>, muted: true },
    { k: 'balance', label: 'balance', get: (c) => whole(CUSTOMER_FACTS[c.id]?.balanceMinor ?? 0), sort: (c) => CUSTOMER_FACTS[c.id]?.balanceMinor ?? 0, num: true },
  ],
  status: { get: custStatus, label: (s, h) => h.t(s === 'late' ? 'stLate' : 'stOnTime'), tone: (s) => (s === 'late' ? 'bad' : 'ok'), order: ['late', 'ok'], active: ['late'] },
  total: (c) => CUSTOMER_FACTS[c.id]?.balanceMinor ?? 0,
  facts: (c, h) => { const x = CUSTOMER_FACTS[c.id]; const orders = h.d.orders.filter((o) => o.customerId === c.id); return (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{h.t('customer')}</p><h2 className="bx-h2">{c.name}</h2></div></header>
      <Facts items={[{ label: h.t('balance'), value: whole(x?.balanceMinor ?? 0) }, { label: h.t('creditLimit'), value: whole(x?.limitMinor ?? 0) }, ...(x?.overdueMinor ? [{ label: h.t('owedToYou'), value: h.t('overdue', { amount: whole(x.overdueMinor) }), bad: true }] : []), { label: h.t('salesperson'), value: x?.salesperson ?? '—' }, { label: h.t('ordersCount'), value: orders.length }]} />
    </>
  ); },
  open: (c) => `/bx/sales/customers/${c.id}`,
  actions: [{ label: 'newCustomer', icon: 'plus', primary: true, to: '/bx/soon/customers' }],
};

export const customerRecord: RecCfg<Customer> = {
  key: 'bxcustomer', area: 'sales', areaTo: '/bx/sales/orders', list: 'customers', listTo: '/bx/sales/customers',
  find: (d, id) => d.customers.find((c) => c.id === id), all: (d) => d.customers, id: (c) => c.id,
  kicker: 'customer', title: (c) => c.name,
  status: (c, h) => (custStatus(c) === 'late' ? { label: h.t('stLate'), tone: 'bad' } : { label: h.t('stOnTime'), tone: 'ok' }),
  next: (c, h) => { const x = CUSTOMER_FACTS[c.id]; return x?.overdueMinor ? h.t('nextChase', { amount: whole(x.overdueMinor), days: x.daysLate }) : h.t('nextNothing'); },
  primary: () => ({ label: 'newSalesOrder', icon: 'plus', to: '/bx/sales/orders/new' }),
  summary: (c, h) => { const x = CUSTOMER_FACTS[c.id]; return [{ label: 'balance', value: whole(x?.balanceMinor ?? 0) }, { label: 'creditLimit', value: whole(x?.limitMinor ?? 0) }, { label: 'ordersCount', value: h.d.orders.filter((o) => o.customerId === c.id).length }, { label: 'city', value: c.city }]; },
  sections: (c, h) => {
    const x = CUSTOMER_FACTS[c.id];
    const orders = h.d.orders.filter((o) => o.customerId === c.id);
    const inv = invoices(h.d).filter((i) => i.customerId === c.id);
    return [
      { title: 'general', body: <Fields items={[{ label: h.t('customer'), value: c.name }, { label: h.t('contact'), value: c.contact }, { label: h.t('phone'), value: <bdi>{c.phone}</bdi> }, { label: h.t('city'), value: c.city }, { label: h.t('address'), value: c.address || '—' }, { label: h.t('salesperson'), value: x?.salesperson ?? '—' }]} /> },
      { title: 'moneySection', body: <Fields items={[{ label: h.t('balance'), value: whole(x?.balanceMinor ?? 0) }, { label: h.t('creditLimit'), value: whole(x?.limitMinor ?? 0) }, { label: h.t('paymentTerms'), value: h.t('days30') }, { label: h.t('owedToYou'), value: x?.overdueMinor ? <span className="bx-bad">{h.t('overdue', { amount: whole(x.overdueMinor) })}</span> : h.t('nothingLate') }]} /> },
      { title: 'salesOrders', body: (
        <table className="bx-table bx-table-rows"><tbody>{orders.map((o) => <tr key={o.id} onClick={() => h.go(`/bx/sales/orders/${o.id}`)}><td><a href={`/bx/sales/orders/${o.id}`} onClick={(e) => { e.preventDefault(); h.go(`/bx/sales/orders/${o.id}`); }}>{o.number}</a></td><td className="bx-muted">{h.f.date(o.createdAt)}</td><td><StatusBadge s={o.status} /></td><td className="bx-num">{money(withVat(o))}</td></tr>)}</tbody></table>
      ), open: true },
      { title: 'invoices', body: (
        <table className="bx-table bx-table-rows"><tbody>{inv.map((i) => <tr key={i.id} onClick={() => h.go(`/bx/sales/invoices/${i.id}`)}><td><a href={`/bx/sales/invoices/${i.id}`} onClick={(e) => { e.preventDefault(); h.go(`/bx/sales/invoices/${i.id}`); }}>{i.number}</a></td><td className="bx-muted">{h.f.date(i.date)}</td><td>{invBadge(i, h)}</td><td className="bx-num">{money(i.subMinor + i.vatMinor)}</td></tr>)}</tbody></table>
      ), open: false },
    ];
  },
  side: (c, h) => { const x = CUSTOMER_FACTS[c.id]; return [
    { title: 'customerFacts', body: <Facts items={[{ label: h.t('balance'), value: whole(x?.balanceMinor ?? 0) }, { label: h.t('creditLimit'), value: whole(x?.limitMinor ?? 0) }, ...(x?.overdueMinor ? [{ label: h.t('owedToYou'), value: h.t('overdue', { amount: whole(x.overdueMinor) }), bad: true }] : [])]} /> },
  ]; },
};

const invBadge = (i: Invoice, h: H) => <span className={`bx-badge bx-badge-${i.status === 'paid' ? 'ok' : i.status === 'overdue' ? 'bad' : 'info'}`}>{h.t(i.status === 'paid' ? 'stPaid' : i.status === 'overdue' ? 'stOverdue' : 'stUnpaid')}</span>;

export const invoicesList: ListCfg<Invoice> = {
  key: 'bxinvoices', title: 'invoices', area: 'sales', areaTo: '/bx/sales/orders',
  rows: (d) => invoices(d), id: (i) => i.id, search: (i, h) => `${i.number} ${nameOf(h.d, i.customerId)}`,
  cols: [
    { k: 'number', label: 'number', get: (i) => i.number, sort: (i) => i.number },
    { k: 'customer', label: 'customer', get: (i, h) => nameOf(h.d, i.customerId), sort: (i, h) => nameOf(h.d, i.customerId) },
    { k: 'date', label: 'invoiceDate', get: (i, h) => h.f.date(i.date), sort: (i) => i.date },
    { k: 'due', label: 'dueOn', get: (i, h) => h.f.date(i.due), sort: (i) => i.due, muted: true },
    { k: 'total', label: 'total', get: (i) => money(i.subMinor + i.vatMinor), sort: (i) => i.subMinor, num: true },
  ],
  status: { get: (i) => i.status, label: (s, h) => h.t(s === 'paid' ? 'stPaid' : s === 'overdue' ? 'stOverdue' : 'stUnpaid'), tone: (s) => (s === 'paid' ? 'ok' : s === 'overdue' ? 'bad' : 'info'), order: ['overdue', 'unpaid', 'paid'], active: ['overdue', 'unpaid'] },
  total: (i) => i.subMinor + i.vatMinor,
  facts: (i, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{h.t('invoice')}</p><h2 className="bx-h2">{i.number}</h2></div>{invBadge(i, h)}</header>
      <Facts items={[{ label: h.t('customer'), value: nameOf(h.d, i.customerId) }, { label: h.t('invoiceDate'), value: h.f.date(i.date) }, { label: h.t('dueOn'), value: h.f.date(i.due), bad: i.status === 'overdue' }, { label: h.t('fromOrder'), value: i.order.number }, { label: h.t('totalWithVat'), value: money(i.subMinor + i.vatMinor) }]} />
    </>
  ),
  open: (i) => `/bx/sales/invoices/${i.id}`,
  actions: [{ label: 'newInvoice', icon: 'plus', primary: true, to: '/bx/sales/orders?view=delivered' }],
};

export const invoiceRecord: RecCfg<Invoice> = {
  key: 'bxinvoice', area: 'sales', areaTo: '/bx/sales/orders', list: 'invoices', listTo: '/bx/sales/invoices',
  find: (d, id) => invoices(d).find((i) => i.id === id), all: (d) => invoices(d), id: (i) => i.id,
  kicker: 'invoice', title: (i, h) => `${i.number} · ${nameOf(h.d, i.customerId)}`,
  status: (i, h) => ({ label: h.t(i.status === 'paid' ? 'stPaid' : i.status === 'overdue' ? 'stOverdue' : 'stUnpaid'), tone: i.status === 'paid' ? 'ok' : i.status === 'overdue' ? 'bad' : 'info' }),
  next: (i, h) => (i.status === 'paid' ? h.t('nextPaid') : i.status === 'overdue' ? h.t('nextOverdue') : h.t('nextUnpaid', { date: h.f.date(i.due) })),
  primary: (i) => (i.status === 'paid' ? null : { label: 'recordPayment', icon: 'wallet', to: '/bx/soon/recordPayment' }),
  summary: (i, h) => [{ label: 'customer', value: nameOf(h.d, i.customerId) }, { label: 'totalWithVat', value: money(i.subMinor + i.vatMinor) }, { label: 'invoiceDate', value: h.f.date(i.date) }, { label: 'dueOn', value: h.f.date(i.due) }],
  sections: (i, h) => { const c = h.d.customers.find((x) => x.id === i.customerId); return [
    { title: 'general', body: <Fields items={[{ label: h.t('billTo'), value: c?.name }, { label: h.t('address'), value: c?.address || '—' }, { label: h.t('invoiceDate'), value: h.f.date(i.date) }, { label: h.t('dueOn'), value: h.f.date(i.due) }, { label: h.t('fromOrder'), value: <a href={`/bx/sales/orders/${i.order.id}`} onClick={(e) => { e.preventDefault(); h.go(`/bx/sales/orders/${i.order.id}`); }}>{i.order.number}</a> }, { label: h.t('salesperson'), value: CUSTOMER_FACTS[i.customerId]?.salesperson ?? PEOPLE[i.order.createdBy]?.name ?? '—' }]} /> },
  ]; },
  lines: (i, h) => lineTable(i.order.lines, h),
  totals: (i) => ({ sub: i.subMinor, vat: i.vatMinor }),
  side: (i, h) => [{ title: 'customerFacts', body: <Facts items={[{ label: h.t('balance'), value: whole(CUSTOMER_FACTS[i.customerId]?.balanceMinor ?? 0) }, { label: h.t('paymentTerms'), value: h.t('days30') }]} /> }],
  note: (_i, h) => h.t('sampleInvoice'),
};
