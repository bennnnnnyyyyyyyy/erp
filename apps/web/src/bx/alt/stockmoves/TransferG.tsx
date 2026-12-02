import { Icon } from '../../icons';
import { money } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { SortTh, useSort } from '../sales/shared';
import { Badge, call, gateOf, GateLine, itemName, Note, person, Route, To, TR, uom, useRun, wh } from './common';
import { allTransfers, reasonOf } from './facts';
import { costOf, Kv, lineValue, stockAt, TrSteps, useC } from './s2cshared';

// Transfer, version G: Ben's pick B, pushed further. The steps run across the top with the days in transit; one action sits beside
// them (decide, send or receive, the same calls as the pick), or one line that says why there is none. The lines sort and show the
// stock now at both ends, so the person who sends or receives sees what it does. "The rules" are said once, in one line, near the
// action. The pick's wrong "this customer pays on time" text is gone.
type Col = 'item' | 'qty' | 'from' | 'to' | 'value';

export function TransferG({ d, id, go, reload }: AltProps) {
  const { t, ar, f } = useC();
  const r = useRun(reload);
  const s = useSort<Col>('value');
  const x = allTransfers(d).find((k) => k.id === id);
  if (!x) return <div className="bx-page"><p className="bx-empty">{t('notFound')}</p><button type="button" className="bx-btn" onClick={() => go('/bx/stock/transfers')}>{t('backToTransfers')}</button></div>;
  const gate = gateOf(x);
  const from = wh(d, x.fromWarehouseId);
  const to = wh(d, x.toWarehouseId);
  const rows = s.by(x.lines, (l, k) => (k === 'item' ? itemName(d, l.itemId, ar) : k === 'qty' ? l.qty : k === 'from' ? stockAt(d, l.itemId, x.fromWarehouseId) : k === 'to' ? stockAt(d, l.itemId, x.toWarehouseId) : l.qty * costOf(l.itemId)));
  const th = (c: Col, label: Parameters<typeof t>[0], num = false) => <SortTh col={c} s={s.s} press={s.press} label={t(label)} num={num} text={c === 'item'} />;
  const act = x.past ? null
    : x.status === 'submitted' && gate === 'decide' ? <>
      <button type="button" className="bx-btn bx-btn-yes" disabled={r.busy} onClick={() => void r.run(() => call.decideTransfer(x.id, 'approve'), t('doneApproved', { n: x.number }))}><Icon name="check" size={16} />{t('approve')}</button>
      <button type="button" className="bx-btn bx-btn-no" disabled={r.busy} onClick={() => void r.run(() => call.decideTransfer(x.id, 'reject'), t('doneRejected', { n: x.number }))}><Icon name="x" size={16} />{t('reject')}</button></>
      : x.status === 'approved' ? <button type="button" className="bx-btn bx-btn-primary" disabled={r.busy} onClick={() => void r.run(() => call.stepTransfer(x.id, 'dispatch'), t('doneSent', { n: x.number }))}><Icon name="truck" size={16} />{t('sendNow', { from })}</button>
        : x.status === 'dispatched' ? <button type="button" className="bx-btn bx-btn-primary" disabled={r.busy} onClick={() => void r.run(() => call.stepTransfer(x.id, 'receive'), t('doneGot', { n: x.number }))}><Icon name="box" size={16} />{t('receiveAt', { to })}</button>
          : null;

  return (
    <div className="bx-page bx-wide xs2c-page">
      <header data-part="bxtransfer.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('stock') }, { label: t('transfers'), to: '/bx/stock/transfers' }, { label: x.number }]} />
        <div className="xs2c-title"><h1 className="bx-h1">{x.number}</h1><Badge map={TR} s={x.status} /></div>
        <p className="xs2c-sub"><Route from={from} to={to} /> · {reasonOf(x, ar)}</p>
      </header>
      <section className="bx-panel xs2c-next" data-part="bxtransfer.next">
        <TrSteps x={x} />
        <div className="xs2c-next-act" data-part="bxtransfer.actions">
          {act}
          {x.past ? <GateLine gate="past" who="" kind="transfer" /> : x.status === 'submitted' && gate !== 'decide' ? <GateLine gate={gate} who="" kind="transfer" /> : null}
          {!act && !x.past && x.status !== 'submitted' ? <p className="bx-small bx-muted">{t('nothingMore')}</p> : null}
          <p className="bx-small bx-muted xs2c-rule">{t('ruleLine')}</p>
        </div>
      </section>
      <Note msg={r.msg} />
      <div className="xs2c-grid">
        <section className="bx-panel" data-part="bxtransfer.lines">
          <div className="bx-tablewrap">
            <table className="bx-table xs2c-table">
              <thead><tr>{th('item', 'item')}{th('qty', 'qty', true)}{th('from', 'stockFromNow', true)}{th('to', 'stockToNow', true)}{th('value', 'valueAtCost', true)}</tr></thead>
              <tbody>{rows.map((l, i) => (
                <tr key={`${l.itemId}${i}`}>
                  <td><To go={go} to={`/bx/stock/items/${l.itemId}`}>{itemName(d, l.itemId, ar)}</To></td>
                  <td className="bx-num"><b>{l.qty}</b> {uom(d, l.itemId)}</td>
                  <td className="bx-num">{stockAt(d, l.itemId, x.fromWarehouseId)}{x.status !== 'received' && x.status !== 'dispatched' && stockAt(d, l.itemId, x.fromWarehouseId) < l.qty ? <small className="xs2c-sub bx-bad">{t('notEnough')}</small> : null}</td>
                  <td className="bx-num">{stockAt(d, l.itemId, x.toWarehouseId)}</td>
                  <td className="bx-num">{money(l.qty * costOf(l.itemId))}</td>
                </tr>
              ))}</tbody>
              <tfoot><tr><td>{t('linesN', { n: x.lines.length })}</td><td /><td /><td /><td className="bx-num">{money(lineValue(x.lines))}</td></tr></tfoot>
            </table>
          </div>
        </section>
        <aside className="bx-panel bx-pad" data-part="bxtransfer.side">
          <dl className="xs2c-kvs">
            <Kv k={t('askedBy')} v={person(x.requesterId, ar)} />
            <Kv k={t('askedOn')} v={f.date(x.createdAt)} />
            <Kv k={t('from')} v={from} />
            <Kv k={t('to')} v={to} />
            <Kv k={t('valueAtCost')} v={money(lineValue(x.lines))} />
          </dl>
        </aside>
      </div>
      <p className="bx-small bx-muted">{x.past ? t('pastNote') : t('costNote')}</p>
    </div>
  );
}
