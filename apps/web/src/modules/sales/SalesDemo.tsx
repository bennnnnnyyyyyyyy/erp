import { useState } from 'react';
import { Attachments } from '../../components/Attachments';
import { Notes } from '../../components/Notes';
import { RecordHistory } from '../../components/RecordHistory';
import { Button } from '../../components/ui/button';
import { Loading } from '../../components/Loading';
import { formatMoney, hasPermission } from '@erp/shared';
import { ListView, type Column } from '../../components/views/ListView';
import { api } from '../../lib/api';
import { demoMode } from '../../lib/demo';
import type { Party, SalesOrder, SOStatus } from '../../lib/demoTrade';
import { formatDateTime } from '../../lib/format';
import { BackLink, Link, navigate, useParam } from '../../lib/router';
import { failed, useLoad } from '../../lib/useLoad';
import { usePaged } from '../../lib/usePaged';
import { useSession } from '../../session';
import { Shipments } from './Shipments';
import { StockShortage } from './StockShortage';
import { ConfirmButton } from '../../components/FormToggle';
import { NewOrderForm, PartyList, Pill, useCatalog } from '../trade/common';

import { tr, trf } from '../../lib/i18n';

/** Live updates: order screens reload when an order, its stock request or its invoice changes (lib/liveChanges.ts). */
const LIVE_ORDERS = ['sales_order', 'stock_request', 'sales_invoice', 'sales_invoice_draft'] as const;
import { unitText } from '../../lib/lineUnits';
// DEMO ONLY: sample sales screens (wave 2 in TECHNICAL_PLAN.md section 3.5). A sales order does not move
// stock by itself: it raises a stock request, which still needs a manager's approval before it ships.

const money = (minor: number, currency = 'EGP') => formatMoney({ amountMinor: minor, currency });
const STATUS: Record<SOStatus, string> = {
  open: 'New order',
  stock_requested: 'Waiting for approval',
  approved: 'Approved, ready to ship',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export function Customers() {
  return <PartyList title={tr('Customers')} endpoint="/v1/sales/customers" noun="customer" addPermission="sales.customers.manage" detailed />;
}

export function SalesOrders() {
  const cat = useCatalog();
  const orders = usePaged<SalesOrder>('/v1/sales/orders', 200, undefined, LIVE_ORDERS);
  const customers = useLoad(() => api<Party[]>('/v1/sales/customers'));
  const session = useSession();
  const customer = (id: string) => customers.data?.find((c) => c.id === id)?.name ?? id;

  const columns: Column<SalesOrder>[] = [
    { key: 'number', label: tr('Order'), value: (o) => o.number, render: (o) => <Link to={`/sales/orders/${o.id}`}><code>{o.number}</code></Link> },
    { key: 'customer', label: tr('Customer'), value: (o) => customer(o.customerId) },
    { key: 'wh', label: tr('Ships from'), value: (o) => cat.warehouseName(o.warehouseId) },
    { key: 'status', label: tr('Status'), value: (o) => o.status, render: (o) => <Pill status={o.status} label={tr(STATUS[o.status])} /> },
    { key: 'total', label: tr('Total'), value: (o) => o.totalMinor, align: 'right', render: (o) => money(o.totalMinor, o.currency) },
    { key: 'when', label: tr('Ordered'), value: (o) => o.createdAt, render: (o) => <span className="nowrap">{formatDateTime(o.createdAt, session.org)}</span> },
  ];

  return (
    <section className="page">
      <h1>{tr('Sales orders')}</h1>
      <p className="muted">{tr('Orders from customers.')}</p>
      {orders.data && customers.data && cat.ready ? (
        <ListView
          title={tr('Sales orders')}
          rows={orders.data}
          more={{ hasMore: orders.hasMore, loading: orders.loading, onMore: orders.more, error: orders.error }}
          columns={columns}
          rowKey={(o) => o.id}
          rowHref={(o) => `/sales/orders/${o.id}`}
          empty={tr('No sales orders yet.')}
          toolbar={hasPermission(session.permissions, 'sales.orders.create') ? <Button type="submit" onClick={() => navigate('/sales/orders/new')}>{tr('New sales order')}</Button> : undefined}
        />
      ) : (
        <Loading {...failed(orders, customers, cat.items, cat.warehouses)} />
      )}
    </section>
  );
}

/** The price each item has for this customer (price list for its group, else the item's price; sql/097). */
const customerPrices = (customerId: string, itemIds: string[]) =>
  api<{ itemId: string; priceMinor: number | null }[]>(`/v1/sales/prices?customerId=${customerId}&itemIds=${itemIds.join(',')}`).then((rows) =>
    Object.fromEntries(rows.map((r) => [r.itemId, r.priceMinor])),
  );

type VatBasis = { vatRegistered: boolean; pricesIncludeVat: boolean; defaultVatRateId: string | null; rates: { id: string; rate: number }[] };

export function NewSalesOrder() {
  // The company's VAT basis for the price label and the line preview; without it (sample build, no access) the form shows no VAT.
  const vat = useLoad(() => (demoMode ? Promise.resolve(null) : api<VatBasis>('/v1/core/org/vat').catch(() => null)));
  const basis = vat.data
    ? { registered: vat.data.vatRegistered, pricesIncludeVat: vat.data.pricesIncludeVat, defaultVatRateId: vat.data.defaultVatRateId, rates: vat.data.rates }
    : null;
  return (
    <NewOrderForm
      vat={basis}
      title={tr('New sales order')}
      intro={tr('Stock is reserved only when a stock request is raised for the order.')}
      partyLabel="Customer"
      partyEndpoint="/v1/sales/customers"
      orderEndpoint="/v1/sales/orders"
      partyField="customerId"
      priceField="unitPriceMinor"
      priceLabel={tr('Unit price')}
      backTo="/sales/orders"
      backLabel={tr('Sales orders')}
      submitLabel={tr('Save order')}
      partyAddPermission="sales.customers.manage"
      priceLookup={demoMode ? undefined : customerPrices}
    />
  );
}

const STEPS: { key: SOStatus[]; label: string }[] = [
  { key: ['open'], label: 'Order placed' },
  { key: ['stock_requested'], label: 'Stock requested' },
  { key: ['approved'], label: 'Approved' },
  { key: ['delivered'], label: 'Delivered' },
];

function OrderSteps({ status }: { status: SOStatus }) {
  if (status === 'cancelled') return <p className="muted">{tr('This order was cancelled.')}</p>;
  const at = STEPS.findIndex((s) => s.key.includes(status));
  return (
    <ol className="steps wide" aria-label={tr('Order progress')}>
      {STEPS.map((s, i) => (
        <li key={s.label} className={`step ${i < at || status === 'delivered' ? 'done' : i === at ? 'current' : ''}`} data-n={i + 1}>
          {tr(s.label)}
        </li>
      ))}
    </ol>
  );
}

/**
 * The order's salesperson (sql/135, report 7): by default the person who made the order, when marked as a salesperson (Settings →
 * Users). Owners and admins may pick another marked person; members only when the company allows it. The database decides; a refusal
 * is shown as its message.
 */
function SalespersonFact({ orderId, current, cancelled, onChanged }: { orderId: string; current: string | null; cancelled: boolean; onChanged: () => void }) {
  const session = useSession();
  const people = useLoad(() => api<{ userId: string; name: string }[]>('/v1/core/people'));
  const sellers = useLoad(() => api<{ userIds: string[]; needsManager: boolean }>('/v1/sales/salespeople').catch(() => null));
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!sellers.data) return null; // before sql/135, or no access
  const name = (id: string | null) => (id ? (people.data?.find((p) => p.userId === id)?.name ?? tr('Someone')) : tr('No salesperson'));
  const isManager = session.role === 'owner' || session.role === 'admin';
  const mayChange = !cancelled && hasPermission(session.permissions, 'sales.orders.create') && (isManager || !sellers.data.needsManager);
  async function pick(userId: string | null) {
    setError(null);
    try {
      await api(`/v1/sales/orders/${orderId}/salesperson`, { method: 'PUT', body: JSON.stringify({ userId }) });
      setEditing(false);
      onChanged();
    } catch (err) {
      setError((err as Error).message);
    }
  }
  return (
    <div>
      <dt>{tr('Salesperson')}</dt>
      <dd>
        {editing ? (
          <select
            defaultValue={current ?? ''}
            onChange={(e) => pick(e.target.value || null)}
            aria-label={tr('Salesperson')}
          >
            <option value="">{tr('No salesperson')}</option>
            {sellers.data.userIds.map((u) => <option key={u} value={u}>{name(u)}</option>)}
          </select>
        ) : (
          <>
            {name(current)}
            {mayChange && <> · <button type="button" className="link-btn" onClick={() => setEditing(true)}>{tr('Change')}</button></>}
          </>
        )}
        {error && <span className="error small"> {error}</span>}
      </dd>
    </div>
  );
}

export function SalesOrderPage() {
  const id = useParam('id');
  const session = useSession();
  const cat = useCatalog();
  const order = useLoad(() => api<SalesOrder>(`/v1/sales/orders/${id}`), { live: LIVE_ORDERS });
  const customers = useLoad(() => api<Party[]>('/v1/sales/customers'));
  // Walkthrough 19 Nov: the order said "Total 200.00" without saying whether VAT is in it. The typed prices are read by the company's
  // VAT setting when the order is invoiced, so the labels follow that setting.
  const vat = useLoad(() => (demoMode ? Promise.resolve(null) : api<VatBasis>('/v1/core/org/vat').catch(() => null)));
  const vatLabel = vat.data?.vatRegistered ? (vat.data.pricesIncludeVat ? 'including VAT' : 'before VAT') : null;
  const totalLabel = vatLabel === 'including VAT' ? tr('Total including VAT') : vatLabel === 'before VAT' ? tr('Total before VAT') : tr('Total');
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const o = order.data;
  const canFulfil = hasPermission(session.permissions, 'sales.orders.fulfill');
  const canManageOrder = hasPermission(session.permissions, 'sales.orders.manage');

  async function act(action: 'request-stock' | 'cancel', done: string) {
    setBusy(true);
    setResult(null);
    try {
      await api(`/v1/sales/orders/${id}/${action}`, { method: 'POST' });
      setResult({ ok: true, text: tr(done) });
    } catch (err) {
      setResult({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
      order.reload();
    }
  }

  if (order.error) return <section className="page"><BackLink to="/sales/orders" label={tr('← Sales orders')} backLabel={tr('← Back')} /><p className="error">{order.error}</p></section>;
  if (!o || !cat.ready || !customers.data) return <section className="page"><Loading {...failed(order, customers, cat.items, cat.warehouses)} /></section>;

  const customer = customers.data.find((c) => c.id === o.customerId);

  return (
    <section className="page">
      <BackLink to="/sales/orders" label={tr('← Sales orders')} backLabel={tr('← Back')} />
      <div className="page-head">
        <h1 className="mono">{o.number}</h1>
        <Pill status={o.status} label={tr(STATUS[o.status])} />
      </div>
      <dl className="facts">
        <div><dt>{tr('Customer')}</dt><dd>{customer?.name}{customer?.city ? <span className="muted"> · {customer.city}</span> : ''}</dd></div>
        <div><dt>{tr('Ships from')}</dt><dd>{cat.warehouseName(o.warehouseId)}</dd></div>
        <div><dt>{tr('Ordered')}</dt><dd>{formatDateTime(o.createdAt, session.org)}</dd></div>
        {!demoMode && <SalespersonFact orderId={o.id} current={o.salespersonId ?? null} cancelled={o.status === 'cancelled'} onChanged={order.reload} />}
        <div><dt>{totalLabel}</dt><dd className="amount">{money(o.totalMinor, o.currency)}</dd></div>
      </dl>
      <OrderSteps status={o.status} />

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th scope="col">{tr('Item')}</th><th scope="col" className="right">{tr('Quantity')}</th><th scope="col" className="right">{tr('Unit price')}</th><th scope="col" className="right">{tr('Line total')}</th></tr>
          </thead>
          <tbody>
            {o.lines.map((l, i) => (
              <tr key={i}>
                <td>{cat.itemName(l.itemId)}</td>
                <td className="right">{unitText(l.qty, cat.uomOf(l.itemId), l.unit, l.unitFactor, tr)}</td>
                <td className="right">
                  {l.unit && l.unitFactor
                    ? trf('{price} per {unit}', { price: money(Math.round(l.unitPriceMinor * l.unitFactor), o.currency), unit: tr(l.unit) })
                    : money(l.unitPriceMinor, o.currency)}
                </td>
                <td className="right">{money(l.qty * l.unitPriceMinor, o.currency)}</td>
              </tr>
            ))}
            <tr>
              <td colSpan={3} className="right"><strong>{totalLabel}</strong></td>
              <td className="right"><strong>{money(o.totalMinor, o.currency)}</strong></td>
            </tr>
          </tbody>
        </table>
      </div>

      {result && <p className={result.ok ? 'notice' : 'error notice'}>{result.text}</p>}

      {o.requestId && o.status !== 'open' && (
        <p className="notice">
          {tr('Stock request')} <Link to={`/inventory/requests/${o.requestId}`}><code>{o.requestNumber ?? tr('Open it')}</code></Link>
          {o.status === 'delivered' ? tr(' has been issued.') : o.requestStatus === 'approved' ? tr(' is approved. The warehouse now issues the goods; then the order can be invoiced.') : tr(' needs a manager to approve it and the warehouse to issue it. Open it to continue.')}
        </p>
      )}
      {/* A rejected request used to drop the order back to "New" without a word (UX audit). */}
      {o.requestId && o.status === 'open' && (o.requestStatus === 'rejected' || o.requestStatus === 'cancelled') && (
        <p className="error notice">
          {o.requestStatus === 'rejected' ? tr('The stock request for this order was rejected.') : tr('The stock request for this order was cancelled.')}{' '}
          <Link to={`/inventory/requests/${o.requestId}`}>{tr('See why')}</Link>
          {' · '}{tr('You can request stock again below.')}
        </p>
      )}

      {/* Dead-ends audit, 25 Nov: say before asking the warehouse what is short, and offer the step that brings the stock. */}
      {o.status === 'open' && !demoMode && <StockShortage lines={o.lines} warehouseId={o.warehouseId} itemName={cat.itemName} warehouseName={cat.warehouseName} />}
      {/* Dead-ends audit, 25 Nov: a person who cannot take the next step is told who does. */}
      {o.status === 'open' && !canFulfil && !canManageOrder && <p className="muted small">{tr('A sales manager asks the warehouse for the stock.')}</p>}
      {o.status === 'delivered' && !hasPermission(session.permissions, 'sales.invoices.manage') && <p className="muted small">{tr('An owner or admin creates the invoice.')}</p>}
      {o.status === 'open' && (canFulfil || canManageOrder) && (
        <div className="form-actions" style={{ marginBlockStart: '1rem' }}>
          {canFulfil && <Button type="submit" disabled={busy} onClick={() => act('request-stock', 'Stock requested. A manager now has to approve it.')}>{tr('Request stock from warehouse')}</Button>}
          {canManageOrder && (
            <ConfirmButton label={tr('Cancel order')} confirmLabel={tr('Yes, cancel it')} disabled={busy} question={tr('Cancel this order?')}
              onConfirm={() => act('cancel', 'Order cancelled.')} />
          )}
        </div>
      )}
      {o.status === 'delivered' && hasPermission(session.permissions, 'sales.invoices.manage') && (
        <div className="form-actions" style={{ marginBlockStart: '1rem' }}>
          <Button onClick={() => navigate(`/sales/invoices?order=${o.id}`)}>{tr('Create invoice')}</Button>
        </div>
      )}

      {o.status !== 'cancelled' && <Shipments orderId={o.id} customerName={customer?.name ?? ''} customerPhone={(customer as { phone?: string } | undefined)?.phone ?? ''} customerCity={(customer as { city?: string } | undefined)?.city ?? ''} />}

      {demoMode ? null : <Attachments entityType="sales_order" entityId={o.id} />}
      {demoMode ? null : <Notes entityType="sales_order" entityId={o.id} />}
      <RecordHistory key={`${o.id}:${o.status}`} id={o.id} />
    </section>
  );
}
