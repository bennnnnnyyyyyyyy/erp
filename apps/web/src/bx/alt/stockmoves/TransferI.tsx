import { useState } from 'react';
import { Icon } from '../../icons';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { Badge, call, itemName, Note, Route, TR, uom, useRun, wh } from './common';
import { allTransfers } from './facts';
import { stockAt, TrSteps, useC } from './s2cshared';

// Transfer, version I: receive it, guided. At the receiving branch, count each line as it comes off the truck (− / + or type it);
// each line says "All here", "Short by N" or "N too many" in words, and the stock at the branch after receiving. Receiving uses the
// pick's real call, and only when every line is all here: the app has no part-receipt yet, so a short line says to call the sending
// branch first. Not yet sent, or already received, the page says so and shows what was sent.

export function TransferI({ d, id, go, reload }: AltProps) {
  const { t, ar } = useC();
  const r = useRun(reload);
  const x = allTransfers(d).find((k) => k.id === id);
  const [got, setGot] = useState<Record<number, number>>({});
  if (!x) return <div className="bx-page"><p className="bx-empty">{t('notFound')}</p><button type="button" className="bx-btn" onClick={() => go('/bx/stock/transfers')}>{t('backToTransfers')}</button></div>;
  const can = !x.past && x.status === 'dispatched';
  const to = wh(d, x.toWarehouseId);
  const counted = (i: number) => got[i];
  const set = (i: number, v: number) => setGot({ ...got, [i]: Math.max(0, Math.min(99999, Math.round(v))) });
  const allIn = x.lines.every((l, i) => counted(i) === l.qty);
  const doneN = x.lines.filter((_, i) => counted(i) !== undefined).length;
  const state = x.status === 'received' ? t('recvDone') : x.status === 'dispatched' ? (x.past ? t('pastRead') : t('recvNow', { to })) : x.status === 'rejected' || x.status === 'cancelled' ? t('recvStopped') : t('recvNotYet');

  return (
    <div className="bx-page bx-wide xs2c-page">
      <header data-part="bxtransfer.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('stock') }, { label: t('transfers'), to: '/bx/stock/transfers' }, { label: x.number }]} />
        <p className="bx-kicker">{t('receiveKicker')}</p>
        <div className="xs2c-title"><h1 className="bx-h1">{x.number}</h1><Badge map={TR} s={x.status} /></div>
        <p className="xs2c-sub"><Route from={wh(d, x.fromWarehouseId)} to={to} /></p>
      </header>
      <div className="bx-panel xs2c-stepwrap" data-part="bxtransfer.next"><TrSteps x={x} /></div>
      <p className="xs2c-say">{state}</p>
      <section className="bx-panel" data-part="bxtransfer.lines">
        <div className="bx-tablewrap">
          <table className="bx-table xs2c-table">
            <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('sentQty')}</th>{can ? <th scope="col">{t('countedHere')}</th> : null}<th scope="col">{t('check')}</th><th scope="col" className="bx-num">{t('stockAfter', { to })}</th></tr></thead>
            <tbody>{x.lines.map((l, i) => {
              const c = counted(i);
              const diff = c === undefined ? null : c - l.qty;
              const after = stockAt(d, l.itemId, x.toWarehouseId) + (x.status === 'received' ? 0 : c ?? l.qty);
              return (
                <tr key={`${l.itemId}${i}`} className={diff ? 'xs2c-r-bad' : undefined}>
                  <td>{itemName(d, l.itemId, ar)}</td>
                  <td className="bx-num">{l.qty} {uom(d, l.itemId)}</td>
                  {can ? <td><div className="xs2c-step-in">
                    <button type="button" className="bx-btn bx-btn-ghost" aria-label={t('less')} onClick={() => set(i, (c ?? l.qty) - 1)}>−</button>
                    <input inputMode="numeric" aria-label={t('countedOf', { item: itemName(d, l.itemId, ar) })} value={c ?? ''} placeholder="—" onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); if (v === '') { const n = { ...got }; delete n[i]; setGot(n); } else set(i, Number(v)); }} />
                    <button type="button" className="bx-btn bx-btn-ghost" aria-label={t('more')} onClick={() => set(i, (c ?? l.qty - 1) + 1)}>+</button>
                    <button type="button" className="bx-btn bx-btn-ghost xs2c-allbtn" onClick={() => set(i, l.qty)}>{t('allHereBtn')}</button>
                  </div></td> : null}
                  <td>{!can ? <span className="bx-muted">{x.status === 'received' ? t('cameAll') : '—'}</span> : diff === null ? <span className="bx-muted">{t('notCounted')}</span> : diff === 0 ? <span className="xs2c-ok"><span className="xs2c-ic"><Icon name="check" size={13} /></span>{t('allHere')}</span> : <span className="bx-bad"><span className="xs2c-ic"><Icon name="alert" size={13} /></span>{diff < 0 ? t('shortBy', { n: -diff }) : t('tooMany', { n: diff })}</span>}</td>
                  <td className="bx-num">{after}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      </section>
      {can ? (
        <section className="bx-panel bx-pad xs2c-confirm" data-part="bxtransfer.actions">
          <p><b>{t('countedNofM', { n: doneN, m: x.lines.length })}</b></p>
          {allIn
            ? <button type="button" className="bx-btn bx-btn-yes" disabled={r.busy} onClick={() => void r.run(() => call.stepTransfer(x.id, 'receive'), t('doneGot', { n: x.number }))}><Icon name="check" size={16} />{t('receiveAt', { to })}</button>
            : <p className="bx-small">{doneN < x.lines.length ? t('countFirst') : t('notAllHere')}</p>}
        </section>
      ) : null}
      <Note msg={r.msg} />
      <p className="bx-small bx-muted">{t('partNote')}</p>
    </div>
  );
}
