import { useState } from 'react';
import { act, type PO } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { expected, gross, PoBadge, supName, Top, useRun, whName } from './lib';
import { useOW } from './wordsOrders';

// bxpos G: NetSuite-style saved search with groups and subtotals, plus its bulk "Receive orders" page: open orders carry a tick box,
// and the ticked ones are received in one go. Group by supplier, warehouse or month.

type By = 'supplier' | 'wh' | 'month';
type SortKey = 'number' | 'other' | 'date' | 'when' | 'status' | 'total';

export function PosG({ d, go, reload }: AltProps) {
  const { t, n } = useOW();
  const [sort, setSort] = useState<{ k: SortKey; up: boolean }>({ k: 'date', up: false });
  const f = useFmt();
  const { busy, run, note } = useRun(reload);
  const [by, setBy] = useState<By>('supplier');
  const [openOnly, setOpenOnly] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [shut, setShut] = useState<string[]>([]);
  const canReceive = (p: PO) => p.status === 'ordered' && !p.past;
  const rows = d.pos.filter((p) => !openOnly || p.status === 'ordered');
  const keyOf = (p: PO) => (by === 'supplier' ? p.supplierId : by === 'wh' ? (p.warehouseId ?? 'w1') : p.createdAt.slice(0, 7));
  const nameOf = (k: string, p: PO) => (by === 'supplier' ? supName(d, k) : by === 'wh' ? whName(d, p) : `${f.month(k)} ${k.slice(0, 4)}`);
  const whenOf = (p: PO) => p.receivedAt ?? (p.status === 'ordered' ? expected(p) : '');
  const statusRank = (p: PO) => (p.status === 'ordered' ? 0 : p.status === 'received' ? 1 : 2);
  const otherOf = (p: PO) => (by === 'supplier' ? whName(d, p) : supName(d, p.supplierId));
  const cmp = (a: PO, b: PO) => {
    const v = sort.k === 'number' ? a.number.localeCompare(b.number) : sort.k === 'other' ? otherOf(a).localeCompare(otherOf(b)) : sort.k === 'when' ? whenOf(a).localeCompare(whenOf(b))
      : sort.k === 'status' ? statusRank(a) - statusRank(b) : sort.k === 'total' ? gross(a) - gross(b) : a.createdAt.localeCompare(b.createdAt);
    return (sort.up ? v : -v) || b.createdAt.localeCompare(a.createdAt);
  };
  const groups = [...new Set(rows.map(keyOf))].map((k) => ({ k, rows: rows.filter((p) => keyOf(p) === k).sort(cmp) }))
    .sort((a, b) => (by === 'month' ? b.k.localeCompare(a.k) : nameOf(a.k, a.rows[0]!).localeCompare(nameOf(b.k, b.rows[0]!))));
  const live = (ps: PO[]) => ps.filter((p) => p.status !== 'cancelled');
  const sel = d.pos.filter((p) => picked.includes(p.id));
  const receivable = rows.filter(canReceive);
  const toggle = (id: string) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  const receiveAll = () => {
    const ids = sel.filter(canReceive).map((p) => p.id);
    run(async () => { for (const id of ids) await act.receive(id); setPicked([]); }, t('receivedN', { orders: n('order', ids.length) }));
  };

  const th = (k: SortKey, label: string, num = false) => (
    <th scope="col" className={num ? 'bx-num' : undefined} aria-sort={sort.k === k ? (sort.up ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="xp-o-sort" onClick={() => setSort({ k, up: sort.k === k ? !sort.up : k !== 'date' && k !== 'total' })}>{label}<span className="xp-o-arrow" aria-hidden="true">{sort.k === k ? (sort.up ? '▲' : '▼') : '↕'}</span></button>
    </th>
  );

  return (
    <div className="bx-page xp-o-page bx-wide">
      <Top screen="bxpos" go={go} crumbs={[{ label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('purchaseOrders') }]} title={t('purchaseOrders')}
        actions={<button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="plus" size={16} />{t('newPo')}</button>} />
      {note}
      <div className="xp-o-bar" data-part="bxpos.filters">
        <span className="bx-small bx-muted">{t('groupBy')}</span>
        <div className="bx-seg" role="group" aria-label={t('groupBy')} data-part="bxpos.views">
          {(['supplier', 'wh', 'month'] as const).map((x) => <button key={x} type="button" aria-pressed={by === x} onClick={() => setBy(x)}>{t(x === 'supplier' ? 'supplier' : x === 'wh' ? 'warehouse' : 'month')}</button>)}
        </div>
        <label className="xp-o-tick"><input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />{t('openOnly')}</label>
        <span className="xp-o-grow" />
        <button type="button" className="bx-btn" disabled={!receivable.length} onClick={() => setPicked(receivable.map((p) => p.id))}>{t('tickAllOpen', { n: receivable.length })}</button>
      </div>
      {sel.length ? (
        <div className="xp-o-bulk" role="region" aria-label={t('selected')} data-part="bxpos.band">
          <b>{t('nSelected', { n: n('order', sel.length) })}</b><span className="bx-muted">{whole(sel.reduce((s, p) => s + gross(p), 0))}</span>
          <span className="xp-o-grow" />
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setPicked([])}>{t('clear')}</button>
          <button type="button" className="bx-btn bx-btn-primary" disabled={busy} onClick={receiveAll}><Icon name="truck" size={16} />{t('receiveSelected')}</button>
        </div>
      ) : null}
      <div className="bx-panel bx-tablewrap" data-part="bxpos.table">
        <table className="bx-table xp-o-table xp-o-grouped">
          <thead><tr><th scope="col" className="xp-o-tick"><span className="bx-sr">{t('select')}</span></th>{th('number', t('number'))}{th('other', by === 'supplier' ? t('warehouse') : t('supplier'))}{th('date', t('orderedOn'))}{th('when', t('expectedOrGot'))}{th('status', t('status'))}{th('total', t('totalVat'), true)}</tr></thead>
          {groups.map((g) => {
            const isShut = shut.includes(g.k);
            return (
              <tbody key={g.k}>
                <tr className="xp-o-group">
                  <th scope="rowgroup" colSpan={6}>
                    <button type="button" className="xp-o-group-btn" aria-expanded={!isShut} onClick={() => setShut(isShut ? shut.filter((x) => x !== g.k) : [...shut, g.k])}>
                      <Icon name="chevDown" size={14} className={isShut ? 'xp-o-rot-side' : undefined} />{nameOf(g.k, g.rows[0]!)} <span className="bx-muted">· {n('order', g.rows.length)}</span>
                    </button>
                  </th>
                  <td className="bx-num"><b>{whole(live(g.rows).reduce((s, p) => s + gross(p), 0))}</b></td>
                </tr>
                {isShut ? null : g.rows.map((p) => (
                  <tr key={p.id} className={picked.includes(p.id) ? 'xp-o-picked' : undefined}>
                    <td className="xp-o-tick">{canReceive(p) ? <input type="checkbox" checked={picked.includes(p.id)} onChange={() => toggle(p.id)} aria-label={t('selectN', { n: p.number })} /> : null}</td>
                    <td><a className="xp-o-link" href={`/bx/buy/orders/${p.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/orders/${p.id}`); }}>{p.number}</a></td>
                    <td>{by === 'supplier' ? whName(d, p) : supName(d, p.supplierId)}</td>
                    <td className="bx-muted xp-o-date">{f.date(p.createdAt)}</td>
                    <td className="xp-o-date">{p.receivedAt ? f.date(p.receivedAt) : p.status === 'ordered' ? f.date(expected(p)) : '—'}</td>
                    <td><PoBadge s={p.status} />{p.status === 'ordered' && p.past ? <span className="bx-small bx-muted"> {t('pastShort')}</span> : null}</td>
                    <td className="bx-num">{p.status === 'cancelled' ? <s className="bx-muted">{whole(gross(p))}</s> : whole(gross(p))}</td>
                  </tr>
                ))}
              </tbody>
            );
          })}
          <tfoot><tr><th scope="row" colSpan={6}>{t('totalOfN', { orders: n('order', live(rows).length) })}</th><td className="bx-num"><b>{whole(live(rows).reduce((s, p) => s + gross(p), 0))}</b></td></tr></tfoot>
        </table>
      </div>
      <p className="bx-small bx-muted xp-o-foot">{t('groupSubNote')} {t('sortHint')}</p>
    </div>
  );
}
