import { hasPermission } from '@erp/shared';
import { type ComponentType, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { SessionContext } from '../../../session';
import { api } from '../../../lib/api';
import { type Data, errText, itemOf, type Order, warehouseName } from '../../data';
import { Icon } from '../../icons';
import { type AltProps, useW } from '../kit';
import { SW } from './words';
import './ship.css';

// "Ship now" from a sales order (Ben, 2 Dec 2026: "Ready to ship" ships in one press). Someone who may issue stock
// (inventory.stock.issue) presses Ship now; a short confirm shows what leaves (items, quantities, warehouse); yes issues the
// order's approved stock request (POST /v1/inventory/requests/:id/issue {comment}), the same call and body as the old request page. The database keeps every rule: the request
// must be approved, the stock must be there, the movement is audited. One confirm box serves every order page (withShip, pages.tsx).

type Msg = { ok: boolean; text: string } | null;
type Ask = { o: Order; setMsg: (m: Msg) => void; reload: () => void } | null;
let ask: Ask = null;
const subs = new Set<() => void>();
const set = (a: Ask) => { ask = a; subs.forEach((f) => f()); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

/** Opens the confirm for this order. */
export const askShip = (o: Order, setMsg: (m: Msg) => void, reload: () => void) => set({ o, setMsg, reload });

/** May the signed-in person issue stock? The sample screens (no sign-in) may; the API and the database check again anyway. */
export function useCanIssue() {
  const s = useContext(SessionContext)?.session;
  return !s || hasPermission(s.permissions, 'inventory.stock.issue');
}

export function ShipConfirm({ d }: { d: Data }) {
  const { t, ar } = useW(SW);
  const a = useSyncExternalStore(subscribe, () => ask);
  const [busy, setBusy] = useState(false);
  const yes = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (a) yes.current?.focus(); }, [a]);
  useEffect(() => {
    if (!a) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) set(null); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [a, busy]);
  if (!a) return null;
  const { o } = a;
  const ship = async () => {
    if (!o.requestId) return;
    setBusy(true);
    try { await api(`/v1/inventory/requests/${o.requestId}/issue`, { method: 'POST', body: JSON.stringify({ comment: '' }) }); a.setMsg({ ok: true, text: t('doneShipped', { n: o.number }) }); } catch (e) { a.setMsg({ ok: false, text: t('failed', { why: errText(e) }) }); }
    setBusy(false); set(null); a.reload();
  };
  return (
    <div className="xs-ship-back" role="presentation" onClick={() => !busy && set(null)}>
      <div className="xs-ship" role="dialog" aria-modal="true" aria-labelledby="xs-ship-h" onClick={(e) => e.stopPropagation()}>
        <h2 id="xs-ship-h" className="bx-h3"><Icon name="truck" size={18} />{t('shipTitle', { n: o.number })}</h2>
        <p className="bx-small">{t('shipLeaves', { w: warehouseName(d, o.warehouseId) })}</p>
        <table className="bx-table">
          <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('qty')}</th></tr></thead>
          <tbody>{o.lines.map((l, i) => { const it = itemOf(d, l.itemId); return <tr key={`${l.itemId}${i}`}><td>{(ar ? it?.nameAr : it?.name) ?? l.itemId}</td><td className="bx-num">{l.qty} {it?.uom}</td></tr>; })}</tbody>
        </table>
        <p className="bx-small bx-muted">{t('shipSay')}</p>
        <div className="xs-ship-btns">
          <button ref={yes} type="button" className="bx-btn bx-btn-yes" disabled={busy} onClick={() => void ship()}><Icon name="check" size={16} />{busy ? t('shipping') : t('shipYes')}</button>
          <button type="button" className="bx-btn" disabled={busy} onClick={() => set(null)}>{t('shipNo')}</button>
        </div>
      </div>
    </div>
  );
}

/** An order page with the Ship now confirm beside it. */
export function withShip(P: ComponentType<AltProps>): ComponentType<AltProps> {
  const W = (props: AltProps) => <><P {...props} /><ShipConfirm d={props.d} /></>;
  W.displayName = `withShip(${P.displayName ?? P.name})`;
  return W;
}
