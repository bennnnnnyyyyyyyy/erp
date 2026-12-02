import { useState } from 'react';
import { act, type PO } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { expected, gross, PoBadge, supName, Top, usePW, useRun, whName } from './lib';

// bxpos G: NetSuite-style saved search with groups and subtotals, plus its bulk "Receive orders" page: open orders carry a tick box,
// and the ticked ones are received in one go. Group by supplier, warehouse or month.

type By = 'supplier' | 'wh' | 'month';

export function PosG({ d, go, reload }: AltProps) {
  const { t } = usePW();
  const f = useFmt();
  const { busy, run, note } = useRun(reload);
  const [by, setBy] = useState<By>('supplier');
  const [openOnly, setOpenOnly] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [shut, setShut] = useState<string[]>([]);
  const canReceive = (p: PO) => p.status === 'ordered' && !p.past;
  const rows = d.pos.filter((p) => !openOnly || p.status === 'ordered');
  const keyOf = (p: PO) => (by === 'supplier' ? p.supplierId : by === 'wh' ? (p.warehouseId ?? 'w1') : p.createdAt.slice(0, 7));
  const nameOf = (k: string, p: PO) => (by === 'supplier' ? supName(d, k) : by === 'wh' ? whName(d, p) : f.month(k));
  const groups = [...new Set(rows.map(keyOf))].map((k) => ({ k, rows: rows.filter((p) => keyOf(p) === k) }))
    .sort((a, b) => (by === 'month' ? b.k.localeCompare(a.k) : nameOf(a.k, a.rows[0]!).localeCompare(nameOf(b.k, b.rows[0]!))));
  const live = (ps: PO[]) => ps.filter((p) => p.status !== 'cancelled');
  const sel = d.pos.filter((p) => picked.includes(p.id));
  const receivable = rows.filter(canReceive);
  const toggle = (id: string) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  const receiveAll = () => {
    const ids = sel.filter(canReceive).map((p) => p.id);
    run(async () => { for (const id of ids) await act.receive(id); setPicked([]); }, t('receivedN', { n: ids.length }));
  };

  return (
    <div className="bx-page bx-wide">
      <Top screen="bxpos" go={go} crumbs={[{ label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('purchaseOrders') }]} title={t('purchaseOrders')}
        actions={<button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="plus" size={16} />{t('newPo')}</button>} />
      {note}
      <div className="xp-bar" data-part="bxpos.filters">
        <span className="bx-small bx-muted">{t('groupBy')}</span>
        <div className="bx-seg" role="group" aria-label={t('groupBy')} data-part="bxpos.views">
          {(['supplier', 'wh', 'month'] as const).map((x) => <button key={x} type="button" aria-pressed={by === x} onClick={() => setBy(x)}>{t(x === 'supplier' ? 'supplier' : x === 'wh' ? 'warehouse' : 'month')}</button>)}
        </div>
        <label className="xp-tick"><input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />{t('openOnly')}</label>
        <span className="xp-grow" />
        <button type="button" className="bx-btn" disabled={!receivable.length} onClick={() => setPicked(receivable.map((p) => p.id))}>{t('tickAllOpen', { n: receivable.length })}</button>
      </div>
      {sel.length ? (
        <div className="xp-bulk" role="region" aria-label={t('selected')} data-part="bxpos.band">
          <b>{t('nSelected', { n: sel.length })}</b><span className="bx-muted">{whole(sel.reduce((s, p) => s + gross(p), 0))}</span>
          <span className="xp-grow" />
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setPicked([])}>{t('clear')}</button>
          <button type="button" className="bx-btn bx-btn-primary" disabled={busy} onClick={receiveAll}><Icon name="truck" size={16} />{t('receiveSelected')}</button>
        </div>
      ) : null}
      <div className="bx-panel bx-tablewrap" data-part="bxpos.table">
        <table className="bx-table xp-table xp-grouped">
          <thead><tr><th scope="col"><span className="bx-sr">{t('select')}</span></th><th scope="col">{t('number')}</th><th scope="col">{by === 'supplier' ? t('warehouse') : t('supplier')}</th><th scope="col">{t('orderedOn')}</th><th scope="col">{t('expectedOrGot')}</th><th scope="col">{t('status')}</th><th scope="col" className="bx-num">{t('totalVat')}</th></tr></thead>
          {groups.map((g) => {
            const isShut = shut.includes(g.k);
            return (
              <tbody key={g.k}>
                <tr className="xp-group">
                  <th scope="rowgroup" colSpan={6}>
                    <button type="button" className="xp-group-btn" aria-expanded={!isShut} onClick={() => setShut(isShut ? shut.filter((x) => x !== g.k) : [...shut, g.k])}>
                      <Icon name="chevDown" size={14} className={isShut ? 'xp-rot-side' : undefined} />{nameOf(g.k, g.rows[0]!)} <span className="bx-muted">· {t('nOrders', { n: g.rows.length })}</span>
                    </button>
                  </th>
                  <td className="bx-num"><b>{whole(live(g.rows).reduce((s, p) => s + gross(p), 0))}</b></td>
                </tr>
                {isShut ? null : g.rows.map((p) => (
                  <tr key={p.id} className={picked.includes(p.id) ? 'xp-picked' : undefined}>
                    <td>{canReceive(p) ? <input type="checkbox" checked={picked.includes(p.id)} onChange={() => toggle(p.id)} aria-label={t('selectN', { n: p.number })} /> : null}</td>
                    <td><a className="xp-link" href={`/bx/buy/orders/${p.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/orders/${p.id}`); }}>{p.number}</a></td>
                    <td>{by === 'supplier' ? whName(d, p) : supName(d, p.supplierId)}</td>
                    <td className="bx-muted">{f.date(p.createdAt)}</td>
                    <td>{p.receivedAt ? f.date(p.receivedAt) : p.status === 'ordered' ? f.date(expected(p)) : '—'}</td>
                    <td><PoBadge s={p.status} />{p.status === 'ordered' && p.past ? <span className="bx-small bx-muted"> {t('pastShort')}</span> : null}</td>
                    <td className="bx-num">{p.status === 'cancelled' ? <s className="bx-muted">{whole(gross(p))}</s> : whole(gross(p))}</td>
                  </tr>
                ))}
              </tbody>
            );
          })}
          <tfoot><tr><th scope="row" colSpan={6}>{t('grandTotal', { n: rows.length })}</th><td className="bx-num"><b>{whole(live(rows).reduce((s, p) => s + gross(p), 0))}</b></td></tr></tfoot>
        </table>
      </div>
    </div>
  );
}
