import { useState, type FormEvent } from 'react';
import { Attachments } from '../../components/Attachments';
import { ChangedNotice } from '../../components/ChangedNotice';
import { AmountField, TextField } from '../../components/Fields';
import { Notes } from '../../components/Notes';
import { parseAmount } from '../../lib/numbers';
import { RecordHistory } from '../../components/RecordHistory';
import { Button } from '../../components/ui/button';
import { Loading } from '../../components/Loading';
import { formatMoney, hasPermission } from '@erp/shared';
import { ListView, type Column } from '../../components/views/ListView';
import { api } from '../../lib/api';
import { demoMode } from '../../lib/demo';
import type { Party, PurchaseOrder } from '../../lib/demoTrade';
import { formatDateTime } from '../../lib/format';
import { todayIn } from '../../lib/dates';
import { BackLink, Link, navigate, useParam } from '../../lib/router';
import { failed, useLoad } from '../../lib/useLoad';
import { usePaged } from '../../lib/usePaged';
import { useSession } from '../../session';
import { NewOrderForm, PartyList, Pill, useCatalog } from '../trade/common';
import { TheirCodeCell, TheirCodeHeader, codesFor, usePartyCodes } from '../inventory/PartyCodes';
import { ConfirmButton } from '../../components/FormToggle';
import { OrderApproval, OrderApprovalSetting, OrderConfirmation } from './OrderApproval';

import { tr, trf } from '../../lib/i18n';
import { unitText } from '../../lib/lineUnits';
// The demo and real module use the same response shape; the real receipt posts to the inventory ledger.

const money = (minor: number, currency = 'EGP') => formatMoney({ amountMinor: minor, currency });
// Live updates (lib/liveChanges.ts): an order changes when it is approved, confirmed, received or billed.
const LIVE_PURCHASE_ORDERS = ['purchase_order', 'supplier_invoice'] as const;
const STATUS: Record<PurchaseOrder['status'], string> = { ordered: 'Awaiting receipt', received: 'Received', cancelled: 'Cancelled' };
/** The order's state in words: waiting for approval and rejected (sql/069) come before the receipt states. */
/** An open order whose promised date (sql/073) is before today, in the company's own calendar. */
export const isLate = (o: PurchaseOrder, today: string = todayIn()) => o.status === 'ordered' && Boolean(o.promisedDate) && (o.promisedDate as string) < today;
const statusLabel = (o: PurchaseOrder, today: string = todayIn()) =>
  o.approval === 'pending'
    ? 'Waiting for approval'
    : o.approval === 'rejected'
      ? 'Rejected'
      : isLate(o, today)
        ? 'Late'
        : o.partlyReceived
          ? 'Partly received'
          : STATUS[o.status];
const statusPill = (o: PurchaseOrder, today: string = todayIn()) => (
  <Pill status={o.approval === 'pending' ? 'submitted' : o.approval === 'rejected' || isLate(o, today) ? 'rejected' : o.status} label={tr(statusLabel(o, today))} />
);

export function Suppliers() {
  return <PartyList title={tr('Suppliers')} endpoint="/v1/purchasing/suppliers" noun="supplier" addPermission="purchasing.suppliers.manage" detailed />;
}

export function PurchaseOrders() {
  const cat = useCatalog();
  const orders = usePaged<PurchaseOrder>('/v1/purchasing/orders', 200, undefined, LIVE_PURCHASE_ORDERS);
  const suppliers = useLoad(() => api<Party[]>('/v1/purchasing/suppliers'));
  const session = useSession();
  const supplier = (id: string) => suppliers.data?.find((s) => s.id === id)?.name ?? id;

  const columns: Column<PurchaseOrder>[] = [
    { key: 'number', label: tr('Order'), value: (o) => o.number, render: (o) => <Link to={`/purchasing/orders/${o.id}`}><code>{o.number}</code></Link> },
    { key: 'supplier', label: tr('Supplier'), value: (o) => supplier(o.supplierId) },
    { key: 'wh', label: tr('Deliver to'), value: (o) => cat.warehouseName(o.warehouseId) },
    { key: 'status', label: tr('Status'), value: (o) => statusLabel(o), render: (o) => statusPill(o) },
    { key: 'total', label: tr('Total'), value: (o) => o.totalMinor, align: 'right', render: (o) => money(o.totalMinor, o.currency) },
    { key: 'when', label: tr('Ordered'), value: (o) => o.createdAt, render: (o) => <span className="nowrap">{formatDateTime(o.createdAt, session.org)}</span> },
  ];

  return (
    <section className="page">
      <h1>{tr('Purchase orders')}</h1>
      <p className="muted">{tr('Orders to suppliers. Stock goes up when you receive the goods.')}</p>
      {orders.data && suppliers.data && cat.ready ? (
        <ListView
          title={tr('Purchase orders')}
          rows={orders.data}
          more={{ hasMore: orders.hasMore, loading: orders.loading, onMore: orders.more, error: orders.error }}
          columns={columns}
          rowKey={(o) => o.id}
          rowHref={(o) => `/purchasing/orders/${o.id}`}
          empty={tr('No purchase orders yet.')}
          toolbar={hasPermission(session.permissions, 'purchasing.orders.create') ? <Button type="submit" onClick={() => navigate('/purchasing/orders/new')}>{tr('New purchase order')}</Button> : undefined}
        />
      ) : (
        <Loading {...failed(orders, suppliers, cat.items, cat.warehouses)} />
      )}
      {hasPermission(session.permissions, 'purchasing.orders.manage') && <OrderApprovalSetting currency={session.org?.defaultCurrency ?? 'EGP'} />}
    </section>
  );
}

/** Each item's last cost from this supplier (sql/097), suggested on a new order. */
const supplierCosts = (supplierId: string, itemIds: string[]) =>
  api<{ itemId: string; lastCostMinor: number }[]>(`/v1/purchasing/supplier-prices?supplierId=${supplierId}`).then((rows) =>
    Object.fromEntries(rows.filter((r) => itemIds.includes(r.itemId)).map((r) => [r.itemId, r.lastCostMinor])),
  );

export function NewPurchaseOrder() {
  return (
    <NewOrderForm
      title={tr('New purchase order')}
      intro={tr('Stock is updated only when goods are received against the order.')}
      partyLabel="Supplier"
      partyEndpoint="/v1/purchasing/suppliers"
      orderEndpoint="/v1/purchasing/orders"
      partyField="supplierId"
      priceField="unitCostMinor"
      priceLabel={tr('Unit cost')}
      backTo="/purchasing/orders"
      backLabel={tr('Purchase orders')}
      submitLabel={tr('Place order')}
      partyAddPermission="purchasing.suppliers.manage"
      priceLookup={demoMode ? undefined : supplierCosts}
    />
  );
}

/** Decision D3 (sql/064): enter what actually arrived on each line. When less than ordered arrived, ask "Is the rest still coming?":
 *  yes keeps the order open (Partly received), no closes it short. Blank or 0 on a line means none of it came this time. */
function ReceiveForm({ order, itemName, onDone, onCancel }: {
  order: PurchaseOrder;
  itemName: (id: string) => string;
  onDone: (text: string) => void;
  onCancel: () => void;
}) {
  const open = order.lines.filter((l) => l.lineId && l.qty - (l.receivedQty ?? 0) > 0);
  const left = (l: PurchaseOrder['lines'][number]) => l.qty - (l.receivedQty ?? 0);
  const [qtys, setQtys] = useState<Record<string, string>>(() => Object.fromEntries(open.map((l) => [l.lineId as string, String(left(l))])));
  const [restComing, setRestComing] = useState<'' | 'yes' | 'no'>('');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const parsed = open.map((l) => {
    const text = qtys[l.lineId as string] ?? '';
    return { line: l, qty: text.trim() === '' ? 0 : parseAmount(text) };
  });
  const bad = parsed.find((p) => !Number.isFinite(p.qty) || p.qty < 0 || p.qty > left(p.line));
  const total = parsed.reduce((a, p) => a + (Number.isFinite(p.qty) ? p.qty : 0), 0);
  const short = parsed.some((p) => p.qty < left(p.line));
  // Closing an order that is already partly received is allowed with nothing arriving now; a fresh order with nothing is a cancellation.
  const nothing = total === 0 && !(order.partlyReceived && restComing === 'no');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (bad) return setError(trf('Check the quantity for {item}: from 0 up to {n}.', { item: itemName(bad.line.itemId), n: left(bad.line) }));
    if (short && !restComing) return setError(tr('Say whether the rest is still coming.'));
    setBusy(true);
    try {
      await api(`/v1/purchasing/orders/${order.id}/receive`, {
        method: 'POST',
        body: JSON.stringify({
          lines: parsed.map((p) => ({ lineId: p.line.lineId, qty: p.qty })),
          restComing: short ? restComing === 'yes' : false,
          deliveryNote: total > 0 ? deliveryNote.trim() : '',
        }),
      });
      onDone(
        !short
          ? tr('Goods received. The quantities were added to stock and the ledger.')
          : restComing === 'yes'
            ? tr('Received what arrived. The order stays open for the rest.')
            : tr('Received what arrived. The order is closed; the rest will not come.'),
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form-card stack" onSubmit={submit} style={{ marginBlockStart: '1rem' }}>
      <strong>{tr('What arrived?')}</strong>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th scope="col">{tr('Item')}</th><th scope="col" className="right">{tr('Still to come')}</th><th scope="col" className="right">{tr('Arrived now')}</th></tr>
          </thead>
          <tbody>
            {open.map((l) => (
              <tr key={l.lineId}>
                <td>{itemName(l.itemId)}</td>
                <td className="right">{left(l)}</td>
                <td className="right">
                  <AmountField className="w-24" decimals={3} max={left(l)} ariaLabel={trf('Arrived now: {item}', { item: itemName(l.itemId) })}
                    value={qtys[l.lineId as string] ?? ''} onChange={(v) => setQtys((q) => ({ ...q, [l.lineId as string]: v }))} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {short && (
        <fieldset className="stack">
          <legend>{tr('Is the rest still coming?')}</legend>
          <label><input type="radio" name="rest" checked={restComing === 'yes'} onChange={() => setRestComing('yes')} /> {tr('Yes, keep the order open for the rest')}</label>
          <label><input type="radio" name="rest" checked={restComing === 'no'} onChange={() => setRestComing('no')} /> {tr('No, close the order: the rest will not come')}</label>
        </fieldset>
      )}
      {total > 0 && (
        <TextField label={tr("Supplier's delivery note number (optional)")} max={60} value={deliveryNote} onChange={setDeliveryNote} />
      )}
      {error && <p className="error">{error}</p>}
      <div className="form-actions">
        <Button type="submit" disabled={busy || nothing || !!bad}>{total === 0 ? tr('Close the order') : tr('Receive into stock')}</Button>
        <Button type="button" variant="outline" onClick={onCancel}>{tr('Cancel')}</Button>
      </div>
    </form>
  );
}

export function PurchaseOrderPage() {
  const id = useParam('id');
  const session = useSession();
  const cat = useCatalog();
  const [receiving, setReceiving] = useState(false);
  // while the receive form is open, a change shows "This changed: reload" instead of reloading under the person's typing
  const order = useLoad(() => api<PurchaseOrder>(`/v1/purchasing/orders/${id}`), { live: LIVE_PURCHASE_ORDERS, editing: () => receiving });
  const suppliers = useLoad(() => api<Party[]>('/v1/purchasing/suppliers'));
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const o = order.data;
  const canReceive = hasPermission(session.permissions, 'purchasing.orders.receive');
  const canManageOrder = hasPermission(session.permissions, 'purchasing.orders.manage');
  // The real API gives line ids and received quantities (sql/064); the sample data receives orders whole.
  const byLine = Boolean(o?.lines.every((l) => l.lineId));
  // The supplier's own codes for these items (sql/099), as a "Their code" column when a line has one.
  const theirCodes = codesFor(usePartyCodes('supplier', o?.supplierId), (o?.lines ?? []).map((l) => l.itemId));

  async function act(action: 'receive' | 'cancel', done: string) {
    setBusy(true);
    setResult(null);
    try {
      await api(`/v1/purchasing/orders/${id}/${action}`, { method: 'POST' });
      setResult({ ok: true, text: tr(done) });
    } catch (err) {
      setResult({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
      order.reload();
    }
  }

  if (order.error) return <section className="page"><BackLink to="/purchasing/orders" label={tr('← Purchase orders')} backLabel={tr('← Back')} /><p className="error">{order.error}</p></section>;
  if (!o || !cat.ready || !suppliers.data) return <section className="page"><Loading {...failed(order, suppliers, cat.items, cat.warehouses)} /></section>;

  const supplier = suppliers.data.find((s) => s.id === o.supplierId);

  return (
    <section className="page">
      <BackLink to="/purchasing/orders" label={tr('← Purchase orders')} backLabel={tr('← Back')} />
      <div className="page-head">
        <h1 className="mono">{o.number}</h1>
        {statusPill(o)}
      </div>
      <dl className="facts">
        <div><dt>{tr('Supplier')}</dt><dd>{supplier?.name}{supplier?.city ? <span className="muted"> · {supplier.city}</span> : ''}</dd></div>
        <div><dt>{tr('Deliver to')}</dt><dd>{cat.warehouseName(o.warehouseId)}</dd></div>
        <div><dt>{tr('Ordered')}</dt><dd>{formatDateTime(o.createdAt, session.org)}</dd></div>
        {o.receivedAt && <div><dt>{tr('Received')}</dt><dd>{formatDateTime(o.receivedAt, session.org)}</dd></div>}
        <div><dt>{tr('Total')}</dt><dd className="amount">{money(o.totalMinor, o.currency)}</dd></div>
        {o.deliveryNotes && o.deliveryNotes.length > 0 && (
          <div>
            <dt>{tr("Supplier's delivery notes")}</dt>
            <dd>{o.deliveryNotes.map((d) => <div key={d.id}><bdi className="mono">{d.number}</bdi> <span className="muted small">· {formatDateTime(d.receivedAt, session.org)}</span></div>)}</dd>
          </div>
        )}
      </dl>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">{tr('Item')}</th><TheirCodeHeader codes={theirCodes} /><th scope="col" className="right">{tr('Quantity')}</th>
              {byLine && <th scope="col" className="right">{tr('Received')}</th>}
              <th scope="col" className="right">{tr('Unit cost')}</th><th scope="col" className="right">{tr('Line total')}</th>
            </tr>
          </thead>
          <tbody>
            {o.lines.map((l, i) => (
              <tr key={i}>
                <td>{cat.itemName(l.itemId)}</td>
                <TheirCodeCell codes={theirCodes} itemId={l.itemId} />
                <td className="right">{unitText(l.qty, cat.uomOf(l.itemId), l.unit, l.unitFactor, tr)}</td>
                {byLine && <td className="right">{l.receivedQty ?? 0}</td>}
                <td className="right">
                  {l.unit && l.unitFactor
                    ? trf('{price} per {unit}', { price: money(Math.round(l.unitCostMinor * l.unitFactor), o.currency), unit: tr(l.unit) })
                    : money(l.unitCostMinor, o.currency)}
                </td>
                <td className="right">{money(l.qty * l.unitCostMinor, o.currency)}</td>
              </tr>
            ))}
            <tr>
              <td colSpan={(byLine ? 4 : 3) + (theirCodes.size ? 1 : 0)} className="right"><strong>{tr('Total')}</strong></td>
              <td className="right"><strong>{money(o.totalMinor, o.currency)}</strong></td>
            </tr>
          </tbody>
        </table>
      </div>

      {result && <p className={result.ok ? 'notice' : 'error notice'}>{result.text}</p>}
      <ChangedNotice loaded={order} />

      <OrderApproval order={o} canDecide={hasPermission(session.permissions, 'purchasing.orders.approve')} mine={o.createdBy === session.userId}
        onDone={(text) => { setResult({ ok: true, text }); order.reload(); }} />
      {byLine && (
        <OrderConfirmation key={`${o.id}:${o.promisedDate ?? ''}`} order={o} canConfirm={canReceive} late={isLate(o)}
          onDone={(text) => { setResult({ ok: true, text }); order.reload(); }} />
      )}

      {o.status === 'ordered' && o.approval !== 'pending' && receiving && (
        <ReceiveForm order={o} itemName={cat.itemName} onCancel={() => setReceiving(false)}
          onDone={(text) => { setReceiving(false); setResult({ ok: true, text }); order.reload(); }} />
      )}
      {o.status === 'ordered' && o.approval !== 'pending' && !receiving && (canReceive || canManageOrder) && (
        <div className="form-actions" style={{ marginBlockStart: '1rem' }}>
          {canReceive && byLine && (
            <Button type="submit" disabled={busy} onClick={() => { setResult(null); setReceiving(true); }}>{tr('Receive goods')}</Button>
          )}
          {/* The sample data has no line ids, so it keeps the one-step receipt of the whole order. */}
          {canReceive && !byLine && (
            <ConfirmButton label={tr('Receive goods')} confirmLabel={tr('Yes, receive all')} disabled={busy}
              question={tr('Receive every line of this order in full?')}
              onConfirm={() => act('receive', 'Goods received. The quantities were added to stock and the ledger.')} />
          )}
          {/* Goods already in are real stock, so a partly received order is closed short, not cancelled (sql/064). */}
          {canManageOrder && !o.partlyReceived && (
            <ConfirmButton label={tr('Cancel order')} confirmLabel={tr('Yes, cancel it')} disabled={busy} question={tr('Cancel this order?')}
              onConfirm={() => act('cancel', 'Order cancelled.')} />
          )}
        </div>
      )}
      {o.status === 'received' && (
        <p className="notice">{tr('The goods are in stock.')} <Link to="/inventory/ledger">{tr('See the receipts in the stock ledger')}</Link> or <Link to="/inventory/stock">{tr('check stock on hand')}</Link>.</p>
      )}
      {/* Dead-ends audit, 25 Nov: the next step after receiving is the supplier's bill; the order is chosen on the bills page. */}
      {o.status === 'received' && !demoMode && hasPermission(session.permissions, 'purchasing.invoices.record') && (
        <div className="form-actions" style={{ marginBlockStart: '0.5rem' }}>
          <Button onClick={() => navigate(`/purchasing/invoices?order=${o.id}`)}>{tr("Record the supplier's invoice")}</Button>
        </div>
      )}

      {demoMode ? null : <Attachments entityType="purchase_order" entityId={o.id} />}
      {demoMode ? null : <Notes entityType="purchase_order" entityId={o.id} />}
      <RecordHistory key={`${o.id}:${o.status}`} id={o.id} />
    </section>
  );
}
