import { type ReactNode, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { formatMoney } from '@erp/shared';
import { api } from '../../lib/api';
import { todayIn } from '../../lib/dates';
import { parseAmount, toMinor } from '../../lib/numbers';
import { SessionContext } from '../../session';
import { type Data, errText, itemOf, type Order, PEOPLE, type PO, SAMPLE, vatOf, warehouseName } from '../data';
import { Icon } from '../icons';
import { useW } from '../alt/kit';
import { AW } from './actionWords';
import { moneyState, reloadMoney, useLiveMoney } from './money';
import { liveSales, reloadLiveSales } from './sales';
import '../alt/sales/ship.css';

// The workflow steps of the new screens on real data (track-c W, 3 Dec 2026): Create invoice, Record payment, Receive goods, Record
// the supplier's bill, Pay a bill and Ask for stock. Each dialog makes the SAME call with the SAME body as the old screen:
//   invoice   POST /v1/sales/invoice-drafts {draftId, orderId, invoiceDate, lines:[{orderLineId, qty}]}, then POST .../:id/issue
//             (sales/CustomerInvoices.tsx and sales/print/DraftInvoices.tsx; an open draft of the order is saved again, as "Edit" does)
//   payment   POST /v1/finance/payments {direction, amountMinor, paidOn, method, note, customerInvoiceId | supplierInvoiceId | expenseId,
//             treasuryAccountId} (finance/Finance.tsx)
//   receive   POST /v1/purchasing/orders/:id/receive {lines:[{lineId, qty}], restComing, deliveryNote} (purchasing/PurchasingDemo.tsx)
//   bill      POST /v1/purchasing/supplier-invoices {supplierId, orderId, number, invoiceDate, lines:[{orderLineId, qty}]}
//             (purchasing/SupplierInvoices.tsx, without the optional VAT detail)
//   ask       POST /v1/inventory/requests {warehouseId, reason, lines:[{itemId, qty}]} (inventory/RequestPages.tsx)
// The database keeps every rule (approval, stock, who may do what); a refusal is shown in the dialog in plain words. Real data only:
// the sample build keeps its own sample actions.

const money = (minor: number, cur = 'EGP') => formatMoney({ amountMinor: minor, currency: cur });

// ---------------------------------------------------------------- small shared stores (people, VAT basis)

type Person = { userId: string; name: string };
type VatBasis = { vatRegistered: boolean; pricesIncludeVat: boolean; defaultVatRateId: string | null; rates: { id: string; rate: number }[] };
let people: Map<string, string> | null = null;
let vat: VatBasis | null | undefined;
let busyPeople = false; let busyVat = false;
let ver = 0;
const subs = new Set<() => void>();
const emit = () => { ver += 1; for (const f of subs) f(); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const snap = () => ver;
function loadPeople() {
  if (SAMPLE || people || busyPeople) return;
  busyPeople = true;
  void api<Person[]>('/v1/core/people').then((xs) => { people = new Map((Array.isArray(xs) ? xs : []).map((p) => [p.userId, p.name])); }, () => { people = new Map(); }).then(() => { busyPeople = false; emit(); });
}
function loadVat() {
  if (SAMPLE || vat !== undefined || busyVat) return;
  busyVat = true;
  void api<VatBasis>('/v1/core/org/vat').then((v) => { vat = v && typeof v === 'object' ? v : null; }, () => { vat = null; }).then(() => { busyVat = false; emit(); });
}
// Asked for as soon as the app starts on real data, so the names and the VAT basis are there before the pages' data.
if (!SAMPLE && typeof window !== 'undefined') queueMicrotask(() => { loadPeople(); loadVat(); });
/** Draws again when the people or the VAT basis arrive (real data only). */
export function useLiveBasics() {
  useSyncExternalStore(subscribe, snap, snap);
  useEffect(() => { loadPeople(); loadVat(); }, []);
}
/** A person's name: the sample people in the sample build; on real data the company's members (GET /v1/core/people, as the old UI). */
export function personName(id: string | null | undefined, ar = false): string {
  if (!id) return '—';
  if (SAMPLE) { const p = PEOPLE[id]; return p ? (ar ? p.nameAr : p.name) : id; }
  if (!people) { queueMicrotask(loadPeople); return '…'; }
  return people.get(id) ?? (ar ? 'شخص ما' : 'Someone');
}
/** The VAT rate (per cent) a new line gets, and whether prices include it; null while unknown or not registered (real data). */
const vatRate = (): { rate: number; incl: boolean } | null => {
  if (!vat || !vat.vatRegistered) return null;
  const r = vat.rates.find((x) => x.id === vat!.defaultVatRateId)?.rate;
  return typeof r === 'number' ? { rate: r, incl: vat.pricesIncludeVat } : null;
};
export type OrderMoney = {
  net: number; vat: number; gross: number;
  /** The VAT rate in per cent when every line has the same one; null when unknown or mixed. */
  rate: number | null;
  /** Real data: each line's VAT rate (by line index), when known. */
  lineRates?: (number | null)[];
  /** Real data: the issued invoices these totals come from (the order is fully invoiced), and what today's VAT would have given. */
  invoices?: string[]; estimate?: { vat: number; gross: number };
};
/** One amount's VAT at a rate: inside it when prices include VAT, else on top. */
const vatIn = (minor: number, rate: number, incl: boolean) => (incl ? Math.round(minor - minor / (1 + rate / 100)) : Math.round((minor * rate) / 100));
/** An order's VAT and total with VAT, worked out as the invoice will be. The sample adds 14%; on real data the company's own basis:
 *  each line at its item's own VAT rate, else the company's default (sql/086, sql/092); nothing added when prices include VAT (the
 *  VAT is inside the total) or the company is not VAT registered. A fully invoiced order shows its invoices' own figures: an invoice
 *  keeps the VAT of the day it was issued (SO-0329 showed 2,280 while INV-0329 was 2,000: tester #8b, 3 Dec 2026). */
export function orderMoney(o: { id?: string; totalMinor: number; lines?: { itemId: string; qty: number; unitPriceMinor: number; id?: string; vatRateId?: string | null }[] }): OrderMoney {
  if (SAMPLE) { const v = vatOf(o.totalMinor); return { net: o.totalMinor, vat: v, gross: o.totalMinor + v, rate: 14 }; }
  if (vat === undefined) queueMicrotask(loadVat);
  const b = vatRate();
  let est: OrderMoney;
  if (!b) est = { net: o.totalMinor, vat: 0, gross: o.totalMinor, rate: vat?.vatRegistered ? null : 0 };
  else if (o.lines?.length) {
    const rates = o.lines.map((l) => (l.vatRateId ? vat?.rates.find((r) => r.id === l.vatRateId)?.rate ?? b.rate : b.rate));
    const v = o.lines.reduce((s, l, i) => s + vatIn(l.qty * l.unitPriceMinor, rates[i]!, b.incl), 0);
    const one = rates.every((r) => r === rates[0]) ? rates[0]! : null;
    est = b.incl ? { net: o.totalMinor - v, vat: v, gross: o.totalMinor, rate: one, lineRates: rates } : { net: o.totalMinor, vat: v, gross: o.totalMinor + v, rate: one, lineRates: rates };
  } else {
    const v = vatIn(o.totalMinor, b.rate, b.incl);
    est = b.incl ? { net: o.totalMinor - v, vat: v, gross: o.totalMinor, rate: b.rate } : { net: o.totalMinor, vat: v, gross: o.totalMinor + v, rate: b.rate };
  }
  const invs = o.id ? invoicesCovering(o as { id: string; lines?: { qty: number; id?: string }[] }) : null;
  if (!invs) return est;
  const all = invs.flatMap((i) => i.lines);
  const r0 = all[0]?.taxRate;
  return {
    net: invs.reduce((s, i) => s + i.netMinor, 0), vat: invs.reduce((s, i) => s + i.taxMinor, 0), gross: invs.reduce((s, i) => s + i.grossMinor, 0),
    rate: r0 !== undefined && all.every((l) => l.taxRate === r0) ? r0 : null,
    invoices: invs.map((i) => i.number), estimate: { vat: est.vat, gross: est.gross },
  };
}
/** The issued invoices of an order when together they cover every line of it (real data); null otherwise. */
function invoicesCovering(o: { id: string; lines?: { qty: number; id?: string }[] }) {
  const mine = (liveSales().invoices ?? []).filter((i) => i.orderId === o.id && i.status === 'issued');
  if (!mine.length || !o.lines?.length) return null;
  const done = new Map<string, number>();
  for (const i of mine) for (const l of i.lines) if (l.orderLineId) done.set(l.orderLineId, (done.get(l.orderLineId) ?? 0) + l.qty);
  return o.lines.every((l) => !l.id || (done.get(l.id) ?? 0) >= l.qty) ? mine : null;
}
/** Prices in the company's settings include VAT (real data; false in the sample). */
export const pricesIncludeVat = () => !SAMPLE && vat?.pricesIncludeVat === true;

// ---------------------------------------------------------------- the dialogs

type OrderLine = Order['lines'][number] & { id?: string };
type PoLine = PO['lines'][number] & { lineId?: string; receivedQty?: number };
export type Dlg =
  | { kind: 'invoice'; o: Order }
  | { kind: 'pay'; dir: 'in' | 'out'; target: 'c' | 's' | 'e'; id: string; number: string; leftMinor: number; currency?: string }
  | { kind: 'receive'; po: PO }
  | { kind: 'bill'; po: PO }
  | { kind: 'ask' };
export type Done = { text: string; id?: string };
let cur: { dlg: Dlg; ok: (d: Done) => void } | null = null;
let lastText = '';
const dsubs = new Set<() => void>();
const setCur = (x: typeof cur) => { cur = x; for (const f of dsubs) f(); };
const dsub = (f: () => void) => { dsubs.add(f); return () => { dsubs.delete(f); }; };
/** Opens a dialog. Resolves when it is saved (with the success words); a cancelled dialog never resolves (nothing happened). */
export function openAction(dlg: Dlg): Promise<Done> {
  return new Promise((ok) => setCur({ dlg, ok: (d) => { lastText = d.text; ok(d); } }));
}
/** For a record page's primary step (kit/BxRecord): runs the dialog, and its `done` words are read after it is saved. */
export function dialogStep<K extends string>(label: K, icon: 'wallet' | 'file' | 'truck' | 'plus' | 'box', dlg: Dlg) {
  return { label, icon, run: () => openAction(dlg), get done() { return lastText; } };
}

// Only one host draws the dialog, however many pages mounted one.
let hosts: number[] = [];
let hostSeq = 0;
const hsubs = new Set<() => void>();
const hsub = (f: () => void) => { hsubs.add(f); return () => { hsubs.delete(f); }; };
const hsnap = () => hosts[0] ?? -1;

/** Draws the open dialog (put one on every page that offers these steps; only the first one draws). `ask`: the page opens "Ask for
 *  stock" when its address says ?do=ask (the list's action button), and shows the success words itself. */
export function ActionHost({ d, reload, fromUrl }: { d: Data; reload?: () => void; fromUrl?: boolean }) {
  const me = useRef(0);
  if (!me.current) me.current = ++hostSeq;
  const first = useSyncExternalStore(hsub, hsnap, hsnap);
  const c = useSyncExternalStore(dsub, () => cur, () => cur);
  const [toast, setToast] = useState<string | null>(null);
  // The page draws again (its reload) when the names or the VAT basis arrive after it was drawn.
  const basics = useSyncExternalStore(subscribe, snap, snap);
  const seen = useRef(basics);
  useEffect(() => { if (basics !== seen.current) { seen.current = basics; if (!SAMPLE) reload?.(); } }, [basics, reload]);
  useEffect(() => {
    const id = me.current;
    hosts = [...hosts, id]; for (const f of hsubs) f();
    return () => { hosts = hosts.filter((x) => x !== id); for (const f of hsubs) f(); };
  }, []);
  useEffect(() => {
    // Also in the sample build when the address asks for it (?do=ask): the Lab never links there, but a picture of the dialog can.
    if (!fromUrl) return;
    const check = () => {
      const q = new URLSearchParams(window.location.search);
      if (q.get('do') !== 'ask') return;
      q.delete('do');
      const rest = q.toString();
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${rest ? `?${rest}` : ''}`);
      void openAction({ kind: 'ask' }).then((x) => { setToast(x.text); reload?.(); });
    };
    check();
    window.addEventListener('erp:navigate', check); window.addEventListener('popstate', check);
    return () => { window.removeEventListener('erp:navigate', check); window.removeEventListener('popstate', check); };
  }, [fromUrl, reload]);
  const note = toast ? <p className="bx-note bx-note-ok" role="status">{toast}</p> : null;
  if (first !== me.current || !c) return note;
  const close = () => setCur(null);
  const done = (x: Done) => { const k = c; setCur(null); k.ok(x); };
  // Into the new frame's root (.bx), not <body>: the colours, the boxes of the fields and the direction (Arabic) are set on .bx, so
  // a dialog drawn outside it had no surface and no field borders (tester #35, 3 Dec 2026).
  const root = document.querySelector<HTMLElement>('.bx') ?? document.body;
  return <>{note}{createPortal(<Dialog d={d} dlg={c.dlg} close={close} done={done} />, root)}</>;
}

function Dialog({ d, dlg, close, done }: { d: Data; dlg: Dlg; close: () => void; done: (x: Done) => void }) {
  const [busy, setBusy] = useState(false);
  const first = useRef<HTMLDivElement>(null);
  // Focus goes into the dialog and back to where it was when the dialog closes.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    first.current?.querySelector<HTMLElement>('input,select,button')?.focus();
    return () => { if (before && document.contains(before)) before.focus(); };
  }, []);
  // Escape closes; Tab and Shift+Tab stay inside the dialog.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab' || !first.current) return;
      const all = [...first.current.querySelectorAll<HTMLElement>('input,select,textarea,button,a[href],[tabindex]:not([tabindex="-1"])')].filter((x) => !(x as HTMLInputElement).disabled);
      if (!all.length) return;
      const a = all[0]!; const z = all[all.length - 1]!;
      const inside = first.current.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === a || !inside)) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && (document.activeElement === z || !inside)) { e.preventDefault(); a.focus(); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [busy, close]);
  const p = { d, busy, setBusy, close, done };
  const body = dlg.kind === 'invoice' ? <InvoiceForm {...p} o={dlg.o} /> : dlg.kind === 'pay' ? <PayForm {...p} x={dlg} />
    : dlg.kind === 'receive' ? <ReceiveForm {...p} po={dlg.po} /> : dlg.kind === 'bill' ? <BillForm {...p} po={dlg.po} /> : <AskForm {...p} />;
  return (
    <div className="xs-ship-back" role="presentation" onClick={() => !busy && close()}>
      <div ref={first} className="xs-ship bx-actdlg" role="dialog" aria-modal="true" aria-labelledby="bx-act-h" onClick={(e) => e.stopPropagation()} style={{ inlineSize: 'min(620px, 100%)' }}>
        {body}
      </div>
    </div>
  );
}

type FormP = { d: Data; busy: boolean; setBusy: (b: boolean) => void; close: () => void; done: (x: Done) => void };
type T = ReturnType<typeof useW<typeof AW>>['t'];

function Shell({ title, icon, err, children, go, goLabel, busy, close, t }: { title: string; icon: 'wallet' | 'file' | 'truck' | 'box'; err: string | null; children: ReactNode; go: (() => void) | null; goLabel: string; busy: boolean; close: () => void; t: T }) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (go && !busy) go(); }}>
      <h2 id="bx-act-h" className="bx-h3"><Icon name={icon} size={18} />{title}</h2>
      {children}
      {err ? <p className="bx-note bx-note-bad" role="alert">{err}</p> : null}
      <div className="xs-ship-btns">
        {go ? <button type="submit" className="bx-btn bx-btn-primary" disabled={busy}><Icon name="check" size={16} />{busy ? t('saving') : goLabel}</button> : null}
        <button type="button" className="bx-btn" disabled={busy} onClick={close}>{go ? t('cancel') : t('close')}</button>
      </div>
    </form>
  );
}
const iname = (d: Data, id: string, ar: boolean) => { const it = itemOf(d, id); return it ? `${it.sku} · ${(ar ? it.nameAr : it.name) || it.name}` : id; };
const fmtQty = (n: number) => String(Math.round(n * 1000) / 1000);
const fail = (t: T, e: unknown) => t('failed', { why: errText(e) });

/** Create invoice: what is left to invoice on each line of a delivered order; saves the draft and issues it. */
function InvoiceForm({ d, o, busy, setBusy, close, done }: FormP & { o: Order }) {
  const { t, ar } = useW(AW);
  const invoiced = new Map<string, number>();
  for (const i of liveSales().invoices ?? []) if (i.status === 'issued') for (const l of i.lines) if (l.orderLineId) invoiced.set(l.orderLineId, (invoiced.get(l.orderLineId) ?? 0) + l.qty);
  const lines = (o.lines as OrderLine[]).filter((l) => l.id).map((l) => ({ id: l.id!, itemId: l.itemId, left: Math.max(0, l.qty - (invoiced.get(l.id!) ?? 0)) }));
  const [qty, setQty] = useState<Record<string, string>>(() => Object.fromEntries(lines.map((l) => [l.id, fmtQty(l.left)])));
  const [date, setDate] = useState(() => todayIn());
  const [err, setErr] = useState<string | null>(null);
  const chosen = lines.map((l) => ({ ...l, q: parseAmount(qty[l.id] ?? '') })).filter((l) => Number.isFinite(l.q) && l.q > 0);
  const anyLeft = lines.some((l) => l.left > 0);
  const go = async () => {
    const bad = lines.find((l) => { const q = parseAmount(qty[l.id] ?? '0'); return (qty[l.id] ?? '').trim() !== '' && (!Number.isFinite(q) || q < 0 || q > l.left); });
    if (bad) { setErr(t('rcvBad', { item: iname(d, bad.itemId, ar), n: fmtQty(bad.left) })); return; }
    if (!chosen.length) { setErr(t('rcvNothing')); return; }
    setBusy(true); setErr(null);
    try {
      const drafts = await api<{ id: string }[]>(`/v1/sales/invoice-drafts?orderId=${o.id}`).catch(() => [] as { id: string }[]);
      const draftId = Array.isArray(drafts) && drafts[0]?.id ? drafts[0].id : null;
      const saved = await api<{ id: string }>('/v1/sales/invoice-drafts', { method: 'POST', body: JSON.stringify({ draftId, orderId: o.id, invoiceDate: date, lines: chosen.map((l) => ({ orderLineId: l.id, qty: l.q })) }) });
      const made = await api<{ id?: string; number?: string }>(`/v1/sales/invoice-drafts/${draftId ?? saved.id}/issue`, { method: 'POST' });
      reloadLiveSales(); reloadMoney();
      setBusy(false);
      done({ text: made?.number ? t('invDone', { n: made.number }) : t('invDoneNoNo'), id: made?.id });
    } catch (e) { setErr(fail(t, e)); setBusy(false); }
  };
  return (
    <Shell t={t} title={t('invTitle', { n: o.number })} icon="file" err={err} go={anyLeft ? () => void go() : null} goLabel={t('invIssue')} busy={busy} close={close}>
      {anyLeft ? <>
        <p className="bx-small">{t('invSay')}</p>
        <label className="bx-f"><span>{t('invDate')}</span><input type="date" value={date} max={todayIn()} onChange={(e) => setDate(e.target.value)} required /></label>
        <table className="bx-table bx-mt"><thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('left')}</th><th scope="col" className="bx-num">{t('qty')}</th></tr></thead>
          <tbody>{lines.map((l) => <tr key={l.id}><td>{iname(d, l.itemId, ar)}</td><td className="bx-num">{fmtQty(l.left)}</td><td className="bx-num"><input className="bx-cell-in bx-num" inputMode="decimal" aria-label={t('qty')} value={qty[l.id] ?? ''} disabled={l.left <= 0} onChange={(e) => setQty({ ...qty, [l.id]: e.target.value })} /></td></tr>)}</tbody>
        </table>
      </> : <p>{t('invNothing')}</p>}
    </Shell>
  );
}

const METHODS = ['bank', 'cash', 'card', 'cheque', 'other'] as const;
const lastBox = (m: string) => { try { return localStorage.getItem(`erp.treasury.last.${m}`) ?? ''; } catch { return ''; } };
const rememberBox = (m: string, id: string) => { try { localStorage.setItem(`erp.treasury.last.${m}`, id); } catch { /* storage blocked */ } };

/** Record payment (a customer invoice) or Pay (a supplier bill or expense). */
function PayForm({ x, busy, setBusy, close, done }: FormP & { x: Extract<Dlg, { kind: 'pay' }> }) {
  const { t } = useW(AW);
  const session = useContext(SessionContext)?.session;
  const treasuryOn = !!session?.modules.includes('treasury');
  const cur = x.currency || session?.org?.defaultCurrency || 'EGP';
  useLiveMoney();
  const [wht, setWht] = useState(0);
  const [method, setMethod] = useState<string>('bank');
  const [box, setBox] = useState(() => lastBox('bank'));
  const [amount, setAmount] = useState((x.leftMinor / 100).toFixed(2));
  const [paidOn, setPaidOn] = useState(() => todayIn());
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (x.target !== 's') return;
    let live = true;
    api<{ whtMinor: number; paidWhtMinor: number }>(`/v1/purchasing/supplier-invoices/${x.id}/wht`).then((w) => {
      if (!live || !w) return;
      const left = Math.max((Number(w.whtMinor) || 0) - (Number(w.paidWhtMinor) || 0), 0);
      setWht(left); setAmount((Math.max(x.leftMinor - left, 0) / 100).toFixed(2));
    }, () => undefined);
    return () => { live = false; };
  }, [x.id, x.target, x.leftMinor]);
  const cashLeft = Math.max(x.leftMinor - wht, 0);
  const needsBox = treasuryOn && (method === 'cash' || method === 'bank');
  const boxes = moneyState().treasury.filter((b) => b.active && b.kind === method && (!cur || b.currency === cur));
  const go = async () => {
    const a = toMinor(amount);
    if (!(a > 0) || a > cashLeft || !Number.isFinite(parseAmount(amount))) { setErr(t('badAmount', { max: money(cashLeft, cur) })); return; }
    if (needsBox && !boxes.some((b) => b.id === box)) { setErr(boxes.length ? t('chooseBox') : t('noBox')); return; }
    setBusy(true); setErr(null);
    try {
      const made = await api<{ number?: string }>('/v1/finance/payments', { method: 'POST', body: JSON.stringify({
        direction: x.dir, amountMinor: a, paidOn, method, note,
        customerInvoiceId: x.target === 'c' ? x.id : undefined, supplierInvoiceId: x.target === 's' ? x.id : undefined, expenseId: x.target === 'e' ? x.id : undefined,
        treasuryAccountId: needsBox ? box : undefined,
      }) });
      if (needsBox) rememberBox(method, box);
      reloadLiveSales(); reloadMoney();
      setBusy(false);
      done({ text: t('payDone', { n: made?.number ?? '' }) });
    } catch (e) { setErr(fail(t, e)); setBusy(false); }
  };
  return (
    <Shell t={t} title={t(x.dir === 'in' ? 'payInTitle' : 'payOutTitle', { n: x.number })} icon="wallet" err={err} go={() => void go()} goLabel={t('payRecord')} busy={busy} close={close}>
      <p className="bx-small">{t('payLeft', { amount: money(x.leftMinor, cur) })}</p>
      {wht > 0 ? <p className="bx-small bx-muted">{t('payWht', { amount: money(wht, cur), cash: money(cashLeft, cur) })}</p> : null}
      <div className="bx-form-grid">
        <label className="bx-f"><span>{t('amount')}</span><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <label className="bx-f"><span>{t('date')}</span><input type="date" value={paidOn} max={todayIn()} onChange={(e) => setPaidOn(e.target.value)} required /></label>
        <label className="bx-f"><span>{t('method')}</span><select value={method} onChange={(e) => { setMethod(e.target.value); setBox(lastBox(e.target.value)); }}>{METHODS.map((k) => <option key={k} value={k}>{t(`m_${k}` as keyof typeof AW)}</option>)}</select></label>
        {needsBox ? <label className="bx-f"><span>{t(x.dir === 'in' ? 'paidInto' : 'paidFrom')}</span><select value={box} onChange={(e) => setBox(e.target.value)}><option value="">{t('choose')}</option>{boxes.map((b) => <option key={b.id} value={b.id}>{b.code} · {b.name}</option>)}</select>{boxes.length ? null : <small className="bx-bad">{t('noBox')}</small>}</label> : null}
        <label className="bx-f"><span>{t('note')}</span><input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /></label>
      </div>
    </Shell>
  );
}

/** Receive goods: what actually arrived on each open line of a purchase order. */
function ReceiveForm({ d, po, busy, setBusy, close, done }: FormP & { po: PO }) {
  const { t, ar } = useW(AW);
  const open = (po.lines as PoLine[]).filter((l) => l.lineId).map((l) => ({ lineId: l.lineId!, itemId: l.itemId, left: Math.max(0, l.qty - (Number(l.receivedQty) || 0)) })).filter((l) => l.left > 0);
  const [qty, setQty] = useState<Record<string, string>>(() => Object.fromEntries(open.map((l) => [l.lineId, fmtQty(l.left)])));
  const [rest, setRest] = useState<'' | 'yes' | 'no'>('');
  const [dn, setDn] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const parsed = open.map((l) => { const s = qty[l.lineId] ?? ''; return { l, q: s.trim() === '' ? 0 : parseAmount(s) }; });
  const short = parsed.some((p) => p.q < p.l.left);
  const total = parsed.reduce((s, p) => s + (Number.isFinite(p.q) ? p.q : 0), 0);
  const go = async () => {
    const bad = parsed.find((p) => !Number.isFinite(p.q) || p.q < 0 || p.q > p.l.left);
    if (bad) { setErr(t('rcvBad', { item: iname(d, bad.l.itemId, ar), n: fmtQty(bad.l.left) })); return; }
    if (total === 0 && rest !== 'no') { setErr(t('rcvNothing')); return; }
    if (short && !rest) { setErr(t('rcvSayRest')); return; }
    setBusy(true); setErr(null);
    try {
      await api(`/v1/purchasing/orders/${po.id}/receive`, { method: 'POST', body: JSON.stringify({ lines: parsed.map((p) => ({ lineId: p.l.lineId, qty: p.q })), restComing: short ? rest === 'yes' : false, deliveryNote: total > 0 ? dn.trim() : '' }) });
      reloadMoney();
      setBusy(false);
      done({ text: t(!short ? 'rcvDoneAll' : rest === 'yes' ? 'rcvDoneOpen' : 'rcvDoneClosed', { n: po.number }) });
    } catch (e) { setErr(fail(t, e)); setBusy(false); }
  };
  return (
    <Shell t={t} title={t('rcvTitle', { n: po.number })} icon="truck" err={err} go={open.length ? () => void go() : null} goLabel={t('rcvGo')} busy={busy} close={close}>
      <p className="bx-small">{t('rcvSay')}</p>
      <p className="bx-small bx-muted">{t('warehouse')}: {warehouseName(d, po.warehouseId ?? '')}</p>
      <table className="bx-table"><thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('left')}</th><th scope="col" className="bx-num">{t('qty')}</th></tr></thead>
        <tbody>{open.map((l) => <tr key={l.lineId}><td>{iname(d, l.itemId, ar)}</td><td className="bx-num">{fmtQty(l.left)}</td><td className="bx-num"><input className="bx-cell-in bx-num" inputMode="decimal" aria-label={t('qty')} value={qty[l.lineId] ?? ''} onChange={(e) => setQty({ ...qty, [l.lineId]: e.target.value })} /></td></tr>)}</tbody>
      </table>
      <div className="bx-form-grid bx-mt">
        {short ? <label className="bx-f"><span>{t('rcvRest')}</span><select value={rest} onChange={(e) => setRest(e.target.value as '' | 'yes' | 'no')}><option value="">{t('choose')}</option><option value="yes">{t('rcvRestYes')}</option><option value="no">{t('rcvRestNo')}</option></select></label> : null}
        <label className="bx-f"><span>{t('rcvNote')}</span><input value={dn} maxLength={60} onChange={(e) => setDn(e.target.value)} /></label>
      </div>
    </Shell>
  );
}

type Summary = { orderId: string; number: string; supplierId: string; lines: { orderLineId: string; itemId: string; receivedQty: number; billedQty: number; unitCostMinor: number }[] };
/** Record the supplier's bill for what was received on a purchase order and not billed yet. */
function BillForm({ d, po, busy, setBusy, close, done }: FormP & { po: PO }) {
  const { t, ar } = useW(AW);
  const [sum, setSum] = useState<Summary | null | undefined>(undefined);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [no, setNo] = useState('');
  const [date, setDate] = useState(() => todayIn());
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    api<Summary[]>('/v1/purchasing/billing-summary').then((xs) => {
      if (!live) return;
      const s = (Array.isArray(xs) ? xs : []).find((x) => x.orderId === po.id) ?? null;
      setSum(s);
      if (s) setQty(Object.fromEntries(s.lines.map((l) => [l.orderLineId, fmtQty(Math.max(0, l.receivedQty - l.billedQty))])));
    }, (e) => { if (live) { setSum(null); setErr(fail(t, e)); } });
    return () => { live = false; };
    // biome-ignore lint/correctness/useExhaustiveDependencies: loads once per order
  }, [po.id]);
  const lines = (sum?.lines ?? []).map((l) => ({ ...l, left: Math.round(Math.max(0, l.receivedQty - l.billedQty) * 1000) / 1000 }));
  const anyLeft = lines.some((l) => l.left > 0);
  const go = async () => {
    if (!sum) return;
    if (!no.trim()) { setErr(t('billNeedNo')); return; }
    const parsed = lines.map((l) => ({ l, q: (qty[l.orderLineId] ?? '').trim() === '' ? 0 : parseAmount(qty[l.orderLineId] ?? '') }));
    const bad = parsed.find((p) => !Number.isFinite(p.q) || p.q < 0 || p.q > p.l.left);
    if (bad) { setErr(t('rcvBad', { item: iname(d, bad.l.itemId, ar), n: fmtQty(bad.l.left) })); return; }
    const chosen = parsed.filter((p) => p.q > 0);
    if (!chosen.length) { setErr(t('rcvNothing')); return; }
    setBusy(true); setErr(null);
    try {
      const made = await api<{ id?: string; number?: string }>('/v1/purchasing/supplier-invoices', { method: 'POST', body: JSON.stringify({ supplierId: sum.supplierId, orderId: po.id, number: no.trim(), invoiceDate: date, lines: chosen.map((p) => ({ orderLineId: p.l.orderLineId, qty: p.q })) }) });
      reloadMoney();
      setBusy(false);
      done({ text: t('billDone', { n: made?.number ?? no.trim() }), id: made?.id });
    } catch (e) { setErr(fail(t, e)); setBusy(false); }
  };
  return (
    <Shell t={t} title={t('billTitle', { n: po.number })} icon="file" err={err} go={sum && anyLeft ? () => void go() : null} goLabel={t('billGo')} busy={busy} close={close}>
      {sum === undefined ? <p className="bx-muted">{t('loading')}</p> : !sum || !anyLeft ? (err ? null : <p>{t('billNothing')}</p>) : <>
        <div className="bx-form-grid">
          <label className="bx-f"><span>{t('billNo')}</span><input value={no} maxLength={60} onChange={(e) => setNo(e.target.value)} required /></label>
          <label className="bx-f"><span>{t('billDate')}</span><input type="date" value={date} max={todayIn()} onChange={(e) => setDate(e.target.value)} required /></label>
        </div>
        <table className="bx-table bx-mt"><thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('left')}</th><th scope="col" className="bx-num">{t('qty')}</th></tr></thead>
          <tbody>{lines.map((l) => <tr key={l.orderLineId}><td>{iname(d, l.itemId, ar)}</td><td className="bx-num">{fmtQty(l.left)}</td><td className="bx-num"><input className="bx-cell-in bx-num" inputMode="decimal" aria-label={t('qty')} value={qty[l.orderLineId] ?? ''} disabled={l.left <= 0} onChange={(e) => setQty({ ...qty, [l.orderLineId]: e.target.value })} /></td></tr>)}</tbody>
        </table>
      </>}
    </Shell>
  );
}

/** Ask for stock: a new outgoing stock request (an owner or admin approves it). */
function AskForm({ d, busy, setBusy, close, done }: FormP) {
  const { t, ar } = useW(AW);
  const session = useContext(SessionContext)?.session;
  const key = `erp.request.warehouse.${session?.org?.id ?? ''}`;
  const [wh, setWh] = useState(() => { let w = ''; try { w = localStorage.getItem(key) ?? ''; } catch { /* blocked */ } return d.warehouses.some((x) => x.id === w) ? w : d.warehouses[0]?.id ?? ''; });
  const [reason, setReason] = useState('');
  const [lines, setLines] = useState<{ itemId: string; qty: string }[]>([{ itemId: '', qty: '1' }]);
  const [err, setErr] = useState<string | null>(null);
  const free = (itemId: string) => d.stock.filter((s) => s.itemId === itemId && s.warehouseId === wh).reduce((n, s) => n + s.available, 0);
  const go = async () => {
    const chosen = lines.filter((l) => l.itemId).map((l) => ({ itemId: l.itemId, qty: parseAmount(l.qty) }));
    if (!wh || !reason.trim() || !chosen.length || chosen.some((l) => !(l.qty > 0))) { setErr(t('askNeed')); return; }
    setBusy(true); setErr(null);
    try {
      const r = await api<{ id?: string; number?: string }>('/v1/inventory/requests', { method: 'POST', body: JSON.stringify({ warehouseId: wh, reason, lines: chosen }) });
      try { localStorage.setItem(key, wh); } catch { /* blocked */ }
      setBusy(false);
      done({ text: t('askDone', { n: r?.number ?? '' }), id: r?.id });
    } catch (e) { setErr(fail(t, e)); setBusy(false); }
  };
  return (
    <Shell t={t} title={t('askTitle')} icon="box" err={err} go={() => void go()} goLabel={t('askGo')} busy={busy} close={close}>
      <p className="bx-small">{t('askSay')}</p>
      <div className="bx-form-grid">
        <label className="bx-f"><span>{t('warehouse')}</span><select value={wh} onChange={(e) => setWh(e.target.value)}>{d.warehouses.map((w) => <option key={w.id} value={w.id}>{warehouseName(d, w.id)}</option>)}</select></label>
        <label className="bx-f"><span>{t('reason')}</span><input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} required /></label>
      </div>
      <table className="bx-table bx-mt"><thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col"><span className="bx-sr">{t('removeLine')}</span></th></tr></thead>
        <tbody>{lines.map((l, i) => (
          <tr key={i}>
            <td><select className="bx-cell-in" aria-label={t('item')} value={l.itemId} onChange={(e) => setLines(lines.map((x, k) => (k === i ? { ...x, itemId: e.target.value } : x)))}><option value="">{t('chooseItem')}</option>{d.items.map((it) => <option key={it.id} value={it.id}>{iname(d, it.id, ar)} ({t('freeHere', { n: fmtQty(free(it.id)) })})</option>)}</select></td>
            <td className="bx-num"><input className="bx-cell-in bx-num" inputMode="decimal" aria-label={t('qty')} value={l.qty} onChange={(e) => setLines(lines.map((x, k) => (k === i ? { ...x, qty: e.target.value } : x)))} /></td>
            <td><button type="button" className="bx-icon-btn" disabled={lines.length === 1} aria-label={t('removeLine')} onClick={() => setLines(lines.filter((_, k) => k !== i))}><Icon name="x" size={16} /></button></td>
          </tr>
        ))}</tbody>
      </table>
      <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setLines([...lines, { itemId: '', qty: '1' }])}><Icon name="plus" size={16} />{t('addLine')}</button>
    </Shell>
  );
}

/** The issued invoice of an order (real data), when everything on it is invoiced: the order page then opens it instead. */
export function invoiceOfOrder(o: Order): { id: string; number: string } | null {
  if (SAMPLE) return null;
  const mine = (liveSales().invoices ?? []).filter((i) => i.orderId === o.id && i.status === 'issued');
  if (!mine.length) return null;
  const invoiced = new Map<string, number>();
  for (const i of mine) for (const l of i.lines) if (l.orderLineId) invoiced.set(l.orderLineId, (invoiced.get(l.orderLineId) ?? 0) + l.qty);
  const full = (o.lines as OrderLine[]).every((l) => !l.id || (invoiced.get(l.id) ?? 0) >= l.qty);
  return full ? { id: mine[0]!.id, number: mine[0]!.number } : null;
}

/** Real data: where each "coming next" step of the new screens goes instead (never a dead end). A step built here opens its dialog
 *  (Ask for stock); the others open the old page, which shows inside the new frame on the live site. The sample build keeps
 *  /bx/soon/*. Shared, so the "coming next" page itself can send people on too. */
export const SOON_OLD: Record<string, string> = {
  recordPayment: '/finance/payments', newPurchaseOrder: '/bx/buy/orders/new', newRequest: '/bx/stock/requests?do=ask', askStock: '/bx/stock/requests?do=ask',
  newTransfer: '/inventory/transfers/new', transfers: '/inventory/transfers/new', counts: '/inventory/count', customers: '/sales/customers',
  newSupplier: '/purchasing/suppliers', suppliers: '/purchasing/suppliers', items: '/inventory/stock', newItem: '/inventory/stock',
  newJournal: '/accounting/journals/new', reconcile: '/treasury', statement: '/finance/statements', vatReport: '/finance/vat',
  remind: '/sales/customers', priceList: '/sales/prices', eInvoice: '/settings/einvoicing', export: '/reports', sendEmail: '/reports',
  buildReport: '/reports/new', settings: '/settings',
};
/** A /bx/soon/* target on real data becomes its real step or old page; anything else (and the sample build) is unchanged. */
export const liveTo = (to: string) => {
  if (SAMPLE) return to;
  const k = /^\/bx\/soon\/([a-zA-Z]+)/.exec(to)?.[1];
  return k && SOON_OLD[k] ? SOON_OLD[k] : to;
};
