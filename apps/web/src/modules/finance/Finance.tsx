import { DateInput } from '../../components/DateInput';
import { useEffect, useState } from 'react';
import { formatDay } from '../../lib/format';
import { Loading } from '../../components/Loading';
import { FIELD_MAX, formatMoney, hasPermission, type TreasuryAccount, type VatSettings } from '@erp/shared';
import { PurchaseVatFields, emptyPurchaseVat, purchaseVatOk, purchaseVatPayload, type PurchaseVat } from './PurchaseVatFields';
import { AmountField, TextField, fieldOk } from '../../components/Fields';
import { ClickRow } from '../../components/ClickRow';
import { FormToggle } from '../../components/FormToggle';
import { Button } from '../../components/ui/button';
import { ErrorToast } from '../../components/Toast';
import { api } from '../../lib/api';
import { Link } from '../../lib/router';
import { useLoad } from '../../lib/useLoad';
import { usePaged } from '../../lib/usePaged';
import { useDateGuard } from '../../lib/dateGuard';
import { ListView, type Column } from '../../components/views/ListView';
import { useSession } from '../../session';
import { todayIn } from '../../lib/dates';
import { Pill, toMinor } from '../trade/common';

import { tr, trf } from '../../lib/i18n';
// Expenses and payments (sql/024). Owner and admin only. Amounts are typed in normal units ("18.50") and stored as minor units.

type Category = { id: string; name: string };
type Expense = { id: string; number: string; date: string; categoryId: string; supplierId: string | null; amountMinor: number; currency: string; note: string | null; status: 'recorded' | 'void' };
// amountMinor is what the payment settles; whtMinor the withholding tax in it (sql/131), so the cash is amountMinor - whtMinor.
type Payment = { id: string; number: string; direction: 'in' | 'out'; amountMinor: number; whtMinor?: number; whtCertificate?: string | null; currency: string; paidOn: string; method: string; customerInvoiceId: string | null; supplierInvoiceId: string | null; expenseId: string | null; targetNumber: string | null; note: string | null; status: 'recorded' | 'void' };
/** An invoice or expense with money still outstanding (GET /v1/finance/open-items). */
type OpenItem = { value: string; kind: 'customer_invoice' | 'supplier_invoice' | 'expense'; id: string; number: string; partyId: string | null; currency: string; totalMinor: number; paidMinor: number; leftMinor: number; dueDate?: string; daysOverdue?: number; detail?: string };
type Named = { id: string; name: string };
/** A supplier bill's withholding tax (GET /v1/purchasing/supplier-invoices/:id/wht, sql/131). */
type BillWht = { whtMinor: number; paidWhtMinor: number; rate: number | null; label: string | null; baseMinor: number };

const today = () => todayIn();   // company time zone (decision D11)
// Live updates (lib/liveChanges.ts): the kinds of record that change these lists.
const LIVE_EXPENSES = ['finance_expense', 'finance_payment'] as const;
const LIVE_OPEN_ITEMS = ['finance_payment', 'finance_expense', 'sales_invoice', 'sales_note', 'supplier_invoice', 'supplier_note'] as const;
/** The cash box or bank account this browser last used for a payment method (a convenience only; the database checks the choice). */
const lastBox = (method: string) => {
  try {
    return localStorage.getItem(`erp.treasury.last.${method}`) ?? '';
  } catch {
    return '';
  }
};
const rememberBox = (method: string, id: string) => {
  try {
    localStorage.setItem(`erp.treasury.last.${method}`, id);
  } catch {
    // storage blocked: the picker just starts empty next time
  }
};
const money = (amountMinor: number, currency: string) => formatMoney({ amountMinor, currency });
const METHODS = ['cash', 'bank', 'card', 'cheque', 'other'];

function useNotice() {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function run(work: () => Promise<string>, after: () => void) {
    setBusy(true); setMessage(null);
    try { setMessage({ ok: true, text: await work() }); after(); } catch (e) { setMessage({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  }
  return { message, busy, run, clear: () => setMessage(null) };
}

export function ExpensesPage() {
  const session = useSession();
  const categories = useLoad(() => api<Category[]>('/v1/finance/categories'));
  // Paged and searched on the server (Ben, 25 Nov 2026). Save waits while the date box holds a bad date.
  const [search, setSearch] = useState('');
  const expenses = usePaged<Expense>(`/v1/finance/expenses${search ? `?q=${encodeURIComponent(search)}` : ''}`, 300, undefined, LIVE_EXPENSES);
  const dates = useDateGuard();
  const suppliers = useLoad(() => api<Named[]>('/v1/purchasing/suppliers').catch(() => [] as Named[]));   // purchasing may be off
  const { message, busy, run, clear } = useNotice();
  const [date, setDate] = useState(today());
  const [categoryId, setCategoryId] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  // VAT as printed on the receipt (sql/087); the amount stays the total paid.
  const vat = useLoad(() => api<VatSettings>('/v1/core/org/vat').catch(() => null));
  const [vatIn, setVatIn] = useState<PurchaseVat>(emptyPurchaseVat);
  // "Paid now" (decision D7, 9 Nov 2026): record the payment with the expense. With treasury on, the money comes from a cash box or bank
  // account, starting on the one this person used last; without treasury, from cash or bank.
  const canPay = hasPermission(session.permissions, 'finance.entries.manage');
  const treasuryOn = session.modules.includes('treasury');
  const boxes = useLoad(() => (treasuryOn ? api<TreasuryAccount[]>('/v1/treasury/accounts').catch(() => [] as TreasuryAccount[]) : Promise.resolve([] as TreasuryAccount[])));
  const [paidNow, setPaidNow] = useState(false);
  const [payFrom, setPayFrom] = useState(() => lastBox('expense') || 'cash');

  if (!categories.data || !expenses.data || !suppliers.data) return <section className="page"><Loading error={categories.error ?? expenses.error} /></section>;
  const category = (id: string) => categories.data?.find((c) => c.id === id)?.name ?? '—';
  const supplier = (id: string | null) => (id ? suppliers.data?.find((s) => s.id === id)?.name ?? '—' : '');
  // With treasury on, "Paid from" is a box: start on the remembered one if it still exists, else the first.
  const payBoxes = (boxes.data ?? []).filter((b) => b.active && (b.kind === 'cash' || b.kind === 'bank'));
  const noBox = treasuryOn && !!boxes.data && payBoxes.length === 0;
  const fromValue = treasuryOn && !payBoxes.some((b) => b.id === payFrom) ? (payBoxes[0]?.id ?? '') : payFrom;
  const total = expenses.data.filter((e) => e.status === 'recorded').reduce((n, e) => n + e.amountMinor, 0);
  const currency = expenses.data[0]?.currency ?? session.org?.defaultCurrency ?? 'EGP';

  return (
    <section className="page wide">
      <h1>{tr('Expenses')}</h1>
      <p className="muted">{tr('Operating expenses such as rent, salaries, utilities and transport.')}</p>
      {message?.ok && <p className="notice">{message.text}</p>}
      <ErrorToast message={message && !message.ok ? message.text : null} onClose={clear} />

      <FormToggle label={tr('Record an expense')}>
        <div className="form-row">
          <label>{tr('Date')}<DateInput value={date} onChange={(e) => setDate(e.target.value)} max={todayIn()} onBad={dates.watch('date')} /></label>
          <label>{tr('Category')}
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">{tr('Choose…')}</option>
              {categories.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <AmountField label={tr('Total paid (with VAT)')} above placeholder="0.00" value={amount} onChange={setAmount} />
          <label>{tr('Supplier (optional)')}
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">{tr('None')}</option>
              {suppliers.data.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        </div>
        <TextField label={tr('Note (optional)')} max={FIELD_MAX.notes} value={note} onChange={setNote} />
        <PurchaseVatFields value={vatIn} onChange={setVatIn} vat={vat.data} kind="expense" />
        {canPay ? (
          <div className="form-row">
            <label className="flex items-center gap-2"><input type="checkbox" checked={paidNow} onChange={(e) => setPaidNow(e.target.checked)} />{tr('Paid now')}</label>
            {/* Dead-ends audit, 25 Nov: with Treasury on and no cash box or bank account, the expense saved and its payment failed. */}
            {paidNow && noBox ? (
              <p className="error small">{tr('Add a cash box or bank account in Treasury first.')} <Link to="/treasury">{tr('Treasury')}</Link></p>
            ) : paidNow ? (
              <label>{tr('Paid from')}
                <select value={fromValue} onChange={(e) => setPayFrom(e.target.value)}>
                  {treasuryOn
                    ? payBoxes.map((b) => <option key={b.id} value={b.id}>{b.code} · {b.name}</option>)
                    : (['cash', 'bank'] as const).map((m) => <option key={m} value={m}>{tr(m)}</option>)}
                </select>
              </label>
            ) : null}
          </div>
        ) : null}
        <div className="form-row">
          <Button disabled={busy || dates.blocked || !categoryId || toMinor(amount) <= 0 || !fieldOk.amount(amount, { above: true }) || (paidNow && noBox) || !purchaseVatOk(vatIn)} onClick={() => run(async () => {
            const made = await api<{ id: string; number: string }>('/v1/finance/expenses', { method: 'POST', body: JSON.stringify({ date, categoryId, amountMinor: toMinor(amount), supplierId, note, vat: purchaseVatPayload(vatIn) }) });
            if (!paidNow) return trf('Expense {number} recorded.', { number: made.number });
            // The payment is a second step: if it is refused, the expense stays recorded and unpaid, and the message says so.
            const box = treasuryOn ? payBoxes.find((b) => b.id === fromValue) : undefined;
            const method = box ? box.kind : fromValue === 'bank' ? 'bank' : 'cash';
            try {
              await api('/v1/finance/payments', { method: 'POST', body: JSON.stringify({
                direction: 'out', amountMinor: toMinor(amount), paidOn: date, method, expenseId: made.id, treasuryAccountId: box?.id,
              }) });
            } catch (err) {
              return trf('Expense {number} recorded, but the payment was not: {reason}. Pay it from Payments.', { number: made.number, reason: (err as Error).message });
            }
            rememberBox('expense', fromValue);
            return trf('Expense {number} recorded and paid.', { number: made.number });
          }, () => { setAmount(''); setNote(''); setVatIn(emptyPurchaseVat); expenses.reload(); })}>{busy ? tr('Saving…') : paidNow ? tr('Record expense and payment') : tr('Record expense')}</Button>
          <TextField label={tr('New category')} max={80} placeholder={tr('e.g. Rent')} value={newCategory} onChange={setNewCategory} />
          <Button variant="outline" disabled={busy || !newCategory.trim()} onClick={() => run(async () => {
            await api('/v1/finance/categories', { method: 'POST', body: JSON.stringify({ name: newCategory }) });
            return trf('Category "{name}" added.', { name: newCategory.trim() });
          }, () => { setNewCategory(''); categories.reload(); })}>{tr('Add category')}</Button>
        </div>
      </FormToggle>

      <h2 className="related">{tr('Recorded expenses')} <span className="muted small">{trf('(total of the {n} shown: {amount})', { n: expenses.data.length, amount: money(total, currency) })}</span></h2>
      {/* Paged and searched on the server (Ben, 25 Nov 2026): number, note, supplier or category. */}
      <ListView
        rows={expenses.data}
        columns={[
          { key: 'number', label: tr('No.'), value: (e) => e.number, render: (e) => <Link to={`/finance/expenses/${e.id}`}><code>{e.number}</code></Link> },
          { key: 'date', label: tr('Date'), value: (e) => e.date, render: (e) => <span className="nowrap">{formatDay(e.date, session.org)}</span> },
          { key: 'category', label: tr('Category'), value: (e) => category(e.categoryId) },
          { key: 'supplier', label: tr('Supplier'), value: (e) => supplier(e.supplierId) },
          { key: 'note', label: tr('Note'), value: (e) => e.note ?? '' },
          { key: 'amount', label: tr('Amount'), value: (e) => e.amountMinor / 100, render: (e) => money(e.amountMinor, e.currency), align: 'right' },
          {
            key: 'status',
            label: tr('Status'),
            value: (e) => (e.status === 'void' ? tr('Void') : tr('Recorded')),
            render: (e) => <Pill status={e.status === 'void' ? 'cancelled' : 'received'} label={e.status === 'void' ? tr('Void') : tr('Recorded')} />,
          },
        ] satisfies Column<Expense>[]}
        rowKey={(e) => e.id}
        title={tr('Expenses')}
        empty={tr('No expenses yet.')}
        rowHref={(e) => `/finance/expenses/${e.id}`}
        more={{ hasMore: expenses.hasMore, loading: expenses.loading, onMore: expenses.more, error: expenses.error }}
        onServerSearch={setSearch}
      />
    </section>
  );
}

export function PaymentsPage() {
  const session = useSession();
  // Paged and searched on the server (number or note; Ben, 25 Nov 2026). Save waits while the date box holds a bad date.
  const [search, setSearch] = useState('');
  const payments = usePaged<Payment>(`/v1/finance/payments${search ? `?q=${encodeURIComponent(search)}` : ''}`, 300, undefined, ['finance_payment']);
  const dates = useDateGuard();
  // What can still be paid, with the outstanding balance worked out on the server over ALL payments (audit finding 1). Both
  // directions are loaded once, so switching the direction needs no second request.
  const openIn = useLoad(() => api<OpenItem[]>('/v1/finance/open-items?direction=in'), { live: LIVE_OPEN_ITEMS });
  const openOut = useLoad(() => api<OpenItem[]>('/v1/finance/open-items?direction=out'), { live: LIVE_OPEN_ITEMS });
  const customers = useLoad(() => api<Named[]>('/v1/sales/customers').catch(() => [] as Named[]));   // sales may be off
  const suppliers = useLoad(() => api<Named[]>('/v1/purchasing/suppliers').catch(() => [] as Named[]));   // purchasing may be off
  const { message, busy, run, clear } = useNotice();
  // "Record a payment →" on an invoice or expense page links here with ?for=c:<id> (customer invoice), s:<id> (supplier invoice) or
  // e:<id> (expense): the form opens already pointing at it, with what is still owed as the amount.
  const [preset] = useState(() => { const f = new URLSearchParams(window.location.search).get('for') ?? ''; return /^[cse]:[0-9a-f-]{36}$/i.test(f) ? f : ''; });
  const [direction, setDirection] = useState<'in' | 'out'>(preset.startsWith('c:') || !preset ? 'in' : 'out');
  const [target, setTarget] = useState(preset);
  // For a payment out: pick the supplier first, then one of that supplier's unpaid bills (walkthrough, 10 Nov 2026: "should have the
  // pending invoices not paid"). Empty = every supplier.
  const [supplierId, setSupplierId] = useState('');
  const [formOpen, setFormOpen] = useState(preset !== '');
  const [amount, setAmount] = useState('');
  const [paidOn, setPaidOn] = useState(today());
  const [method, setMethod] = useState('bank');
  const [note, setNote] = useState('');
  // Treasury (sql/051): with treasury on, a cash or bank payment names the cash box or bank account it went through, defaulting to
  // the one this person used last for that method.
  const treasuryOn = session.modules.includes('treasury');
  const treasury = useLoad(() => (treasuryOn ? api<TreasuryAccount[]>('/v1/treasury/accounts').catch(() => [] as TreasuryAccount[]) : Promise.resolve([] as TreasuryAccount[])));
  const [boxId, setBoxId] = useState(() => lastBox('bank'));
  // Withholding tax (sql/131). A supplier bill: the database keeps back its share on each payment; the form shows it and asks only
  // for the cash. A customer receipt: the tax the customer withheld, with its certificate number.
  const [billWht, setBillWht] = useState<BillWht | null>(null);
  const [custWht, setCustWht] = useState('');
  const [certificate, setCertificate] = useState('');
  useEffect(() => {
    setBillWht(null);
    if (!target.startsWith('s:')) return;
    let live = true;
    api<BillWht>(`/v1/purchasing/supplier-invoices/${target.slice(2)}/wht`)
      .then((w) => { if (live) setBillWht(w); })
      .catch(() => undefined);   // before the database update: no withholding tax
    return () => { live = false; };
  }, [target]);
  const whtLeft = billWht ? Math.max(billWht.whtMinor - billWht.paidWhtMinor, 0) : 0;
  useEffect(() => {
    if (!preset || !openIn.data || !openOut.data) return;
    const item = [...openIn.data, ...openOut.data].find((t) => t.value === preset);
    if (item) setAmount(((item.leftMinor - whtLeft) / 100).toFixed(2));
  }, [preset, openIn.data, openOut.data, whtLeft]);

  if (!payments.data || !openIn.data || !openOut.data || !customers.data || !suppliers.data) {
    return <section className="page"><Loading error={payments.error ?? openIn.error ?? openOut.error} /></section>;
  }
  const name = (list: Named[] | null, id: string | null) => (id ? list?.find((x) => x.id === id)?.name ?? '' : '');

  // What can be paid: each open item with what is still outstanding (from the server).
  const due = (t: OpenItem) => (t.dueDate ? trf('due {date}', { date: formatDay(t.dueDate, session.org) }) : '');
  const pool = direction === 'in' ? openIn.data : openOut.data.filter((t) => !supplierId || t.partyId === supplierId);
  const open = pool.map((t) => ({
    value: t.value,
    label: t.kind === 'customer_invoice' ? `${t.number} · ${name(customers.data, t.partyId)}`
      : t.kind === 'supplier_invoice' ? [trf('Purchase invoice {number}', { number: t.number }), name(suppliers.data, t.partyId), due(t)].filter(Boolean).join(' · ')
      // Category, note and supplier, so unpaid expenses can be told apart (decision D7).
      : [trf('Expense {number}', { number: t.number }), t.detail, name(suppliers.data, t.partyId), due(t)].filter(Boolean).join(' · '),
    left: t.leftMinor,
    currency: t.currency,
  }));
  // Suppliers that have something unpaid, for the supplier choice.
  const owedOut = openOut.data;
  const owedSuppliers = (suppliers.data ?? []).filter((s) => owedOut.some((t) => t.partyId === s.id));
  const chosen = open.find((t) => t.value === target);
  const needsBox = treasuryOn && (method === 'cash' || method === 'bank');
  const boxes = (treasury.data ?? []).filter((b) => b.active && b.kind === method && (!chosen || b.currency === chosen.currency));
  const label = (p: Payment) => p.customerInvoiceId ? p.targetNumber ?? tr('Sales invoice')
    : p.supplierInvoiceId ? trf('Purchase invoice {number}', { number: p.targetNumber ?? '' })
    : trf('Expense {number}', { number: p.targetNumber ?? '' });
  const targetPath = (p: Payment) => p.customerInvoiceId ? `/sales/invoices/${p.customerInvoiceId}` : p.supplierInvoiceId ? `/purchasing/invoices/${p.supplierInvoiceId}` : `/finance/expenses/${p.expenseId}`;
  const currency = session.org?.defaultCurrency ?? 'EGP';
  // The cash that can still be paid: what is outstanding, less the withholding tax still to keep back (supplier bill) or the tax the
  // customer withheld (receipt). This payment's share of the bill's tax is worked out as the database does it.
  const custWhtMinor = direction === 'in' && fieldOk.amount(custWht) ? toMinor(custWht) : 0;
  const cashLeft = Math.max((chosen?.left ?? 0) - whtLeft - custWhtMinor, 0);
  const cash = toMinor(amount);
  const whtShare = whtLeft === 0 || cash <= 0 ? 0 : cash >= cashLeft ? whtLeft : Math.min(Math.round((whtLeft * cash) / cashLeft), whtLeft);

  return (
    <section className="page wide">
      <h1>{tr('Payments')}</h1>
      <p className="muted">{tr('Customer receipts, and payments to suppliers and for expenses.')}</p>
      {message?.ok && <p className="notice">{message.text}</p>}
      <ErrorToast message={message && !message.ok ? message.text : null} onClose={clear} />

      <FormToggle label={tr('Record a payment')} open={formOpen} onOpenChange={setFormOpen}>
        <div className="form-row">
          <label>{tr('Payment type')}
            <select value={direction} onChange={(e) => { setDirection(e.target.value as 'in' | 'out'); setTarget(''); setSupplierId(''); }}>
              <option value="in">{tr('Customer receipt')}</option>
              <option value="out">{tr('Payment to supplier or expense')}</option>
            </select>
          </label>
          {direction === 'out' ? (
            <label>{tr('Supplier')}
              <select value={supplierId} onChange={(e) => { setSupplierId(e.target.value); setTarget(''); }}>
                <option value="">{tr('All suppliers')}</option>
                {owedSuppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          ) : null}
          <label>{tr('For')}
            <select value={target} onChange={(e) => { setTarget(e.target.value); setCustWht(''); setCertificate(''); const t = open.find((x) => x.value === e.target.value); if (t) setAmount((t.left / 100).toFixed(2)); }}>
              <option value="">{tr('Choose…')}</option>
              {open.map((t) => <option key={t.value} value={t.value}>{t.label} {tr('· outstanding')} {money(t.left, t.currency)}</option>)}
            </select>
            {/* Dead-ends audit, 25 Nov: only issued, unpaid documents can be paid; with none the list was just "Choose…". */}
            {open.length === 0 && (
              <span className="muted small">
                {direction === 'in' ? tr('Nothing is waiting for payment: only issued sales invoices that are not fully paid show here.') : tr('Nothing is waiting for payment: only recorded supplier bills and expenses that are not fully paid show here.')}
              </span>
            )}
          </label>
          <AmountField label={whtLeft > 0 || custWhtMinor > 0 ? tr('Cash paid') : tr('Amount')} value={amount} onChange={setAmount} />
        </div>
        {whtLeft > 0 && chosen ? (
          <p className="muted small">
            {trf('Withholding tax: {tax} of this bill ({label}) is kept back and paid to the Tax Authority. Cash still to pay: {cash}. This payment keeps back {share}.', {
              tax: money(whtLeft, chosen.currency),
              label: billWht?.label ?? '',
              cash: money(cashLeft, chosen.currency),
              share: money(whtShare, chosen.currency),
            })}
          </p>
        ) : null}
        {direction === 'in' && chosen ? (
          <div className="form-row">
            <AmountField label={tr('Tax withheld by the customer (optional)')} value={custWht} onChange={setCustWht} />
            {custWhtMinor > 0 ? <TextField label={tr('Certificate number')} max={100} value={certificate} onChange={setCertificate} /> : null}
          </div>
        ) : null}
        <div className="form-row">
          <label>{tr('Date')}<DateInput value={paidOn} onChange={(e) => setPaidOn(e.target.value)} max={todayIn()} onBad={dates.watch('paidOn')} /></label>
          <label>{tr('Method')}<select value={method} onChange={(e) => { setMethod(e.target.value); setBoxId(lastBox(e.target.value)); }}>{METHODS.map((m) => <option key={m} value={m}>{tr(m)}</option>)}</select></label>
          {needsBox ? (
            <label>{direction === 'in' ? tr('Paid into') : tr('Paid from')}
              <select value={boxId} onChange={(e) => setBoxId(e.target.value)}>
                <option value="">{tr('Choose…')}</option>
                {boxes.map((b) => <option key={b.id} value={b.id}>{b.code} · {b.name}</option>)}
              </select>
              {boxes.length === 0 && <span className="muted small">{tr('No active cash box or bank account for this method and currency.')} <Link to="/treasury">{tr('Treasury')}</Link></span>}
            </label>
          ) : null}
          <TextField label={tr('Note (optional)')} max={FIELD_MAX.notes} value={note} onChange={setNote} />
        </div>
        <div><Button disabled={busy || dates.blocked || !chosen || !fieldOk.amount(amount) || !fieldOk.amount(custWht) || (toMinor(amount) <= 0 && custWhtMinor <= 0) || toMinor(amount) > cashLeft || (custWhtMinor > 0 && !certificate.trim()) || (needsBox && toMinor(amount) > 0 && !boxes.some((b) => b.id === boxId))} onClick={() => run(async () => {
          const [kind, id] = target.split(':');
          const made = await api<{ number: string }>('/v1/finance/payments', { method: 'POST', body: JSON.stringify({
            direction, amountMinor: toMinor(amount), paidOn, method, note,
            ...(custWhtMinor > 0 ? { whtMinor: custWhtMinor, whtCertificate: certificate.trim() } : {}),
            customerInvoiceId: kind === 'c' ? id : undefined, supplierInvoiceId: kind === 's' ? id : undefined, expenseId: kind === 'e' ? id : undefined,
            treasuryAccountId: needsBox ? boxId : undefined,
          }) });
          if (needsBox) rememberBox(method, boxId);
          return trf('Payment {number} recorded.', { number: made.number });
        }, () => { setTarget(''); setAmount(''); setNote(''); setCustWht(''); setCertificate(''); payments.reload(); openIn.reload(); openOut.reload(); })}>{busy ? tr('Saving…') : tr('Record payment')}</Button>
        {chosen && toMinor(amount) > cashLeft && <span className="error small"> {trf('Exceeds the outstanding balance of {amount}.', { amount: money(cashLeft, chosen.currency) })}</span>}</div>
      </FormToggle>

      <h2 className="related">{tr('Payments')}</h2>
      {/* Paged and searched on the server (Ben, 25 Nov 2026): the payment number or its note. */}
      <ListView
        rows={payments.data}
        columns={[
          { key: 'number', label: tr('No.'), value: (p) => p.number, render: (p) => <Link to={`/finance/payments/${p.id}`}><code>{p.number}</code></Link> },
          { key: 'date', label: tr('Date'), value: (p) => p.paidOn, render: (p) => <span className="nowrap">{formatDay(p.paidOn, session.org)}</span> },
          {
            key: 'direction',
            label: tr('Payment type'),
            value: (p) => (p.direction === 'in' ? tr('Received') : tr('Paid')),
            render: (p) => <Pill status={p.direction === 'in' ? 'received' : 'ordered'} label={p.direction === 'in' ? tr('Received') : tr('Paid')} />,
          },
          { key: 'for', label: tr('For'), value: (p) => label(p), render: (p) => <Link to={targetPath(p)}>{label(p)}</Link> },
          { key: 'method', label: tr('Method'), value: (p) => tr(p.method) },
          {
            key: 'amount',
            label: tr('Amount'),
            value: (p) => p.amountMinor / 100,
            render: (p) => (
              <>
                {money(p.amountMinor, p.currency || currency)}
                {p.whtMinor ? <div className="muted small">{trf('incl. {tax} withholding tax', { tax: money(p.whtMinor, p.currency || currency) })}</div> : null}
              </>
            ),
            align: 'right',
          },
          {
            key: 'status',
            label: tr('Status'),
            value: (p) => (p.status === 'void' ? tr('Void') : tr('Recorded')),
            render: (p) => <Pill status={p.status === 'void' ? 'cancelled' : 'received'} label={p.status === 'void' ? tr('Void') : tr('Recorded')} />,
          },
        ] satisfies Column<Payment>[]}
        rowKey={(p) => p.id}
        title={tr('Payments')}
        empty={tr('No payments yet.')}
        rowHref={(p) => `/finance/payments/${p.id}`}
        more={{ hasMore: payments.hasMore, loading: payments.loading, onMore: payments.more, error: payments.error }}
        onServerSearch={setSearch}
      />
    </section>
  );
}
