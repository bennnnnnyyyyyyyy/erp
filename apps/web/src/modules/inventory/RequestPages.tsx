import { localName } from '../../lib/names';
import { readOrderLink } from '../../lib/orderLink';
import { lazy, Suspense, useRef, useState, type FormEvent } from 'react';
import { mayDecide, OWN_REQUEST_TEXT } from '../../lib/approvals';
import { AmountField, TextField, fieldOk } from '../../components/Fields';
import { Notes } from '../../components/Notes';
import { RecordHistory } from '../../components/RecordHistory';
import { Button } from '../../components/ui/button';
import { Loading } from '../../components/Loading';
import { ErrorToast } from '../../components/Toast';
import { FIELD_MAX, hasPermission } from '@erp/shared';
import { ListView, type Column } from '../../components/views/ListView';
import { api } from '../../lib/api';
import { demoMode } from '../../lib/demo';
import type { DemoRequest, StockRow } from '../../lib/demoInventory';
import { usePeople } from '../../lib/people';
import { formatDateTime, ltrIsolate, qtyLine } from '../../lib/format';
import { BackLink, Link, navigate, useParam } from '../../lib/router';
import { failed, useLoad } from '../../lib/useLoad';
import { usePaged } from '../../lib/usePaged';
import { useSession } from '../../session';
import { parseAmount } from '../../lib/numbers';
import { ConfirmButton } from '../../components/FormToggle';
import { tr, trf } from '../../lib/i18n';
import { ChangedNotice } from '../../components/ChangedNotice';

/** Live updates: request screens reload when a stock request changes (lib/liveChanges.ts). */
const LIVE_REQUESTS = ['stock_request'] as const;
import { qty, StatusPill, Steps, useCatalog } from './inventoryShared';
import { newUi } from '../../lib/uiMode';

// ------------------------------------------------------------------ requests

export function RequestsList() {
  const cat = useCatalog();
  const who = usePeople();
  const requests = usePaged<DemoRequest>('/v1/inventory/requests', 200, undefined, LIVE_REQUESTS);
  const session = useSession();
  // ?status=submitted (the home card "Pending approvals") opens the list already filtered.
  const [filter, setFilter] = useState<'all' | 'submitted'>(() => (new URLSearchParams(window.location.search).get('status') === 'submitted' ? 'submitted' : 'all'));
  const rows = (requests.data ?? []).filter((r) => filter === 'all' || r.status === 'submitted');

  const columns: Column<DemoRequest>[] = [
    { key: 'number', label: tr('Request'), value: (r) => r.number, render: (r) => <Link to={`/inventory/requests/${r.id}`}><code>{r.number}</code></Link> },
    { key: 'by', label: tr('Requested by'), value: (r) => who(r.requesterId) },
    { key: 'wh', label: tr('Warehouse'), value: (r) => cat.warehouseName(r.warehouseId) },
    // A request can carry 20+ lines (a production issue of raw materials). The list shows the first three and a count; the full list is
    // still searched, exported and shown on hover, and the request's own page has every line.
    { key: 'items', label: tr('Items'), value: (r) => r.lines.map((l) => qtyLine(l.qty, cat.itemName(l.itemId))).join(', '), render: (r) => {
      const all = r.lines.map((l) => qtyLine(l.qty, cat.itemName(l.itemId)));
      return <span title={all.join(', ')}>{all.slice(0, 3).map(ltrIsolate).join(', ')}{all.length > 3 && <span className="muted"> {trf('+ {count} more', { count: all.length - 3 })}</span>}</span>;
    } },
    { key: 'status', label: tr('Status'), value: (r) => r.status, render: (r) => <StatusPill status={r.status} /> },
    { key: 'when', label: tr('Requested'), value: (r) => r.createdAt, render: (r) => <span className="nowrap">{formatDateTime(r.createdAt, session.org)}</span> },
  ];

  return (
    <section className="page">
      <h1>{tr('Requests')}</h1>
      <p className="muted">{tr('Goods are issued only against an approved request.')}</p>
      {requests.data && cat.ready ? (
        <ListView
          title={tr('Stock requests')}
          rows={rows}
          columns={columns}
          rowKey={(r) => r.id}
          rowHref={(r) => `/inventory/requests/${r.id}`}
          more={{ hasMore: requests.hasMore, loading: requests.loading, onMore: requests.more, error: requests.error }}
          empty={filter === 'submitted' ? tr('No requests are waiting for approval.') : tr('No requests yet. A request takes goods out of a warehouse; a manager approves it first.')}
          emptyAction={filter === 'all' && hasPermission(session.permissions, 'inventory.request.create') ? <Button onClick={() => navigate('/inventory/requests/new')}>{tr('Send goods out')}</Button> : undefined}
          toolbar={
            <>
              <select className="narrow-select" value={filter} onChange={(e) => setFilter(e.target.value as 'all' | 'submitted')} aria-label={tr('Filter')}>
                <option value="all">{tr('All requests')}</option>
                <option value="submitted">{tr('Waiting for approval')}</option>
              </select>
              {hasPermission(session.permissions, 'inventory.request.create') && <Button type="submit" onClick={() => navigate('/inventory/requests/new')}>{tr('Send goods out')}</Button>}
            </>
          }
        />
      ) : (
        <Loading {...failed(requests, cat.items, cat.warehouses)} />
      )}
    </section>
  );
}

function defaultWarehouse(warehouses: { id: string }[], stock: StockRow[], requests: { warehouseId: string }[], lastKey: string): string {
  let last: string | null = null;
  try { last = localStorage.getItem(lastKey); } catch { /* storage blocked */ }
  if (last && warehouses.some((w) => w.id === last)) return last;
  // The warehouse people request from most often (finished goods in a factory). Counting units instead picked the packaging store:
  // thousands of bottles and caps outweigh a few hundred finished products.
  const used = new Map<string, number>();
  for (const r of requests) used.set(r.warehouseId, (used.get(r.warehouseId) ?? 0) + 1);
  const busiest = warehouses.reduce<{ id: string; n: number } | null>((b, w) => ((used.get(w.id) ?? 0) > (b?.n ?? 0) ? { id: w.id, n: used.get(w.id) ?? 0 } : b), null);
  if (busiest) return busiest.id;
  const held = new Map<string, number>();
  for (const s of stock) held.set(s.warehouseId, (held.get(s.warehouseId) ?? 0) + Math.max(0, s.available));
  let best = warehouses[0]?.id ?? '';
  for (const w of warehouses) if ((held.get(w.id) ?? 0) > (held.get(best) ?? 0)) best = w.id;
  return best;
}

// Send goods out: the logic, shared by the old form below and the new UI's phone layouts (inventory/RequestNew.tsx). Moved here unchanged
// (new UI plan, point 4): the default warehouse, the available quantities and the submit.
export function useNewRequest() {
  const cat = useCatalog();
  const stock = useLoad(() => api<StockRow[]>('/v1/inventory/stock'));
  const session = useSession();
  const [chosenWarehouse, setWarehouseId] = useState('');
  // Until the person picks one: the warehouse they last requested from (this browser, this company), else the one most requests come
  // from, else the one holding the most stock. The first in the list was often a side store (a cold room) and the request started wrong.
  const past = useLoad(() => api<DemoRequest[]>('/v1/inventory/requests').catch(() => [] as DemoRequest[]));
  const lastKey = `erp.request.warehouse.${session.org?.id ?? ''}`;
  const warehouseId = chosenWarehouse || defaultWarehouse(cat.warehouses.data ?? [], stock.data ?? [], past.data ?? [], lastKey);
  const [reason, setReason] = useState('');
  // "Ask for it" in the low stock pop-up (sql/106) opens this form with ?item=&qty=.
  const [lines, setLines] = useState(() => {
    const link = readOrderLink(window.location.search);
    return [{ itemId: link.itemId, qty: link.qty || '1' }];
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const available = (itemId: string) => stock.data?.find((s) => s.itemId === itemId && s.warehouseId === warehouseId)?.available ?? 0;
  const setLine = (i: number, patch: Partial<{ itemId: string; qty: string }>) => setLines((ls) => ls.map((l, n) => (n === i ? { ...l, ...patch } : l)));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api<DemoRequest>('/v1/inventory/requests', {
        method: 'POST',
        body: JSON.stringify({ warehouseId, reason, lines: lines.filter((l) => l.itemId).map((l) => ({ itemId: l.itemId, qty: parseAmount(l.qty) })) }),
      });
      try { localStorage.setItem(lastKey, warehouseId); } catch { /* storage blocked: next time falls back to the fullest warehouse */ }
      navigate(`/inventory/requests/${r.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return { cat, stock, session, past, warehouseId, setWarehouseId, reason, setReason, lines, setLines, error, setError, busy, available, setLine, submit };
}

// The old UI's form (unchanged). The new UI shows its own layouts (lib/uiMode.ts), loaded only when the new UI is on.
const NewRequestNew = lazy(() => import('./RequestNew').then((m) => ({ default: m.NewRequestNew })));
export function NewRequest() {
  return newUi ? <Suspense fallback={<section className="page"><Loading /></section>}><NewRequestNew /></Suspense> : <OldNewRequest />;
}

function OldNewRequest() {
  const { cat, stock, session, past, warehouseId, setWarehouseId, reason, setReason, lines, setLines, error, setError, busy, available, setLine, submit } = useNewRequest();
  if (!cat.ready || !stock.data || !past.data) return <section className="page"><Loading {...failed(stock, past, cat.items, cat.warehouses)} /></section>;

  return (
    <section className="page">
      <BackLink to="/inventory/requests" label={tr('← Stock requests')} backLabel={tr('← Back')} />
      <h1>{tr('Send goods out')}</h1>
      <p className="muted">{tr('Stock leaves the warehouse. Your manager will be asked to approve this before the goods leave, and the quantities are reserved until they decide.')}</p>
      <p className="muted small">{tr('Want to add stock instead?')} <Link to="/inventory/receive">{tr('Receive goods')}</Link></p>
      <form className="form-card stack" onSubmit={submit}>
        <div className="form-row">
          <label>
            {tr('Issue from warehouse')}
            <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
              {cat.warehouses.data?.map((w) => <option key={w.id} value={w.id}>{localName(w)}</option>)}
            </select>
          </label>
          <TextField label={tr('Reason')} required max={500} value={reason} onChange={setReason} placeholder={tr('Customer order, internal use…')} />
        </div>
        <strong>{tr('Items')}</strong>
        {lines.map((l, i) => (
          <div className="form-row" key={i}>
            <label>
              {tr('Item')}
              <select value={l.itemId} onChange={(e) => setLine(i, { itemId: e.target.value })}>
                <option value="">{tr('Choose an item…')}</option>
                {cat.items.data?.map((it) => <option key={it.id} value={it.id}>{it.sku} · {it.name}</option>)}
              </select>
            </label>
            <AmountField
              label={<>{tr('Quantity')} {l.itemId && <span className="muted small">{trf('({n} available)', { n: available(l.itemId) })}</span>}</>}
              above
              decimals={3}
              value={l.qty}
              onChange={(v) => setLine(i, { qty: v })}
            />
          </div>
        ))}
        <div className="form-actions">
          <Button variant="outline" type="button" onClick={() => setLines((ls) => [...ls, { itemId: '', qty: '1' }])}>{tr('Add another item')}</Button>
        </div>
        <ErrorToast message={error} onClose={() => setError(null)} />
        <div className="form-actions">
          <Button type="submit" disabled={busy || lines.some((l) => l.itemId && !fieldOk.amount(l.qty, { above: true, decimals: 3 }))}>{busy ? tr('Submitting…') : tr('Submit for approval')}</Button>
        </div>
      </form>
    </section>
  );
}

export function RequestPage() {
  const who = usePeople();
  const id = useParam('id');
  const session = useSession();
  const cat = useCatalog();
  const request = useLoad(() => api<DemoRequest>(`/v1/inventory/requests/${id}`), { live: LIVE_REQUESTS, editing: () => commentRef.current.trim() !== '' });
  const [comment, setComment] = useState('');
  const commentRef = useRef(comment);
  commentRef.current = comment;
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const r = request.data;
  // Buttons follow the same permissions as the server, so nobody fills in a form only to be refused (UX audit).
  const isManager = hasPermission(session.permissions, 'inventory.request.approve');
  const mine = r?.requesterId === session.userId;
  const canIssue = hasPermission(session.permissions, 'inventory.stock.issue');
  const canCancel = mine || isManager;

  async function act(action: 'approve' | 'reject' | 'issue' | 'cancel', done: string) {
    setBusy(true);
    setResult(null);
    try {
      await api(`/v1/inventory/requests/${id}/${action}`, { method: 'POST', body: JSON.stringify({ comment }) });
      setResult({ ok: true, text: tr(done) });
    } catch (err) {
      setResult({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
      request.reload();
    }
  }

  if (request.error) return <section className="page"><BackLink to="/inventory/requests" label={tr('← Stock requests')} backLabel={tr('← Back')} /><p className="error">{request.error}</p></section>;
  if (!r || !cat.ready) return <section className="page"><Loading {...failed(request, cat.items, cat.warehouses)} /></section>;

  const open = r.status === 'submitted' || r.status === 'approved';

  return (
    <section className="page">
      <BackLink to="/inventory/requests" label={tr('← Stock requests')} backLabel={tr('← Back')} />
      <ChangedNotice loaded={request} />
      <div className="page-head">
        <h1 className="mono">{r.number}</h1>
        <StatusPill status={r.status} />
      </div>
      <Steps status={r.status} />
      {/* The key facts as a labelled block, like the invoice and payment pages (was one long sentence). */}
      <dl className="facts">
        <div><dt>{tr('Requested by')}</dt><dd>{who(r.requesterId)}</dd></div>
        <div><dt>{tr('Requested')}</dt><dd>{formatDateTime(r.createdAt, session.org)}</dd></div>
        <div><dt>{tr('Warehouse')}</dt><dd>{cat.warehouseName(r.warehouseId)}</dd></div>
        <div><dt>{tr('Reason')}</dt><dd>{r.reason || <span className="muted">{tr('none given')}</span>}</dd></div>
        {r.source && <div><dt>{tr('Sales order')}</dt><dd><Link to={`/sales/orders/${r.source.id}`}><code>{r.source.number}</code></Link></dd></div>}
        {r.decidedBy && <div><dt>{tr('Decision by')}</dt><dd>{who(r.decidedBy)}{r.decisionComment ? <span className="muted"> · “{r.decisionComment}”</span> : ''}</dd></div>}
      </dl>

      <div className="table-wrap">
        <table>
          <thead><tr><th scope="col">{tr('Item')}</th><th scope="col" className="right">{tr('Quantity')}</th></tr></thead>
          <tbody>
            {r.lines.map((l, i) => <tr key={i}><td>{cat.itemName(l.itemId)}</td><td className="right">{l.qty}</td></tr>)}
          </tbody>
        </table>
      </div>

      {result && <p className={result.ok ? 'notice' : 'error notice'}>{result.text}</p>}

      {/* Decision D1 (sql/063): your own request can be approved only when the company has no other active owner or manager. The
          database decides; Approve is offered and refused with a clear message when someone else must approve it. */}
      {r.status === 'submitted' && isManager && (
        <div className="form-card stack">
          <strong>{tr('Manager decision')}</strong>
          {mine && !demoMode && mayDecide(session, r.requesterId) && (
            <p className="muted small">{tr('You made this request. If you are the only owner or manager, you can approve it yourself and the history marks it as self-approved. Otherwise another owner or manager must approve it.')}</p>
          )}
          {!demoMode && !mayDecide(session, r.requesterId) ? <p className="muted small">{tr(OWN_REQUEST_TEXT)}</p> : (
            <>
              <TextField label={tr('Comment (optional)')} max={FIELD_MAX.notes} value={comment} onChange={setComment} />
              <div className="form-actions">
                <Button type="submit" disabled={busy} onClick={() => act('approve', 'Approved. The stock can now be issued.')}>{tr('Approve')}</Button>
                <Button variant="outline" type="submit" disabled={busy} onClick={() => act('reject', 'Rejected. The reserved stock was released.')}>{tr('Reject')}</Button>
              </div>
            </>
          )}
          {demoMode && <p className="hint muted small">{tr('Try approving a request you submitted yourself: it is refused. Switch person in the yellow bar to approve as someone else.')}</p>}
        </div>
      )}
      {/* Dead-ends audit, 25 Nov: a salesperson opening an approved request from the order saw nothing about what happens next. */}
      {r.status === 'approved' && !canIssue && <p className="notice">{tr('Approved. Waiting for the warehouse to issue it.')}</p>}
      {r.status === 'submitted' && !isManager && <p className="notice">{tr('Waiting for a manager to approve.')}{demoMode && tr(' Switch to Layla Hassan or Karim Adel in the yellow bar to approve it.')}</p>}

      {open && (canIssue || canCancel) && (
        <div className="form-actions">
          {r.status === 'approved' && canIssue && (
            <ConfirmButton label={tr('Issue stock')} confirmLabel={tr('Yes, issue')} disabled={busy}
              question={tr('Issue this stock now? It leaves the warehouse and is recorded in the ledger.')}
              onConfirm={() => act('issue', 'Stock issued and recorded in the ledger.')} />
          )}
          {canCancel && (
            <ConfirmButton label={tr('Cancel request')} confirmLabel={tr('Yes, cancel it')} disabled={busy}
              question={tr('Cancel this request? The reserved stock is released.')}
              onConfirm={() => act('cancel', 'Request cancelled. The reserved stock was released.')} />
          )}
        </div>
      )}

      <Notes entityType="stock_request" entityId={r.id} />
      <RecordHistory key={`${r.id}:${r.status}`} id={r.id} />
    </section>
  );
}

