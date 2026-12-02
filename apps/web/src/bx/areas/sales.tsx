import { CUSTOMER_FACTS, type Customer, type Data, itemOf, type Line, type Order, PEOPLE, PRICE, vatOf } from '../data';
import { Facts, Fields, type RecCfg } from '../kit/BxRecord';
import type { H, ListCfg } from '../kit/BxList';
import { Icon } from '../icons';
import { AgeBar, Kpis, Meter, Named } from '../kit/viz';
import { money, whole } from '../Shell';
import { StatusBadge, withVat } from '../ui';

// Sales area of the new ERP screens (bx): customers and invoices, on the shared list and record pages.
// The sample build has no invoices: every delivered order has one here (sample, marked). What each invoice still owes comes from the
// customer's sample balance (CUSTOMER_FACTS), so every page adds up to the same figures: the money not late yet sits on the newest
// invoices that are not due yet, the late money on the newest invoices past their due date; everything else is paid. When a
// customer's orders cannot hold the balance (the sample history is short), one direct invoice (an invoice without an order) holds the
// rest, so the totals still agree.

const DAY = 86_400_000;
export type Invoice = {
  id: string; number: string; order: Order | null; lines: Line[]; customerId: string; date: string; due: string; subMinor: number; vatMinor: number;
  /** Still owed on this invoice, VAT included (minor units). */
  openMinor: number;
  /** Paid so far, VAT included: (subMinor + vatMinor) - openMinor. */
  paidMinor: number;
  /** When the (last) payment came in; null when nothing is paid. Never after today, never before the invoice date. */
  paidAt: string | null;
  status: 'paid' | 'unpaid' | 'overdue';
};
/** Something is paid on it, but not all of it. */
export const partPaid = (i: Invoice) => i.paidMinor > 0 && i.openMinor > 0;
const DIRECT_ITEM = 'i3';
type RawInvoice = Omit<Invoice, 'openMinor' | 'paidMinor' | 'paidAt' | 'status'>;
export function invoices(d: Data): Invoice[] {
  const now = Date.now();
  const make = (id: string, number: string, order: Order | null, lines: Line[], customerId: string, dateMs: number): RawInvoice => {
    const sub = lines.reduce((s, l) => s + l.qty * l.unitPriceMinor, 0);
    return { id, number, order, lines, customerId, date: new Date(dateMs).toISOString(), due: new Date(dateMs + 30 * DAY).toISOString(), subMinor: sub, vatMinor: vatOf(sub) };
  };
  // Invoiced the day after the order, but never dated after today (sample dates are never in the future).
  const raw = d.orders.filter((o) => o.status === 'delivered').map((o) => make(`i-${o.id}`, o.number.replace('SO', 'INV'), o, o.lines, o.customerId, Math.min(new Date(o.createdAt).getTime() + DAY, now)));
  const gross = (i: RawInvoice) => i.subMinor + i.vatMinor;
  const isLate = (i: RawInvoice) => new Date(i.due).getTime() < now;
  const open = new Map<string, number>();
  let seq = 0;
  for (const [cid, x] of Object.entries(CUSTOMER_FACTS)) {
    if (!d.customers.some((c) => c.id === cid)) continue;
    const mine = raw.filter((i) => i.customerId === cid).sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
    for (const late of [false, true]) {
      let left = late ? x.overdueMinor : x.balanceMinor - x.overdueMinor;
      for (const i of mine.filter((k) => isLate(k) === late)) {
        if (left <= 0) break;
        const take = Math.min(left, gross(i));
        open.set(i.id, take);
        left -= take;
      }
      if (left <= 0) continue;
      // The orders cannot hold it: one direct invoice (no order) for the rest, partly paid so its total is a whole quantity.
      const price = PRICE[DIRECT_ITEM] ?? 1200;
      let qty = Math.ceil(left / (price * 1.14) / 10) * 10;
      while (qty * price + vatOf(qty * price) < left) qty += 10;
      const dateMs = late ? now - (Math.max(1, x.daysLate) + 30) * DAY : now - 6 * DAY;
      const inv = make(`i-direct-${cid}-${late ? 'late' : 'open'}`, `INV-7${String(++seq).padStart(3, '0')}`, null, [{ itemId: DIRECT_ITEM, qty, unitPriceMinor: price }], cid, dateMs - 10 * 3_600_000);
      raw.push(inv);
      open.set(inv.id, left);
    }
  }
  return raw.map((i): Invoice => {
    const openMinor = open.get(i.id) ?? 0;
    const paidMinor = gross(i) - openMinor;
    // Paid some days before the due date (sample, fixed by the number); when that day is still to come, halfway between the invoice
    // date and today. Never after today, never before the invoice date.
    const early = (Number(i.number.replace(/\D/g, '').slice(-2)) || 0) % 12;
    const from = new Date(i.date).getTime();
    const on = new Date(i.due).getTime() - early * DAY;
    const paidAt = paidMinor > 0 ? new Date(Math.max(from, on <= now ? on : from + (now - from) / 2)).toISOString() : null;
    const status: Invoice['status'] = openMinor <= 0 ? 'paid' : isLate(i) ? 'overdue' : 'unpaid';
    return { ...i, openMinor, paidMinor, paidAt, status };
  }).sort((a, b) => b.date.localeCompare(a.date));
}
/** The order an invoice was made from, as a link; a direct invoice has none. */
const orderLink = (i: Invoice, h: H) => (i.order ? <a href={`/bx/sales/orders/${i.order.id}`} onClick={(e) => { e.preventDefault(); if (i.order) h.go(`/bx/sales/orders/${i.order.id}`); }}>{i.order.number}</a> : h.t('directInvoice'));
const nameOf = (d: Data, id: string) => d.customers.find((c) => c.id === id)?.name ?? id;
const itemName = (h: H, id: string) => (h.ar ? itemOf(h.d, id)?.nameAr : itemOf(h.d, id)?.name) ?? id;
const lineTable = (lines: Order['lines'], h: H) => (
  <table className="bx-table bx-lines">
    <thead><tr><th scope="col">{h.t('code')}</th><th scope="col">{h.t('item')}</th><th scope="col" className="bx-num">{h.t('qty')}</th><th scope="col" className="bx-num">{h.t('unitPrice')}</th><th scope="col" className="bx-num">{h.t('vat')}</th><th scope="col" className="bx-num">{h.t('lineTotal')}</th></tr></thead>
    <tbody>{lines.map((l, i) => { const it = itemOf(h.d, l.itemId); return <tr key={`${l.itemId}${i}`}><td className="bx-muted">{it?.sku}</td><td>{itemName(h, l.itemId)}</td><td className="bx-num">{l.qty} <span className="bx-muted">{it?.uom}</span></td><td className="bx-num">{money(l.unitPriceMinor)}</td><td className="bx-num">14%</td><td className="bx-num">{money(l.qty * l.unitPriceMinor)}</td></tr>; })}</tbody>
  </table>
);
const custStatus = (c: Customer) => ((CUSTOMER_FACTS[c.id]?.overdueMinor ?? 0) > 0 ? 'late' : 'ok');

// Customers: who owes you most first. Each row: what they owe split by age (0-30, 31-60, 61-90, 90+ days), how much of the credit
// limit is used, the last order and the last payment. The side panel has Call and Remind, the statement and the open invoices.
// What is late, by how late (1-30, 31-60, 61-90, 90+ days). What is not due yet is kept apart (grey), so a bar never shows "not due"
// and "late" in the same colour (Ben, 2 Dec 2026: the graphs were not easy to understand).
const ages = (c: Customer) => { const x = CUSTOMER_FACTS[c.id]; if (!x) return [0, 0, 0, 0]; const b = x.daysLate > 90 ? 3 : x.daysLate > 60 ? 2 : x.daysLate > 30 ? 1 : 0; const out = [0, 0, 0, 0]; out[b] = x.overdueMinor; return out; };
const notDue = (c: Customer) => { const x = CUSTOMER_FACTS[c.id]; return x ? x.balanceMinor - x.overdueMinor : 0; };
const ageLabel = (c: Customer, h: H) => { const a = ages(c); return `${h.t('notDueYet')} ${whole(notDue(c))}; ` + h.t('ageLabel', { a: whole(a[0]!), b: whole(a[1]!), c: whole(a[2]!), d: whole(a[3]!) }); };
const lastOrder = (d: Data, id: string) => d.orders.find((o) => o.customerId === id && o.status !== 'cancelled');
const lastPaid = (d: Data, id: string) => invoices(d).filter((i) => i.customerId === id && i.paidAt).sort((x, y) => (y.paidAt ?? '').localeCompare(x.paidAt ?? ''))[0];
// Ben, 2 Dec 2026, on D: "the graphs are a bit not easy to understand". Each graph now says its point in words under it: how much is
// late and how late, and how much of the credit limit is used out of what limit.
const ageWords = (c: Customer, h: H) => { const x = CUSTOMER_FACTS[c.id]; if (!x || x.overdueMinor <= 0) return h.t(x && x.balanceMinor > 0 ? 'nothingLate' : 'owesNothing'); return h.t('lateBy', { amount: whole(x.overdueMinor), days: x.daysLate > 90 ? '90+' : x.daysLate > 60 ? '61–90' : x.daysLate > 30 ? '31–60' : '1–30' }); };
const AgeCell = ({ c, h }: { c: Customer; h: H }) => <span className="bx-graphcell"><AgeBar notDue={notDue(c)} parts={ages(c)} total={CUSTOMER_FACTS[c.id]?.balanceMinor ?? 0} label={ageLabel(c, h)} /><small className={(CUSTOMER_FACTS[c.id]?.overdueMinor ?? 0) > 0 ? 'bx-bad' : undefined}>{ageWords(c, h)}</small></span>;
const CreditCell = ({ c, h }: { c: Customer; h: H }) => { const x = CUSTOMER_FACTS[c.id]; return <span className="bx-graphcell"><Meter used={x?.balanceMinor ?? 0} of={x?.limitMinor ?? 0} label={h.t('creditUsed')} /><small>{h.t('ofLimit', { limit: whole(x?.limitMinor ?? 0) })}</small></span>; };
/** Version D (page-specific design, 1 Dec 2026); A, B and C stay as Ben picked them. */
const customersListD: ListCfg<Customer> = {
  key: 'bxcustomers', title: 'customers', area: 'sales', areaTo: '/bx/sales/orders',
  rows: (d) => [...d.customers].sort((x, y) => (CUSTOMER_FACTS[y.id]?.balanceMinor ?? 0) - (CUSTOMER_FACTS[x.id]?.balanceMinor ?? 0)), id: (c) => c.id, search: (c) => `${c.name} ${c.city} ${c.contact}`,
  cols: [
    { k: 'name', label: 'customer', get: (c) => <Named name={c.name} sub={`${c.city} · ${c.contact}`} />, sort: (c) => c.name },
    { k: 'age', label: 'ageing', get: (c, h) => <AgeCell c={c} h={h} />, sort: (c) => CUSTOMER_FACTS[c.id]?.overdueMinor ?? 0 },
    { k: 'credit', label: 'creditUsed', get: (c, h) => <CreditCell c={c} h={h} />, sort: (c) => (CUSTOMER_FACTS[c.id]?.balanceMinor ?? 0) / (CUSTOMER_FACTS[c.id]?.limitMinor || 1) },
    { k: 'last', label: 'lastOrder', get: (c, h) => { const o = lastOrder(h.d, c.id); return o ? h.f.short(o.createdAt) : '—'; }, sort: (c, h) => lastOrder(h.d, c.id)?.createdAt ?? '', muted: true },
    { k: 'paid', label: 'lastPayment', get: (c, h) => { const i = lastPaid(h.d, c.id); return i?.paidAt ? h.f.short(i.paidAt) : '—'; }, muted: true },
    { k: 'balance', label: 'balance', get: (c) => whole(CUSTOMER_FACTS[c.id]?.balanceMinor ?? 0), sort: (c) => CUSTOMER_FACTS[c.id]?.balanceMinor ?? 0, num: true },
  ],
  status: { get: custStatus, label: (s, h) => h.t(s === 'late' ? 'stLate' : 'stOnTime'), tone: (s) => (s === 'late' ? 'bad' : 'ok'), order: ['late', 'ok'], active: ['late'] },
  quick: [
    { k: 'late', label: 'qLate', test: (c) => (CUSTOMER_FACTS[c.id]?.overdueMinor ?? 0) > 0 },
    { k: 'limit', label: 'qNearLimit', test: (c) => { const x = CUSTOMER_FACTS[c.id]; return !!x && x.balanceMinor / (x.limitMinor || 1) >= 0.5; } },
    { k: 'quiet', label: 'qNoOrder30', test: (c, d) => { const o = lastOrder(d, c.id); return !o || Date.now() - new Date(o.createdAt).getTime() > 30 * DAY; } },
  ],
  total: (c) => CUSTOMER_FACTS[c.id]?.balanceMinor ?? 0,
  band: (_rows, h) => {
    const top = [...h.d.customers].filter((c) => (CUSTOMER_FACTS[c.id]?.balanceMinor ?? 0) > 0).sort((x, y) => (CUSTOMER_FACTS[y.id]?.balanceMinor ?? 0) - (CUSTOMER_FACTS[x.id]?.balanceMinor ?? 0)).slice(0, 5);
    const max = Math.max(...top.map((c) => CUSTOMER_FACTS[c.id]?.balanceMinor ?? 0), 1);
    const v = Object.values(CUSTOMER_FACTS);
    return (
      <div className="bx-split-band">
        <Kpis items={[{ label: h.t('owedToYou'), value: whole(v.reduce((s, c) => s + c.balanceMinor, 0)) }, { label: h.t('stOverdue'), value: whole(v.reduce((s, c) => s + c.overdueMinor, 0)), tone: 'bad' }, { label: h.t('latePayers'), value: v.filter((c) => c.overdueMinor > 0).length }]} />
        <section className="bx-panel bx-pad">
          <h2 className="bx-h3">{h.t('whoOwesMost')}</h2>
          <div className="bx-owe-list">{top.map((c) => <button key={c.id} type="button" className="bx-owe-row" onClick={() => h.go(`/bx/sales/customers/${c.id}`)}><span>{c.name}</span><span style={{ inlineSize: `${((CUSTOMER_FACTS[c.id]?.balanceMinor ?? 0) / max) * 100}%` }}><AgeBar notDue={notDue(c)} parts={ages(c)} total={CUSTOMER_FACTS[c.id]?.balanceMinor ?? 0} label={ageLabel(c, h)} /></span><b className="bx-num">{whole(CUSTOMER_FACTS[c.id]?.balanceMinor ?? 0)}</b></button>)}</div>
          <p className="bx-legend late"><span><i className="bx-agebar-k nd" />{h.t('notDueYet')}</span><span className="bx-muted">{h.t('daysLateKey')}</span><span><i className="bx-agebar-k a0" />1–30</span><span><i className="bx-agebar-k a1" />31–60</span><span><i className="bx-agebar-k a2" />61–90</span><span><i className="bx-agebar-k a3" />90+</span></p>
          <p className="bx-small bx-muted">{h.t('creditSampleNote')}</p>
        </section>
      </div>
    );
  },
  facts: (c, h) => { const x = CUSTOMER_FACTS[c.id]; const open = invoices(h.d).filter((i) => i.customerId === c.id && i.status !== 'paid'); const recent = invoices(h.d).filter((i) => i.customerId === c.id).slice(0, 5); return (
    <>
      <header className="bx-fact-head"><Named name={c.name} sub={`${c.contact} · ${c.city}`} />{custStatus(c) === 'late' ? <span className="bx-badge bx-badge-bad">{h.t('stLate')}</span> : null}</header>
      <div className="bx-fact-acts">
        <a className="bx-btn" href={`tel:${c.phone.replace(/\s/g, '')}`}><Icon name="phone" size={16} />{h.t('call')}</a>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => h.go('/bx/soon/remind')}><Icon name="send" size={16} />{h.t('remind')}</button>
      </div>
      <AgeBar notDue={notDue(c)} parts={ages(c)} total={x?.balanceMinor ?? 0} label={ageLabel(c, h)} />
      <Facts items={[{ label: h.t('balance'), value: whole(x?.balanceMinor ?? 0) }, { label: h.t('creditUsed'), value: <Meter used={x?.balanceMinor ?? 0} of={x?.limitMinor ?? 0} label={h.t('creditUsed')} /> }, ...(x?.overdueMinor ? [{ label: h.t('owedToYou'), value: h.t('overdue', { amount: whole(x.overdueMinor) }), bad: true }] : [])]} />
      <p className="bx-mini-h">{h.t('openInvoices')}</p>
      <ul className="bx-mini-lines">{open.length ? open.map((i) => <li key={i.id}><span>{i.number} · {dueChip(i, h)}</span><span className="bx-num">{money(i.openMinor)}</span></li>) : <li><span className="bx-muted">{h.t('none')}</span></li>}</ul>
      <p className="bx-mini-h">{h.t('statement')}</p>
      <ul className="bx-mini-lines">{recent.map((i) => <li key={i.id}><span>{h.f.short(i.date)} · {i.number}</span><span className="bx-num">{money(i.subMinor + i.vatMinor)}</span></li>)}</ul>
    </>
  ); },
  open: (c) => `/bx/sales/customers/${c.id}`,
  actions: [{ label: 'newCustomer', icon: 'plus', primary: true, to: '/bx/soon/customers' }],
};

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
  D: customersListD,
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

/** "Due in 5 days" / "12 days late" / "Paid". */
export function dueChip(i: { due: string; status: string }, h: H) {
  if (i.status === 'paid') return <span className="bx-duechip">{h.t('stPaid')}</span>;
  const days = Math.round((new Date(i.due).getTime() - Date.now()) / DAY);
  return days < 0 ? <span className="bx-duechip late">{h.t('daysLateN', { n: -days })}</span> : <span className={`bx-duechip${days <= 7 ? ' soon' : ''}`}>{h.t('dueInN', { n: days })}</span>;
}
/** Paid, Overdue or Not paid yet; "Part paid" when some of it is paid (overdue stays red). */
const invBadge = (i: Invoice, h: H) => <span className={`bx-badge bx-badge-${i.status === 'paid' ? 'ok' : i.status === 'overdue' ? 'bad' : partPaid(i) ? 'warn' : 'info'}`}>{h.t(i.status === 'paid' ? 'stPaid' : i.status === 'overdue' ? 'stOverdue' : partPaid(i) ? 'stPartPaid' : 'stUnpaid')}</span>;

/** Version D (page-specific design, 1 Dec 2026); A, B and C stay as Ben picked them. */
const invoicesListD: ListCfg<Invoice> = {
  key: 'bxinvoices', title: 'invoices', area: 'sales', areaTo: '/bx/sales/orders',
  rows: (d) => invoices(d), id: (i) => i.id, search: (i, h) => `${i.number} ${nameOf(h.d, i.customerId)}`,
  cols: [
    { k: 'number', label: 'number', get: (i) => i.number, sort: (i) => i.number },
    { k: 'customer', label: 'customer', get: (i, h) => nameOf(h.d, i.customerId), sort: (i, h) => nameOf(h.d, i.customerId) },
    { k: 'date', label: 'invoiceDate', get: (i, h) => h.f.date(i.date), sort: (i) => i.date },
    { k: 'due', label: 'dueOn', get: (i, h) => dueChip(i, h), sort: (i) => i.due },
    { k: 'vat', label: 'vatAmount', get: (i) => money(i.vatMinor), num: true, muted: true },
    { k: 'total', label: 'total', get: (i) => money(i.subMinor + i.vatMinor), sort: (i) => i.subMinor, num: true },
  ],
  band: (_rows, h) => { const all = invoices(h.d); const sum = (f: (i: Invoice) => boolean) => all.filter(f).reduce((s, i) => s + i.openMinor, 0); const m = new Date().toISOString().slice(0, 7); return <Kpis items={[{ label: h.t('stOverdue'), value: whole(sum((i) => i.status === 'overdue')), tone: 'bad' }, { label: h.t('stUnpaid'), value: whole(sum((i) => i.status === 'unpaid')) }, { label: h.t('dueThisWeek'), value: whole(sum((i) => i.status !== 'paid' && new Date(i.due).getTime() - Date.now() < 7 * DAY)), tone: 'warn' }, { label: h.t('vatThisMonth'), value: whole(all.filter((i) => i.date.startsWith(m)).reduce((s, i) => s + i.vatMinor, 0)) }]} />; },
  status: { get: (i) => (i.status === 'unpaid' && partPaid(i) ? 'part' : i.status), label: (s, h) => h.t(s === 'paid' ? 'stPaid' : s === 'overdue' ? 'stOverdue' : s === 'part' ? 'stPartPaid' : 'stUnpaid'), tone: (s) => (s === 'paid' ? 'ok' : s === 'overdue' ? 'bad' : s === 'part' ? 'warn' : 'info'), order: ['overdue', 'part', 'unpaid', 'paid'], active: ['overdue', 'part', 'unpaid'] },
  total: (i) => i.subMinor + i.vatMinor,
  facts: (i, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{h.t('invoice')}</p><h2 className="bx-h2">{i.number}</h2></div>{invBadge(i, h)}</header>
      <Facts items={[{ label: h.t('customer'), value: nameOf(h.d, i.customerId) }, { label: h.t('invoiceDate'), value: h.f.date(i.date) }, { label: h.t('dueOn'), value: h.f.date(i.due), bad: i.status === 'overdue' }, { label: h.t('fromOrder'), value: i.order?.number ?? h.t('directInvoice') }, { label: h.t('totalWithVat'), value: money(i.subMinor + i.vatMinor) }, ...(i.openMinor > 0 ? [{ label: h.t('leftToPay'), value: money(i.openMinor), bad: i.status === 'overdue' }] : [])]} />
    </>
  ),
  open: (i) => `/bx/sales/invoices/${i.id}`,
  actions: [{ label: 'newInvoice', icon: 'plus', primary: true, to: '/bx/sales/orders?view=delivered' }],
};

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
  status: { get: (i) => (i.status === 'unpaid' && partPaid(i) ? 'part' : i.status), label: (s, h) => h.t(s === 'paid' ? 'stPaid' : s === 'overdue' ? 'stOverdue' : s === 'part' ? 'stPartPaid' : 'stUnpaid'), tone: (s) => (s === 'paid' ? 'ok' : s === 'overdue' ? 'bad' : s === 'part' ? 'warn' : 'info'), order: ['overdue', 'part', 'unpaid', 'paid'], active: ['overdue', 'part', 'unpaid'] },
  total: (i) => i.subMinor + i.vatMinor,
  facts: (i, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{h.t('invoice')}</p><h2 className="bx-h2">{i.number}</h2></div>{invBadge(i, h)}</header>
      <Facts items={[{ label: h.t('customer'), value: nameOf(h.d, i.customerId) }, { label: h.t('invoiceDate'), value: h.f.date(i.date) }, { label: h.t('dueOn'), value: h.f.date(i.due), bad: i.status === 'overdue' }, { label: h.t('fromOrder'), value: i.order?.number ?? h.t('directInvoice') }, { label: h.t('totalWithVat'), value: money(i.subMinor + i.vatMinor) }, ...(i.openMinor > 0 ? [{ label: h.t('leftToPay'), value: money(i.openMinor), bad: i.status === 'overdue' }] : [])]} />
    </>
  ),
  open: (i) => `/bx/sales/invoices/${i.id}`,
  actions: [{ label: 'newInvoice', icon: 'plus', primary: true, to: '/bx/sales/orders?view=delivered' }],
  D: invoicesListD,
};

/** Version D (page-specific design, 1 Dec 2026); A, B and C stay as Ben picked them. */
const invoiceRecordD: RecCfg<Invoice> = {
  key: 'bxinvoice', area: 'sales', areaTo: '/bx/sales/orders', list: 'invoices', listTo: '/bx/sales/invoices',
  find: (d, id) => invoices(d).find((i) => i.id === id), all: (d) => invoices(d), id: (i) => i.id,
  kicker: 'invoice', title: (i, h) => `${i.number} · ${nameOf(h.d, i.customerId)}`,
  status: (i, h) => ({ label: h.t(i.status === 'paid' ? 'stPaid' : i.status === 'overdue' ? 'stOverdue' : partPaid(i) ? 'stPartPaid' : 'stUnpaid'), tone: i.status === 'paid' ? 'ok' : i.status === 'overdue' ? 'bad' : partPaid(i) ? 'warn' : 'info' }),
  next: (i, h) => (i.status === 'paid' ? h.t('nextPaid') : i.status === 'overdue' ? h.t('nextOverdue') : h.t('nextUnpaid', { date: h.f.date(i.due) })),
  primary: (i) => (i.status === 'paid' ? null : { label: 'recordPayment', icon: 'wallet', to: '/bx/soon/recordPayment' }),
  summary: (i, h) => [{ label: 'customer', value: nameOf(h.d, i.customerId) }, { label: 'totalWithVat', value: money(i.subMinor + i.vatMinor) }, ...(i.openMinor > 0 ? [{ label: 'leftToPay' as const, value: money(i.openMinor) }] : []), { label: 'invoiceDate', value: h.f.date(i.date) }, { label: 'dueOn', value: h.f.date(i.due) }],
  sections: (i, h) => { const c = h.d.customers.find((x) => x.id === i.customerId); return [
    { title: 'general', body: <Fields items={[{ label: h.t('billTo'), value: c?.name }, { label: h.t('address'), value: c?.address || '—' }, { label: h.t('invoiceDate'), value: h.f.date(i.date) }, { label: h.t('dueOn'), value: h.f.date(i.due) }, { label: h.t('fromOrder'), value: orderLink(i, h) }, { label: h.t('salesperson'), value: CUSTOMER_FACTS[i.customerId]?.salesperson ?? PEOPLE[i.order?.createdBy ?? '']?.name ?? '—' }]} /> },
  ]; },
  lines: (i, h) => lineTable(i.lines, h),
  totals: (i) => ({ sub: i.subMinor, vat: i.vatMinor }),
  side: (i, h) => [
    { title: 'paymentStatus', body: <Facts items={[{ label: h.t('status'), value: invBadge(i, h) }, { label: h.t('dueOn'), value: dueChip(i, h) }, { label: h.t('paidSoFar'), value: money(i.paidMinor) }, { label: h.t('leftToPay'), value: money(i.openMinor), bad: i.status === 'overdue' }]} /> },
    { title: 'vatSummary', body: <Facts items={[{ label: h.t('vatRateLine', { rate: 14 }), value: money(i.subMinor) }, { label: h.t('vatAmount'), value: money(i.vatMinor) }, { label: h.t('totalWithVat'), value: money(i.subMinor + i.vatMinor) }]} /> },
    { title: 'customerFacts', body: <Facts items={[{ label: h.t('balance'), value: whole(CUSTOMER_FACTS[i.customerId]?.balanceMinor ?? 0) }, { label: h.t('paymentTerms'), value: h.t('days30') }]} /> },
  ],
  note: (i, h) => h.t(i.order ? 'sampleInvoice' : 'sampleDirectInvoice'),
};

export const invoiceRecord: RecCfg<Invoice> = {
  key: 'bxinvoice', area: 'sales', areaTo: '/bx/sales/orders', list: 'invoices', listTo: '/bx/sales/invoices',
  find: (d, id) => invoices(d).find((i) => i.id === id), all: (d) => invoices(d), id: (i) => i.id,
  kicker: 'invoice', title: (i, h) => `${i.number} · ${nameOf(h.d, i.customerId)}`,
  status: (i, h) => ({ label: h.t(i.status === 'paid' ? 'stPaid' : i.status === 'overdue' ? 'stOverdue' : partPaid(i) ? 'stPartPaid' : 'stUnpaid'), tone: i.status === 'paid' ? 'ok' : i.status === 'overdue' ? 'bad' : partPaid(i) ? 'warn' : 'info' }),
  next: (i, h) => (i.status === 'paid' ? h.t('nextPaid') : i.status === 'overdue' ? h.t('nextOverdue') : h.t('nextUnpaid', { date: h.f.date(i.due) })),
  primary: (i) => (i.status === 'paid' ? null : { label: 'recordPayment', icon: 'wallet', to: '/bx/soon/recordPayment' }),
  summary: (i, h) => [{ label: 'customer', value: nameOf(h.d, i.customerId) }, { label: 'totalWithVat', value: money(i.subMinor + i.vatMinor) }, ...(i.openMinor > 0 ? [{ label: 'leftToPay' as const, value: money(i.openMinor) }] : []), { label: 'invoiceDate', value: h.f.date(i.date) }, { label: 'dueOn', value: h.f.date(i.due) }],
  sections: (i, h) => { const c = h.d.customers.find((x) => x.id === i.customerId); return [
    { title: 'general', body: <Fields items={[{ label: h.t('billTo'), value: c?.name }, { label: h.t('address'), value: c?.address || '—' }, { label: h.t('invoiceDate'), value: h.f.date(i.date) }, { label: h.t('dueOn'), value: h.f.date(i.due) }, { label: h.t('fromOrder'), value: orderLink(i, h) }, { label: h.t('salesperson'), value: CUSTOMER_FACTS[i.customerId]?.salesperson ?? PEOPLE[i.order?.createdBy ?? '']?.name ?? '—' }]} /> },
  ]; },
  lines: (i, h) => lineTable(i.lines, h),
  totals: (i) => ({ sub: i.subMinor, vat: i.vatMinor }),
  side: (i, h) => [{ title: 'customerFacts', body: <Facts items={[{ label: h.t('balance'), value: whole(CUSTOMER_FACTS[i.customerId]?.balanceMinor ?? 0) }, { label: h.t('paymentTerms'), value: h.t('days30') }]} /> }],
  note: (i, h) => h.t(i.order ? 'sampleInvoice' : 'sampleDirectInvoice'),
  D: invoiceRecordD,
};
