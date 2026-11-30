import { DateInput } from '../../components/DateInput';
import { useState } from 'react';
import { AmountField, fieldOk } from '../../components/Fields';
import { Button } from '../../components/ui/button';
import { api } from '../../lib/api';
import type { PurchaseOrder } from '../../lib/demoTrade';
import { formatDateTime } from '../../lib/format';
import { tr, trf } from '../../lib/i18n';
import { useDateGuard } from '../../lib/dateGuard';
import { todayIn } from '../../lib/dates';
import { parseAmount } from '../../lib/numbers';
import { useLoad } from '../../lib/useLoad';
import { useSession } from '../../session';

// Purchase order approval (sql/069). The database decides who may approve (owners and admins, never the order's creator unless they
// are the only one) and refuses receiving while an order waits; these screens only show the state and send the decision.

/** On the order page: the waiting notice with Approve / Reject, or who decided and when. */
export function OrderApproval({ order, canDecide, mine, onDone }: {
  order: PurchaseOrder;
  canDecide: boolean;
  mine: boolean;
  onDone: (text: string) => void;
}) {
  const session = useSession();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const decide = async (decision: 'approved' | 'rejected') => {
    setBusy(true);
    setError(null);
    try {
      await api(`/v1/purchasing/orders/${order.id}/decide`, { method: 'POST', body: JSON.stringify({ decision, note: decision === 'rejected' ? reason.trim() : '' }) });
      setRejecting(false);
      onDone(decision === 'approved' ? tr('Order approved. The goods can now be received.') : tr('Order rejected and cancelled.'));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (order.approval === 'approved' || order.approval === 'rejected') {
    return (
      <p className="muted small">
        {order.approval === 'approved' ? tr('Approved') : tr('Rejected')}
        {order.approvalDecidedAt ? ` · ${formatDateTime(order.approvalDecidedAt, session.org)}` : ''}
        {order.approvalSelf ? ` · ${tr('self-approved: no second approver in the company')}` : ''}
        {order.approvalNote ? <> · <bdi>{order.approvalNote}</bdi></> : null}
      </p>
    );
  }
  if (order.approval !== 'pending') return null;

  return (
    <div className="notice stack" role="status">
      <p>{tr('This order is waiting for approval by an owner or manager. Goods cannot be received until it is approved.')}</p>
      {mine && <p className="muted small">{tr('You created this order, so someone else must approve it, unless you are the only owner or manager.')}</p>}
      {canDecide && (!mine || session.mayApproveOwn !== false) && !rejecting && (
        <div className="form-actions">
          <Button disabled={busy} onClick={() => decide('approved')}>{tr('Approve order')}</Button>
          <Button variant="outline" disabled={busy} onClick={() => setRejecting(true)}>{tr('Reject…')}</Button>
        </div>
      )}
      {canDecide && (!mine || session.mayApproveOwn !== false) && rejecting && (
        <div className="form-row">
          <label>{tr('Reason')}<input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></label>
          <Button variant="destructive" disabled={busy || !reason.trim()} onClick={() => decide('rejected')}>{tr('Reject and cancel')}</Button>
          <Button variant="ghost" onClick={() => setRejecting(false)}>{tr('Cancel')}</Button>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

/** On the order page (sql/073): the date the supplier promised, and a small form to record or change it. */
export function OrderConfirmation({ order, canConfirm, late, onDone }: {
  order: PurchaseOrder;
  canConfirm: boolean;
  late: boolean;
  onDone: (text: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const dates = useDateGuard();
  const [date, setDate] = useState(order.promisedDate ?? '');
  const [ref, setRef] = useState(order.supplierRef ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = order.status === 'ordered' && order.approval !== 'pending' && order.approval !== 'rejected';
  if (!order.promisedDate && !(open && canConfirm)) return null;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(`/v1/purchasing/orders/${order.id}/confirm`, { method: 'POST', body: JSON.stringify({ promisedDate: date, supplierRef: ref.trim() }) });
      setEditing(false);
      onDone(tr('The promised delivery date was saved.'));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={late ? 'notice error stack' : 'stack'} style={{ marginBlockStart: '0.75rem' }}>
      {order.promisedDate ? (
        <p>
          {late ? <strong>{tr('Late:')} </strong> : null}
          {trf('The supplier promised delivery by {date}.', { date: order.promisedDate })}
          {order.supplierRef ? <> {tr("Supplier's reference")}: <bdi className="mono">{order.supplierRef}</bdi></> : null}
        </p>
      ) : (
        <p className="muted small">{tr('Not confirmed by the supplier yet.')}</p>
      )}
      {open && canConfirm && !editing && (
        <div><Button size="sm" variant="outline" onClick={() => setEditing(true)}>{order.promisedDate ? tr('Change the promised date') : tr('The supplier confirmed…')}</Button></div>
      )}
      {open && canConfirm && editing && (
        <div className="form-row">
          <label>
            {tr('Promised delivery date')}
            <DateInput value={date} onChange={(e) => setDate(e.target.value)} onBad={dates.watch('promised')} />
            {/* Input and speed audit: a promised date before today is allowed (records a late supplier) but said at once. */}
            {date && date < todayIn() ? <span className="field-error">{tr('This date is already past: the order will show as late at once.')}</span> : null}
          </label>
          <label>{tr("Supplier's reference (optional)")}<input value={ref} maxLength={60} onChange={(e) => setRef(e.target.value)} /></label>
          <Button size="sm" disabled={busy || !date || dates.blocked} onClick={save}>{tr('Save')}</Button>
          <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>{tr('Cancel')}</Button>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

/** On the purchase orders list, for those who manage orders: whether orders need approval, and from what total. */
export function OrderApprovalSetting({ currency }: { currency: string }) {
  const saved = useLoad(() => api<{ on: boolean; fromMinor: number }>('/v1/purchasing/order-approval'));
  const [on, setOn] = useState<boolean | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (saved.error || !saved.data) return null; // not set up yet (sql/069 not applied) or no access

  const curOn = on ?? saved.data.on;
  const curFrom = from ?? String(saved.data.fromMinor / 100);
  const save = async () => {
    const minor = parseAmount(curFrom || '0');
    if (!Number.isFinite(minor) || minor < 0) {
      setMsg({ ok: false, text: tr('Enter an amount of zero or more.') });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await api('/v1/purchasing/order-approval', { method: 'PUT', body: JSON.stringify({ on: curOn, fromMinor: Math.round(minor * 100) }) });
      saved.reload();
      setOn(null);
      setFrom(null);
      setMsg({ ok: true, text: tr('Saved.') });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form-card stack" style={{ marginBlockStart: '1.5rem' }}>
      <h2 className="related">{tr('Approval of purchase orders')}</h2>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={curOn} onChange={(e) => setOn(e.target.checked)} />
        {tr('New orders need approval by an owner or manager before goods can be received')}
      </label>
      {curOn && (
        <AmountField label={trf('From an order total of ({currency})', { currency })} value={curFrom} onChange={setFrom} />
      )}
      <p className="muted small">{tr('0 means every order. Orders already created keep their state.')}</p>
      <div className="form-actions"><Button size="sm" disabled={busy || (on === null && from === null) || !fieldOk.amount(curFrom)} onClick={save}>{tr('Save')}</Button></div>
      {msg && <p className={msg.ok ? 'success' : 'error'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
    </div>
  );
}
