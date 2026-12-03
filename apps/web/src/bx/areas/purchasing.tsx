import { useState } from 'react';
import { ActionHost, dialogStep, liveTo, openAction, personName } from '../live/actions';
import { reloadMoney } from '../live/money';
import { act, BILLS_DUE, type Data, itemOf, type PO, PEOPLE, poTotal, SAMPLE, SUPPLIER_FACTS, type Supplier, vatOf, warehouseName } from '../data';
import { liveBillLines, liveBills, liveDueWeekMinor, liveLateOutMinor, liveOwedMinor, liveOwedOutMinor, liveSupplierFacts, useLiveMoney } from '../live/money';
import { MoneyNote } from '../live/MoneyNote';
import type { H, ListCfg, Tone } from '../kit/BxList';
import { Facts, Fields, type RecCfg } from '../kit/BxRecord';
import { Icon } from '../icons';
import { Kpis, Named } from '../kit/viz';
import { money, whole } from '../Shell';

// Purchasing area of the new ERP screens (bx): purchase orders, supplier bills and suppliers, on the shared list and record pages.
// The live sample has one purchase order (it can really be received); earlier ones are fixed, read-only history. The sample build has
// no supplier bills: every received purchase order has one here (sample, marked).

const DAY = 86_400_000;
const supName = (d: Data, id: string) => d.suppliers.find((s) => s.id === id)?.name ?? id;
const itemName = (h: H, id: string) => (h.ar ? itemOf(h.d, id)?.nameAr : itemOf(h.d, id)?.name) ?? id;
/** When the goods are expected: three days after ordering (the sample has no promised date yet). */
const expected = (p: PO) => new Date(new Date(p.createdAt).getTime() + 3 * DAY).toISOString();
const PO_TONE: Record<string, Tone> = { ordered: 'info', received: 'done', cancelled: 'off' };
const poLabel = (s: string, h: H) => h.t(s === 'ordered' ? 'stOrdered' : s === 'received' ? 'stReceived' : 'st_cancelled');
const linkTo = (h: H, to: string, text: string) => <a href={to} onClick={(e) => { e.preventDefault(); e.stopPropagation(); h.go(to); }}>{text}</a>;
/** What we owe a supplier and its terms: sample facts in the sample build; on real data, the open bills and expenses (bx/live/money.ts)
 *  and the supplier's own terms (null: the company default, shown as a dash). */
/** lateMinor: real data only (past the due date; dueSoonMinor then counts only what is due in the next 7 days, never what is late). */
type SupFacts = { owedMinor: number; lateMinor?: number; dueSoonMinor: number; termsDays: number | null };
const supFacts = (d: Data, id: string): SupFacts | undefined => (SAMPLE ? SUPPLIER_FACTS[id] : liveSupplierFacts(d, id));
const termsText = (h: H, id: string) => { const n = SAMPLE ? (SUPPLIER_FACTS[id]?.termsDays ?? 30) : liveSupplierFacts(h.d, id).termsDays; return n === null ? '—' : h.t('daysN', { n }); };
/** The supplier's next payment: when (days from today; below 0 = late) and how much. */
const nextDue = (d: Data, id: string): { inDays: number; amountMinor: number } | null => (SAMPLE ? BILLS_DUE.find((x) => x.id === id) ?? null : liveSupplierFacts(d, id).next);
const dueChip = (h: H, n: number) => (n < 0 ? h.t('daysLateN', { n: -n }) : h.t('dueInN', { n }));
/** On real data the money comes after the page data: the record page draws again when it arrives. `find` is called once on every
 *  draw of the record page (kit/BxRecord), so the hook inside keeps its place; in the sample build it is never called (SAMPLE is fixed). */
const watchMoney = () => {
  // biome-ignore lint/correctness/useHookAtTopLevel: called once per draw from BxRecord's find; SAMPLE never changes while the app runs
  if (!SAMPLE) useLiveMoney();
};
/** The list pages keep their rows until the page data changes: on real data their band redraws them when the money arrives. */
const liveBand = SAMPLE ? {} : { band: (_rows: unknown[], h: H) => <MoneyNote reload={h.reload} /> };

const poLines = (p: PO, h: H) => (
  <table className="bx-table bx-lines">
    <thead><tr><th scope="col">{h.t('code')}</th><th scope="col">{h.t('item')}</th><th scope="col" className="bx-num">{h.t('qty')}</th><th scope="col" className="bx-num">{h.t('unitCost')}</th><th scope="col" className="bx-num">{h.t('vat')}</th><th scope="col" className="bx-num">{h.t('lineTotal')}</th></tr></thead>
    <tbody>{p.lines.map((l, i) => { const it = itemOf(h.d, l.itemId); return <tr key={`${l.itemId}${i}`}><td className="bx-muted">{it?.sku}</td><td>{itemName(h, l.itemId)}</td><td className="bx-num">{l.qty} <span className="bx-muted">{it?.uom}</span></td><td className="bx-num">{money(l.unitCostMinor)}</td><td className="bx-num">14%</td><td className="bx-num">{money(l.qty * l.unitCostMinor)}</td></tr>; })}</tbody>
  </table>
);

/** Version D (page-specific design, 1 Dec 2026); A, B and C stay as Ben picked them. */
/** Days an expected delivery is late (0 when today or later). */
const lateDay = (day: string) => Math.max(0, Math.floor((new Date(new Date().toISOString().slice(0, 10)).getTime() - new Date(day.slice(0, 10)).getTime()) / DAY));
/** Receive goods from the list. Real data: the receive dialog (what arrived), then a plain success message here. */
function ReceiveBtn({ p, h }: { p: PO; h: H }) {
  const [msg, setMsg] = useState<string | null>(null);
  const go = () => {
    if (SAMPLE) { void act.receive(p.id).then(h.reload, h.reload); return; }
    void openAction({ kind: 'receive', po: p }).then((x) => { setMsg(x.text); reloadMoney(); h.reload(); });
  };
  return <><button type="button" className="bx-btn bx-btn-primary" onClick={go}><Icon name="truck" size={16} />{h.t('receiveGoods')}</button>{msg ? <span className="bx-note bx-note-ok" role="status">{msg}</span> : null}</>;
}
const purchaseOrdersListD: ListCfg<PO> = {
  key: 'bxpos', title: 'purchaseOrders', area: 'purchasing', areaTo: '/bx/buy/orders',
  rows: (d) => d.pos, id: (p) => p.id, search: (p, h) => `${p.number} ${supName(h.d, p.supplierId)}`,
  cols: [
    { k: 'number', label: 'number', get: (p) => p.number, sort: (p) => p.number },
    { k: 'supplier', label: 'supplier', get: (p, h) => supName(h.d, p.supplierId), sort: (p, h) => supName(h.d, p.supplierId) },
    { k: 'wh', label: 'receiveInto', get: (p, h) => warehouseName(h.d, p.warehouseId ?? 'w1'), muted: true },
    { k: 'date', label: 'date', get: (p, h) => h.f.date(p.createdAt), sort: (p) => p.createdAt, muted: true },
    { k: 'expected', label: 'expectedOn', get: (p, h) => (p.status === 'ordered' ? <b>{h.f.date(expected(p))}</b> : p.receivedAt ? h.f.date(p.receivedAt) : '—'), sort: (p) => expected(p) },
    { k: 'total', label: 'total', get: (p) => money(poTotal(p) + vatOf(poTotal(p))), sort: (p) => poTotal(p), num: true },
  ],
  band: (_rows, h) => {
    const due = h.d.pos.filter((p) => p.status === 'ordered').sort((a, b) => expected(a).localeCompare(expected(b)));
    const days = [...new Set(due.map((p) => expected(p).slice(0, 10)))];
    return (
      <section className="bx-panel bx-pad">
        <h2 className="bx-h3">{h.t('expectedDeliveries')}</h2>
        {days.length ? <div className="bx-timeline">{days.map((day) => (
          <div key={day} className="bx-tl-day"><b className={lateDay(day) > 0 ? 'bx-bad' : undefined}>{h.f.date(day)}{lateDay(day) > 0 ? ` · ${h.t('daysLateN', { n: lateDay(day) })}` : ''}</b><div className="bx-tl-items">{due.filter((p) => expected(p).startsWith(day)).map((p) => (
            <div key={p.id} className="bx-tl-item"><b>{p.number}</b><span>{supName(h.d, p.supplierId)}</span><span className="bx-muted">{p.lines.map((l) => `${l.qty} ${itemName(h, l.itemId)}`).join(', ')}</span><span className="bx-cmd-gap" />
              {p.past ? <span className="bx-muted">{h.t('pastShort')}</span> : <ReceiveBtn p={p} h={h} />}</div>
          ))}</div></div>
        ))}</div> : <p className="bx-muted">{h.t('nothingExpected')}</p>}
        <ActionHost d={h.d} reload={h.reload} />
      </section>
    );
  },
  status: { get: (p) => p.status, label: poLabel, tone: (s) => PO_TONE[s] ?? 'off', order: ['ordered', 'received', 'cancelled'], active: ['ordered'] },
  total: (p) => (p.status === 'cancelled' ? 0 : poTotal(p) + vatOf(poTotal(p))),
  facts: (p, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{supName(h.d, p.supplierId)}</p><h2 className="bx-h2">{p.number}</h2></div></header>
      <Facts items={[{ label: h.t('status'), value: poLabel(p.status, h) }, { label: h.t('receiveInto'), value: warehouseName(h.d, p.warehouseId ?? 'w1') }, { label: h.t('linesN'), value: p.lines.length }, { label: h.t('totalWithVat'), value: money(poTotal(p) + vatOf(poTotal(p))) }]} />
      <ul className="bx-mini-lines">{p.lines.map((l, i) => <li key={`${l.itemId}${i}`}><span>{itemName(h, l.itemId)}</span><span className="bx-num">{l.qty}</span></li>)}</ul>
    </>
  ),
  open: (p) => `/bx/buy/orders/${p.id}`,
  actions: [{ label: 'newPurchaseOrder', icon: 'plus', primary: true, to: liveTo('/bx/soon/newPurchaseOrder') }],
};

export const purchaseOrdersList: ListCfg<PO> = {
  key: 'bxpos', title: 'purchaseOrders', area: 'purchasing', areaTo: '/bx/buy/orders',
  rows: (d) => d.pos, id: (p) => p.id, search: (p, h) => `${p.number} ${supName(h.d, p.supplierId)}`,
  cols: [
    { k: 'number', label: 'number', get: (p) => p.number, sort: (p) => p.number },
    { k: 'supplier', label: 'supplier', get: (p, h) => supName(h.d, p.supplierId), sort: (p, h) => supName(h.d, p.supplierId) },
    { k: 'wh', label: 'receiveInto', get: (p, h) => warehouseName(h.d, p.warehouseId ?? 'w1'), muted: true },
    { k: 'date', label: 'date', get: (p, h) => h.f.date(p.createdAt), sort: (p) => p.createdAt },
    { k: 'total', label: 'total', get: (p) => money(poTotal(p) + vatOf(poTotal(p))), sort: (p) => poTotal(p), num: true },
  ],
  status: { get: (p) => p.status, label: poLabel, tone: (s) => PO_TONE[s] ?? 'off', order: ['ordered', 'received', 'cancelled'], active: ['ordered'] },
  total: (p) => (p.status === 'cancelled' ? 0 : poTotal(p) + vatOf(poTotal(p))),
  facts: (p, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{supName(h.d, p.supplierId)}</p><h2 className="bx-h2">{p.number}</h2></div></header>
      <Facts items={[{ label: h.t('status'), value: poLabel(p.status, h) }, { label: h.t('receiveInto'), value: warehouseName(h.d, p.warehouseId ?? 'w1') }, { label: h.t('linesN'), value: p.lines.length }, { label: h.t('totalWithVat'), value: money(poTotal(p) + vatOf(poTotal(p))) }]} />
      <ul className="bx-mini-lines">{p.lines.map((l, i) => <li key={`${l.itemId}${i}`}><span>{itemName(h, l.itemId)}</span><span className="bx-num">{l.qty}</span></li>)}</ul>
    </>
  ),
  open: (p) => `/bx/buy/orders/${p.id}`,
  actions: [{ label: 'newPurchaseOrder', icon: 'plus', primary: true, to: liveTo('/bx/soon/newPurchaseOrder') }],
  D: purchaseOrdersListD,
};

/** Who ordered it: the sample people in the sample build; the company's members on real data (GET /v1/core/people). */
const orderedBy = (p: PO, h: H) => (p.createdBy ? (SAMPLE ? (h.ar ? PEOPLE[p.createdBy]?.nameAr : PEOPLE[p.createdBy]?.name) ?? '—' : personName(p.createdBy, h.ar)) : '—');
/** The purchase order's next step. Real data: Receive goods (what arrived, the old receive form's call, in a dialog); once received,
 *  its bill, or Record the supplier's bill (the old bills page's call, in a dialog). The sample keeps its sample steps. */
function poStep(p: PO, h: H): ReturnType<NonNullable<RecCfg<PO>['primary']>> {
  if (SAMPLE) return p.status === 'ordered' && !p.past ? { label: 'receiveGoods', icon: 'truck', run: () => act.receive(p.id), done: h.t('receivedDone', { n: p.number }) } : p.status === 'received' ? { label: 'openBill', icon: 'file', to: `/bx/buy/bills/b-${p.id}` } : null;
  if (p.status === 'ordered') return dialogStep('receiveGoods', 'truck', { kind: 'receive', po: p });
  if (p.status !== 'received') return null;
  const b = bills(h.d).find((x) => x.po.id === p.id);
  return b ? { label: 'openBill', icon: 'file', to: `/bx/buy/bills/${b.id}` } : dialogStep('recordBill', 'file', { kind: 'bill', po: p });
}
/** What we owe the supplier: the open bills and expenses on real data (bx/live/money.ts), the sample facts in the sample build. */
const poSide = (p: PO, h: H) => { const x = supFacts(h.d, p.supplierId); return [{ title: 'supplierFacts' as const, body: <><Facts items={[{ label: h.t('weOwe'), value: whole(SAMPLE ? x?.owedMinor ?? 0 : liveOwedMinor(p.supplierId)) }, { label: h.t('paymentTerms'), value: termsText(h, p.supplierId) }]} /><ActionHost d={h.d} reload={h.reload} /></> }]; };
/** Version D (page-specific design, 1 Dec 2026); A, B and C stay as Ben picked them. */
const purchaseOrderRecordD: RecCfg<PO> = {
  key: 'bxpo', area: 'purchasing', areaTo: '/bx/buy/orders', list: 'purchaseOrders', listTo: '/bx/buy/orders',
  find: (d, id) => { watchMoney(); return d.pos.find((p) => p.id === id); }, all: (d) => d.pos, id: (p) => p.id,
  kicker: 'purchaseOrder', title: (p, h) => `${p.number} · ${supName(h.d, p.supplierId)}`,
  status: (p, h) => ({ label: poLabel(p.status, h), tone: PO_TONE[p.status] ?? 'off' }),
  next: (p, h) => (p.status === 'ordered' ? (p.past ? h.t('nextReceivePast') : h.t('nextReceive', { wh: warehouseName(h.d, p.warehouseId ?? 'w1') })) : p.status === 'received' ? h.t('nextBill') : h.t('nextNothingCancelled')),
  primary: poStep,
  summary: (p, h) => [{ label: 'supplier', value: supName(h.d, p.supplierId) }, { label: 'totalWithVat', value: money(poTotal(p) + vatOf(poTotal(p))) }, { label: 'date', value: h.f.date(p.createdAt) }, { label: 'receiveInto', value: warehouseName(h.d, p.warehouseId ?? 'w1') }],
  sections: (p, h) => [
    { title: 'general', body: <Fields items={[{ label: h.t('supplier'), value: linkTo(h, `/bx/buy/suppliers/${p.supplierId}`, supName(h.d, p.supplierId)) }, { label: h.t('date'), value: h.f.date(p.createdAt) }, { label: h.t('receiveInto'), value: warehouseName(h.d, p.warehouseId ?? 'w1') }, { label: h.t('expectedOn'), value: h.f.date(expected(p)) }, { label: h.t('receivedOn'), value: p.receivedAt ? h.f.date(p.receivedAt) : '—' }, { label: h.t('orderedBy'), value: orderedBy(p, h) }]} /> },
  ],
  lines: (p, h) => poLines(p, h),
  totals: (p) => ({ sub: poTotal(p), vat: vatOf(poTotal(p)) }),
  side: poSide,
  note: (p, h) => (p.past ? h.t('pastPo') : null),
};

export const purchaseOrderRecord: RecCfg<PO> = {
  key: 'bxpo', area: 'purchasing', areaTo: '/bx/buy/orders', list: 'purchaseOrders', listTo: '/bx/buy/orders',
  find: (d, id) => { watchMoney(); return d.pos.find((p) => p.id === id); }, all: (d) => d.pos, id: (p) => p.id,
  kicker: 'purchaseOrder', title: (p, h) => `${p.number} · ${supName(h.d, p.supplierId)}`,
  status: (p, h) => ({ label: poLabel(p.status, h), tone: PO_TONE[p.status] ?? 'off' }),
  next: (p, h) => (p.status === 'ordered' ? (p.past ? h.t('nextReceivePast') : h.t('nextReceive', { wh: warehouseName(h.d, p.warehouseId ?? 'w1') })) : p.status === 'received' ? h.t('nextBill') : h.t('nextNothingCancelled')),
  primary: poStep,
  summary: (p, h) => [{ label: 'supplier', value: supName(h.d, p.supplierId) }, { label: 'totalWithVat', value: money(poTotal(p) + vatOf(poTotal(p))) }, { label: 'date', value: h.f.date(p.createdAt) }, { label: 'receiveInto', value: warehouseName(h.d, p.warehouseId ?? 'w1') }],
  sections: (p, h) => [
    { title: 'general', body: <Fields items={[{ label: h.t('supplier'), value: linkTo(h, `/bx/buy/suppliers/${p.supplierId}`, supName(h.d, p.supplierId)) }, { label: h.t('date'), value: h.f.date(p.createdAt) }, { label: h.t('receiveInto'), value: warehouseName(h.d, p.warehouseId ?? 'w1') }, { label: h.t('receivedOn'), value: p.receivedAt ? h.f.date(p.receivedAt) : '—' }, { label: h.t('orderedBy'), value: orderedBy(p, h) }]} /> },
  ],
  lines: (p, h) => poLines(p, h),
  totals: (p) => ({ sub: poTotal(p), vat: vatOf(poTotal(p)) }),
  side: poSide,
  note: (p, h) => (p.past ? h.t('pastPo') : null),
  D: purchaseOrderRecordD,
};

// Supplier bills: one per received purchase order. Sample amounts agree with SUPPLIER_FACTS and BILLS_DUE (erp-master's go, 2 Dec
// 2026, the same rule as the sample invoices): a supplier's open money sits on its newest bills that can fall due on the BILLS_DUE day
// (their date is set so that date + terms = that day, never before the goods came); every other earlier bill is paid. The facts have
// no late money, so no earlier bill is overdue. A bill for a live order (received in the session) stays open in full.
export type Bill = {
  id: string; number: string; po: PO; supplierId: string; date: string; due: string; subMinor: number; vatMinor: number; status: 'paid' | 'unpaid' | 'overdue';
  /** Still to pay, VAT included. */
  openMinor: number;
  /** Paid so far, VAT included: (subMinor + vatMinor) - openMinor. */
  paidMinor: number;
  /** When the last payment was made (null while nothing is paid). */
  paidAt: string | null;
};
export const billPartPaid = (b: Bill) => b.paidMinor > 0 && b.openMinor > 0;
/** The supplier bills: the sample bills in the sample build; on real data, the company's own (bx/live/money.ts). */
export function bills(d: Data): Bill[] {
  return SAMPLE ? sampleBills(d) : liveBills(d);
}
function sampleBills(d: Data): Bill[] {
  const now = Date.now();
  const iso = (ms: number) => new Date(ms).toISOString();
  const got = d.pos.filter((p) => p.status === 'received');
  // Open money per bill (past orders only), and the moved bill date of the open ones.
  const open = new Map<string, { minor: number; date: string; due: string }>();
  for (const [sid, f] of Object.entries(SUPPLIER_FACTS)) {
    const when = BILLS_DUE.find((b) => b.id === sid);
    let left = f.owedMinor;
    if (!when || left <= 0) continue;
    const dueMs = now + when.inDays * DAY;
    const dateMs = dueMs - f.termsDays * DAY;
    const fit = got.filter((p) => p.past && p.supplierId === sid && new Date(p.receivedAt ?? p.createdAt).getTime() <= dateMs)
      .sort((a, b) => (b.receivedAt ?? b.createdAt).localeCompare(a.receivedAt ?? a.createdAt));
    for (const p of fit) {
      if (left <= 0) break;
      const g = poTotal(p) + vatOf(poTotal(p));
      const m = Math.min(g, left);
      open.set(p.id, { minor: m, date: iso(dateMs), due: iso(dueMs) });
      left -= m;
    }
  }
  return got.map((p) => {
    const sub = poTotal(p);
    const vat = vatOf(sub);
    const terms = SUPPLIER_FACTS[p.supplierId]?.termsDays ?? 30;
    const o = open.get(p.id);
    const date = o?.date ?? p.receivedAt ?? p.createdAt;
    const due = o?.due ?? iso(new Date(date).getTime() + terms * DAY);
    const openMinor = p.past ? (o?.minor ?? 0) : sub + vat;
    const paidMinor = sub + vat - openMinor;
    // Paid a week after the bill (on the due day at the latest), never later than two hours ago.
    const paidAt = paidMinor > 0 ? iso(Math.max(new Date(date).getTime(), Math.min(new Date(due).getTime(), new Date(date).getTime() + 7 * DAY, now - 2 * 3_600_000))) : null;
    const status: Bill['status'] = openMinor === 0 ? 'paid' : new Date(due).getTime() < now ? 'overdue' : 'unpaid';
    return { id: `b-${p.id}`, number: p.number.replace('PO', 'BILL'), po: p, supplierId: p.supplierId, date, due, subMinor: sub, vatMinor: vat, status, openMinor, paidMinor, paidAt };
  });
}
/** The one VAT rate of a real document's lines (per cent), or null when they mix rates or carry none (the totals then say "VAT"). */
export const oneRate = (rates: (number | undefined)[]): number | null => { const xs = [...new Set(rates.filter((r): r is number => typeof r === 'number').map((r) => Math.round(r * 100) / 100))]; return xs.length === 1 ? xs[0]! : null; };
/** A real bill's lines, each with its own VAT rate (the sample lines show the sample 14%). */
const liveLines = (b: Bill, h: H) => (
  <table className="bx-table bx-lines">
    <thead><tr><th scope="col">{h.t('code')}</th><th scope="col">{h.t('item')}</th><th scope="col" className="bx-num">{h.t('qty')}</th><th scope="col" className="bx-num">{h.t('unitCost')}</th><th scope="col" className="bx-num">{h.t('vat')}</th><th scope="col" className="bx-num">{h.t('lineTotal')}</th></tr></thead>
    <tbody>{liveBillLines(b.id).map((l, i) => { const id = b.po.lines[i]?.itemId ?? ''; const it = id ? itemOf(h.d, id) : undefined; const net = Number(l.netMinor ?? Math.round(l.qty * l.unitCostMinor)) || 0; return <tr key={`${l.orderLineId}${i}`}><td className="bx-muted">{it?.sku ?? '—'}</td><td>{id ? itemName(h, id) : '—'}</td><td className="bx-num">{l.qty} <span className="bx-muted">{it?.uom}</span></td><td className="bx-num">{money(Number(l.unitCostMinor) || 0)}</td><td className="bx-num">{typeof l.taxRate === 'number' ? `${Math.round(l.taxRate * 100) / 100}%` : '—'}</td><td className="bx-num">{money(net)}</td></tr>; })}</tbody>
  </table>
);
const billLabel = (s: string, h: H) => h.t(s === 'paid' ? 'stPaid' : s === 'overdue' ? 'stOverdue' : s === 'part' ? 'stPartPaid' : 'stUnpaid');
const billTone = (s: string): Tone => (s === 'paid' ? 'ok' : s === 'overdue' ? 'bad' : s === 'part' ? 'warn' : 'info');
/** A bill's status for lists and badges: an unpaid bill with a payment on it is part paid. */
const billSt = (b: Bill) => (b.status === 'unpaid' && billPartPaid(b) ? 'part' : b.status);

export const billsList: ListCfg<Bill> = {
  key: 'bxbills', title: 'bills', area: 'purchasing', areaTo: '/bx/buy/orders',
  rows: (d) => bills(d), id: (b) => b.id, search: (b, h) => `${b.number} ${supName(h.d, b.supplierId)}`,
  cols: [
    { k: 'number', label: 'number', get: (b) => b.number, sort: (b) => b.number },
    { k: 'supplier', label: 'supplier', get: (b, h) => supName(h.d, b.supplierId), sort: (b, h) => supName(h.d, b.supplierId) },
    { k: 'date', label: 'billDate', get: (b, h) => h.f.date(b.date), sort: (b) => b.date },
    { k: 'due', label: 'dueOn', get: (b, h) => h.f.date(b.due), sort: (b) => b.due, muted: true },
    { k: 'total', label: 'total', get: (b) => money(b.subMinor + b.vatMinor), sort: (b) => b.subMinor, num: true },
  ],
  status: { get: (b) => billSt(b), label: billLabel, tone: billTone, order: ['overdue', 'unpaid', 'part', 'paid'], active: ['overdue', 'unpaid', 'part'] },
  total: (b) => b.openMinor,
  facts: (b, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{supName(h.d, b.supplierId)}</p><h2 className="bx-h2">{b.number}</h2></div></header>
      <Facts items={[{ label: h.t('status'), value: billLabel(billSt(b), h) }, { label: h.t('billDate'), value: h.f.date(b.date) }, { label: h.t('dueOn'), value: h.f.date(b.due), bad: b.status === 'overdue' }, { label: h.t('fromPo'), value: b.po.number }, { label: h.t('totalWithVat'), value: money(b.subMinor + b.vatMinor) }, { label: h.t('leftToPay'), value: money(b.openMinor) }]} />
    </>
  ),
  open: (b) => `/bx/buy/bills/${b.id}`,
  actions: [{ label: 'payBills', icon: 'wallet', primary: true, to: '/bx/money/payments?view=out' }],
  ...liveBand,
};

export const billRecord: RecCfg<Bill> = {
  key: 'bxbill', area: 'purchasing', areaTo: '/bx/buy/orders', list: 'bills', listTo: '/bx/buy/bills',
  find: (d, id) => { watchMoney(); return bills(d).find((b) => b.id === id); }, all: (d) => bills(d), id: (b) => b.id,
  kicker: 'bill', title: (b, h) => `${b.number} · ${supName(h.d, b.supplierId)}`,
  status: (b, h) => ({ label: billLabel(billSt(b), h), tone: billTone(billSt(b)) }),
  next: (b, h) => (b.status === 'paid' ? h.t('nextPaid') : b.status === 'overdue' ? h.t('nextBillLate') : h.t('nextBillDue', { date: h.f.date(b.due) })),
  // Real data: Pay opens the old Payments page's call in a dialog (a supplier bill, or an open expense shown among the bills).
  primary: (b) => (b.status === 'paid' ? null : SAMPLE ? { label: 'pay', icon: 'wallet', to: '/bx/soon/recordPayment' }
    : dialogStep('pay', 'wallet', { kind: 'pay', dir: 'out', target: b.po.id ? 's' : 'e', id: b.id, number: b.number, leftMinor: b.openMinor })),
  summary: (b, h) => [{ label: 'supplier', value: supName(h.d, b.supplierId) }, { label: 'totalWithVat', value: money(b.subMinor + b.vatMinor) }, ...(b.openMinor > 0 ? [{ label: 'leftToPay' as const, value: money(b.openMinor) }] : []), { label: 'billDate', value: h.f.date(b.date) }, { label: 'dueOn', value: h.f.date(b.due) }],
  sections: (b, h) => [
    { title: 'general', body: <Fields items={[{ label: h.t('supplier'), value: linkTo(h, `/bx/buy/suppliers/${b.supplierId}`, supName(h.d, b.supplierId)) }, { label: h.t('billDate'), value: h.f.date(b.date) }, { label: h.t('dueOn'), value: h.f.date(b.due) }, { label: h.t('fromPo'), value: linkTo(h, `/bx/buy/orders/${b.po.id}`, b.po.number) }]} /> },
    { title: 'paymentStatus', body: <Facts items={[{ label: h.t('status'), value: billLabel(billSt(b), h) }, { label: h.t('paidSoFar'), value: money(b.paidMinor) }, { label: h.t('leftToPay'), value: money(b.openMinor) }]} /> },
  ],
  lines: (b, h) => (SAMPLE ? poLines(b.po, h) : liveLines(b, h)),
  totals: (b) => ({ sub: b.subMinor, vat: b.vatMinor, ...(SAMPLE ? {} : { rate: oneRate(liveBillLines(b.id).map((l) => l.taxRate)) }) }),
  side: (b, h) => { const x = supFacts(h.d, b.supplierId); return [{ title: 'supplierFacts', body: <><Facts items={[{ label: h.t('weOwe'), value: whole(x?.owedMinor ?? 0) }, { label: h.t('paymentTerms'), value: termsText(h, b.supplierId) }]} /><ActionHost d={h.d} reload={h.reload} /></> }]; },
  note: (_b, h) => (SAMPLE ? h.t('sampleBill') : null),
};

// Suppliers
const supStatus = (s: Supplier, d: Data) => { const x = supFacts(d, s.id); return (x?.lateMinor ?? 0) > 0 ? 'late' : (x?.dueSoonMinor ?? 0) > 0 ? 'due' : 'clear'; };
/** Late (real data only), due soon, nothing due: a supplier 396 days late never reads "Payment due soon". */
const supStatusCfg: NonNullable<ListCfg<Supplier>['status']> = {
  get: supStatus, label: (s, h) => h.t(s === 'late' ? 'stPayLate' : s === 'due' ? 'stPayDue' : 'stNothingDue'), tone: (s) => (s === 'late' ? 'bad' : s === 'due' ? 'warn' : 'ok'),
  order: SAMPLE ? ['due', 'clear'] : ['late', 'due', 'clear'], active: SAMPLE ? ['due'] : ['late', 'due'],
};
/** The next step on a supplier: what is late first, then what is due soon. */
const supNext = (s: Supplier, h: H) => { const x = supFacts(h.d, s.id); return x?.lateMinor ? h.t('nextPayLate', { amount: whole(x.lateMinor) }) : x?.dueSoonMinor ? h.t('nextPaySupplier', { amount: whole(x.dueSoonMinor) }) : h.t('nextNothingSupplier'); };
const lastDelivery = (d: Data, id: string) => d.pos.filter((p) => p.supplierId === id && p.receivedAt).sort((a, b) => b.receivedAt!.localeCompare(a.receivedAt!))[0];
/** What we buy from a supplier: each item with its last cost and when. */
function priceList(h: H, id: string) {
  const seen = new Map<string, { cost: number; at: string; po: string }>();
  for (const p of h.d.pos.filter((x) => x.supplierId === id && x.status !== 'cancelled')) for (const l of p.lines) if (!seen.has(l.itemId)) seen.set(l.itemId, { cost: l.unitCostMinor, at: p.createdAt, po: p.number });
  return seen.size ? <table className="bx-table"><thead><tr><th scope="col">{h.t('item')}</th><th scope="col" className="bx-num">{h.t('lastCost')}</th><th scope="col">{h.t('lastBought')}</th></tr></thead><tbody>{[...seen].map(([it, x]) => <tr key={it}><td>{itemName(h, it)}</td><td className="bx-num">{money(x.cost)}</td><td className="bx-muted">{h.f.date(x.at)} · {x.po}</td></tr>)}</tbody></table> : <p className="bx-muted">{h.t('none')}</p>;
}
/** Version D (page-specific design, 1 Dec 2026); A, B and C stay as Ben picked them. */
const suppliersListD: ListCfg<Supplier> = {
  key: 'bxsuppliers', title: 'suppliers', area: 'purchasing', areaTo: '/bx/buy/orders',
  rows: (d) => d.suppliers, id: (s) => s.id, search: (s) => `${s.name} ${s.city} ${s.contact}`,
  cols: [
    { k: 'name', label: 'supplier', get: (s) => <Named name={s.name} sub={`${s.city} · ${s.contact}`} />, sort: (s) => s.name },
    { k: 'due', label: 'nextPayment', get: (s, h) => { const b = nextDue(h.d, s.id); return b ? <span className={`bx-duechip${b.inDays <= 7 ? ' soon' : ''}`}>{dueChip(h, b.inDays)}</span> : '—'; }, sort: (s, h) => nextDue(h.d, s.id)?.inDays ?? 999 },
    { k: 'last', label: 'lastDelivery', get: (s, h) => { const p = lastDelivery(h.d, s.id); return p ? `${h.f.short(p.receivedAt!)} · ${p.number}` : '—'; }, muted: true },
    { k: 'owed', label: 'weOwe', get: (s, h) => whole(supFacts(h.d, s.id)?.owedMinor ?? 0), sort: (s, h) => supFacts(h.d, s.id)?.owedMinor ?? 0, num: true },
  ],
  status: supStatusCfg,
  total: (s) => (SAMPLE ? SUPPLIER_FACTS[s.id]?.owedMinor ?? 0 : liveOwedMinor(s.id)),
  band: (_rows, h) => (SAMPLE
    ? <Kpis items={[{ label: h.t('weOwe'), value: whole(Object.values(SUPPLIER_FACTS).reduce((s, x) => s + x.owedMinor, 0)) }, { label: h.t('dueThisWeek'), value: whole(BILLS_DUE.filter((b) => b.inDays <= 7).reduce((s, b) => s + b.amountMinor, 0)), tone: 'warn' }, { label: h.t('toReceive'), value: h.d.pos.filter((p) => p.status === 'ordered').length }]} />
    // Real data: one source, the open items out (bx/live/money.ts), the same figure as Home and Who to pay; late and due this week apart.
    : <><MoneyNote reload={h.reload} text="oweSource" /><Kpis items={[{ label: h.t('weOwe'), value: whole(liveOwedOutMinor()) }, { label: h.t('stOverdue'), value: whole(liveLateOutMinor()), tone: 'bad' }, { label: h.t('dueThisWeek'), value: whole(Math.max(0, liveDueWeekMinor() - liveLateOutMinor())), tone: 'warn' }, { label: h.t('toReceive'), value: h.d.pos.filter((p) => p.status === 'ordered').length }]} /></>),
  facts: (s, h) => { const x = supFacts(h.d, s.id); return (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{h.t('supplier')}</p><h2 className="bx-h2">{s.name}</h2></div></header>
      <Facts items={[{ label: h.t('weOwe'), value: whole(x?.owedMinor ?? 0) }, { label: h.t('paymentTerms'), value: termsText(h, s.id) }, { label: h.t('purchaseOrders'), value: h.d.pos.filter((p) => p.supplierId === s.id).length }, { label: h.t('contact'), value: s.contact }]} />
    </>
  ); },
  open: (s) => `/bx/buy/suppliers/${s.id}`,
  actions: [{ label: 'newSupplier', icon: 'plus', primary: true, to: liveTo('/bx/soon/suppliers') }],
};

export const suppliersList: ListCfg<Supplier> = {
  key: 'bxsuppliers', title: 'suppliers', area: 'purchasing', areaTo: '/bx/buy/orders',
  rows: (d) => d.suppliers, id: (s) => s.id, search: (s) => `${s.name} ${s.city} ${s.contact}`,
  cols: [
    { k: 'name', label: 'supplier', get: (s) => s.name, sort: (s) => s.name },
    { k: 'city', label: 'city', get: (s) => s.city, muted: true },
    { k: 'contact', label: 'contact', get: (s) => s.contact },
    { k: 'phone', label: 'phone', get: (s) => <bdi>{s.phone}</bdi>, muted: true },
    { k: 'owed', label: 'weOwe', get: (s, h) => whole(supFacts(h.d, s.id)?.owedMinor ?? 0), sort: (s, h) => supFacts(h.d, s.id)?.owedMinor ?? 0, num: true },
  ],
  status: supStatusCfg,
  total: (s) => (SAMPLE ? SUPPLIER_FACTS[s.id]?.owedMinor ?? 0 : liveOwedMinor(s.id)),
  facts: (s, h) => { const x = supFacts(h.d, s.id); return (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{h.t('supplier')}</p><h2 className="bx-h2">{s.name}</h2></div></header>
      <Facts items={[{ label: h.t('weOwe'), value: whole(x?.owedMinor ?? 0) }, { label: h.t('paymentTerms'), value: termsText(h, s.id) }, { label: h.t('purchaseOrders'), value: h.d.pos.filter((p) => p.supplierId === s.id).length }, { label: h.t('contact'), value: s.contact }]} />
    </>
  ); },
  open: (s) => `/bx/buy/suppliers/${s.id}`,
  actions: [{ label: 'newSupplier', icon: 'plus', primary: true, to: liveTo('/bx/soon/suppliers') }],
  ...liveBand,
  D: suppliersListD,
};

/** Version D (page-specific design, 1 Dec 2026); A, B and C stay as Ben picked them. */
const supplierRecordD: RecCfg<Supplier> = {
  key: 'bxsupplier', area: 'purchasing', areaTo: '/bx/buy/orders', list: 'suppliers', listTo: '/bx/buy/suppliers',
  find: (d, id) => { watchMoney(); return d.suppliers.find((s) => s.id === id); }, all: (d) => d.suppliers, id: (s) => s.id,
  kicker: 'supplier', title: (s) => s.name,
  status: (s, h) => { const k = supStatus(s, h.d); return { label: supStatusCfg.label(k, h), tone: supStatusCfg.tone(k) }; },
  next: supNext,
  primary: () => ({ label: 'newPurchaseOrder', icon: 'plus', to: liveTo('/bx/soon/newPurchaseOrder') }),
  summary: (s, h) => { const x = supFacts(h.d, s.id); return [{ label: 'weOwe', value: whole(x?.owedMinor ?? 0) }, { label: 'paymentTerms', value: termsText(h, s.id) }, { label: 'purchaseOrders', value: h.d.pos.filter((p) => p.supplierId === s.id).length }, { label: 'city', value: s.city }]; },
  sections: (s, h) => {
    const pos = h.d.pos.filter((p) => p.supplierId === s.id);
    const bl = bills(h.d).filter((b) => b.supplierId === s.id);
    return [
      { title: 'general', body: <Fields items={[{ label: h.t('supplier'), value: s.name }, { label: h.t('contact'), value: s.contact }, { label: h.t('phone'), value: <bdi>{s.phone}</bdi> }, { label: h.t('city'), value: s.city }, { label: h.t('paymentTerms'), value: termsText(h, s.id) }]} /> },
      { title: 'purchaseOrders', open: true, body: <table className="bx-table bx-table-rows"><tbody>{pos.map((p) => <tr key={p.id} onClick={() => h.go(`/bx/buy/orders/${p.id}`)}><td>{linkTo(h, `/bx/buy/orders/${p.id}`, p.number)}</td><td className="bx-muted">{h.f.date(p.createdAt)}</td><td><span className={`bx-badge bx-badge-${PO_TONE[p.status] ?? 'off'}`}>{poLabel(p.status, h)}</span></td><td className="bx-num">{money(poTotal(p) + vatOf(poTotal(p)))}</td></tr>)}</tbody></table> },
      { title: 'priceList', open: true, body: priceList(h, s.id) },
      { title: 'bills', open: false, body: <table className="bx-table bx-table-rows"><tbody>{bl.map((b) => <tr key={b.id} onClick={() => h.go(`/bx/buy/bills/${b.id}`)}><td>{linkTo(h, `/bx/buy/bills/${b.id}`, b.number)}</td><td className="bx-muted">{h.f.date(b.date)}</td><td><span className={`bx-badge bx-badge-${billTone(billSt(b))}`}>{billLabel(billSt(b), h)}</span></td><td className="bx-num">{money(b.subMinor + b.vatMinor)}</td></tr>)}</tbody></table> },
    ];
  },
  side: (s, h) => { const x = supFacts(h.d, s.id); return [{ title: 'supplierFacts', body: <Facts items={[{ label: h.t('weOwe'), value: whole(x?.owedMinor ?? 0) }, ...(x?.lateMinor ? [{ label: h.t('stOverdue'), value: whole(x.lateMinor), bad: true }] : []), ...(x?.dueSoonMinor ? [{ label: h.t('dueSoon'), value: whole(x.dueSoonMinor), bad: true }] : [])]} /> }]; },
};

export const supplierRecord: RecCfg<Supplier> = {
  key: 'bxsupplier', area: 'purchasing', areaTo: '/bx/buy/orders', list: 'suppliers', listTo: '/bx/buy/suppliers',
  find: (d, id) => { watchMoney(); return d.suppliers.find((s) => s.id === id); }, all: (d) => d.suppliers, id: (s) => s.id,
  kicker: 'supplier', title: (s) => s.name,
  status: (s, h) => { const k = supStatus(s, h.d); return { label: supStatusCfg.label(k, h), tone: supStatusCfg.tone(k) }; },
  next: supNext,
  primary: () => ({ label: 'newPurchaseOrder', icon: 'plus', to: liveTo('/bx/soon/newPurchaseOrder') }),
  summary: (s, h) => { const x = supFacts(h.d, s.id); return [{ label: 'weOwe', value: whole(x?.owedMinor ?? 0) }, { label: 'paymentTerms', value: termsText(h, s.id) }, { label: 'purchaseOrders', value: h.d.pos.filter((p) => p.supplierId === s.id).length }, { label: 'city', value: s.city }]; },
  sections: (s, h) => {
    const pos = h.d.pos.filter((p) => p.supplierId === s.id);
    const bl = bills(h.d).filter((b) => b.supplierId === s.id);
    return [
      { title: 'general', body: <Fields items={[{ label: h.t('supplier'), value: s.name }, { label: h.t('contact'), value: s.contact }, { label: h.t('phone'), value: <bdi>{s.phone}</bdi> }, { label: h.t('city'), value: s.city }, { label: h.t('paymentTerms'), value: termsText(h, s.id) }]} /> },
      { title: 'purchaseOrders', open: true, body: <table className="bx-table bx-table-rows"><tbody>{pos.map((p) => <tr key={p.id} onClick={() => h.go(`/bx/buy/orders/${p.id}`)}><td>{linkTo(h, `/bx/buy/orders/${p.id}`, p.number)}</td><td className="bx-muted">{h.f.date(p.createdAt)}</td><td><span className={`bx-badge bx-badge-${PO_TONE[p.status] ?? 'off'}`}>{poLabel(p.status, h)}</span></td><td className="bx-num">{money(poTotal(p) + vatOf(poTotal(p)))}</td></tr>)}</tbody></table> },
      { title: 'bills', open: false, body: <table className="bx-table bx-table-rows"><tbody>{bl.map((b) => <tr key={b.id} onClick={() => h.go(`/bx/buy/bills/${b.id}`)}><td>{linkTo(h, `/bx/buy/bills/${b.id}`, b.number)}</td><td className="bx-muted">{h.f.date(b.date)}</td><td><span className={`bx-badge bx-badge-${billTone(billSt(b))}`}>{billLabel(billSt(b), h)}</span></td><td className="bx-num">{money(b.subMinor + b.vatMinor)}</td></tr>)}</tbody></table> },
    ];
  },
  side: (s, h) => { const x = supFacts(h.d, s.id); return [{ title: 'supplierFacts', body: <Facts items={[{ label: h.t('weOwe'), value: whole(x?.owedMinor ?? 0) }, ...(x?.lateMinor ? [{ label: h.t('stOverdue'), value: whole(x.lateMinor), bad: true }] : []), ...(x?.dueSoonMinor ? [{ label: h.t('dueSoon'), value: whole(x.dueSoonMinor), bad: true }] : [])]} /> }]; },
  D: supplierRecordD,
};
