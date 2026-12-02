import { useState } from 'react';
import { act, itemOf, onHand, PEOPLE, poTotal, vatOf } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt } from '../../Shell';
import type { AltProps } from '../kit';
import { bills, chev, costHistory, expected, gross, itemName, Missing, PoBadge, receivedQty, supName, termsOf, Top, useRun, whName } from './lib';
import { useOW } from './wordsOrders';

// bxpo F: Business Central-style receiving in place. The order's lines carry a "quantity to receive" column the person fills in, and
// the receipt is posted from the order itself; the supplier's delivery note number goes with it. A side box shows the picked line's
// item: stock in this warehouse, the reorder level and what we paid before.

export function PoF({ d, id, go, reload }: AltProps) {
  const { t, ar, n } = useOW();
  const f = useFmt();
  const { busy, run, note, setMsg } = useRun(reload);
  const p = d.pos.find((x) => x.id === id);
  const [qty, setQty] = useState<number[]>(() => p?.lines.map((l) => (p.status === 'ordered' ? l.qty : 0)) ?? []);
  const [pick, setPick] = useState(0);
  const [dn, setDn] = useState('');
  if (!p) return <Missing go={go} back="/bx/buy/orders" label={t('backToOrders')} />;
  const all = d.pos;
  const at = all.indexOf(p);
  const prev = all[at - 1];
  const next = all[at + 1];
  const open = p.status === 'ordered' && !p.past;
  const full = p.lines.every((l, i) => qty[i] === l.qty);
  const none = qty.every((q) => !q);
  const bill = bills(d).find((b) => b.po.id === p.id);
  const line = p.lines[pick] ?? p.lines[0]!;
  const it = itemOf(d, line.itemId);
  const wh = p.warehouseId ?? 'w1';
  const have = onHand(d, line.itemId, wh);
  const hist = costHistory(d, p.supplierId, line.itemId);
  const who = p.createdBy ? PEOPLE[p.createdBy] : undefined;
  const post = () => {
    if (none) { setMsg({ ok: false, text: t('nothingToReceive') }); return; }
    if (!full) { setMsg({ ok: false, text: t('partNotYet') }); return; }
    run(() => act.receive(p.id), dn.trim() ? t('receivedWithNote', { n: p.number, dn: dn.trim() }) : t('receivedDone', { n: p.number }));
  };

  return (
    <div className="bx-page xp-o-page bx-wide">
      <Top screen="bxpo" go={go} crumbs={[{ label: t('purchaseOrders'), to: '/bx/buy/orders' }, { label: p.number }]} kicker={t('purchaseOrder')}
        title={<>{p.number} · {supName(d, p.supplierId)}</>} badges={<PoBadge s={p.status} />}
        actions={<>
          <button type="button" className="bx-icon-btn" disabled={!prev} onClick={() => prev && go(`/bx/buy/orders/${prev.id}`)} aria-label={t('prev')} title={t('prev')}><Icon name={chev(ar, 'back')} /></button>
          <button type="button" className="bx-icon-btn" disabled={!next} onClick={() => next && go(`/bx/buy/orders/${next.id}`)} aria-label={t('next')} title={t('next')}><Icon name={chev(ar, 'fwd')} /></button>
          {open ? <button type="button" className="bx-btn bx-btn-primary" disabled={busy} onClick={post}><Icon name="truck" size={16} />{t('postReceipt')}</button> : null}
          {bill ? <button type="button" className="bx-btn" onClick={() => go(`/bx/buy/bills/${bill.id}`)}><Icon name="file" size={16} />{t('openBill')}</button> : null}
        </>} />
      {note}
      <div className="xp-o-bc">
        <div className="xp-o-bc-main">
          <section className="bx-panel xp-o-fast" data-part="bxpo.general">
            <h2 className="bx-h3">{t('general')}</h2>
            <dl className="xp-o-grid-dl">
              <div><dt>{t('supplier')}</dt><dd>{supName(d, p.supplierId)}</dd></div>
              <div><dt>{t('orderedOn')}</dt><dd>{f.date(p.createdAt)}</dd></div>
              <div><dt>{t('expectedOn')}</dt><dd>{f.date(expected(p))}</dd></div>
              <div><dt>{t('deliverTo')}</dt><dd>{whName(d, p)}</dd></div>
              <div><dt>{t('orderedBy')}</dt><dd>{who ? (ar ? who.nameAr : who.name) : '—'}</dd></div>
              <div><dt>{t('paymentTerms')}</dt><dd>{n('day', termsOf(p.supplierId))}</dd></div>
            </dl>
          </section>
          <section className="bx-panel xp-o-fast" data-part="bxpo.lines">
            <div className="xp-o-fast-head">
              <h2 className="bx-h3">{t('lines')}</h2>
              {open ? <span className="xp-o-grow" /> : null}
              {open ? <>
                <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setQty(p.lines.map((l) => l.qty))}>{t('fillAll')}</button>
                <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setQty(p.lines.map(() => 0))}>{t('clearAll')}</button>
              </> : null}
            </div>
            <div className="bx-tablewrap">
              <table className="bx-table xp-o-table xp-o-pickable">
                <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('ordered')}</th><th scope="col" className="bx-num">{t('qtyToReceive')}</th><th scope="col" className="bx-num">{t('received')}</th><th scope="col" className="bx-num">{t('qtyToBill')}</th><th scope="col" className="bx-num">{t('unitCost')}</th><th scope="col" className="bx-num">{t('lineTotal')}</th></tr></thead>
                <tbody>{p.lines.map((l, i) => {
                  const got = receivedQty(p, i);
                  return (
                    <tr key={`${l.itemId}${i}`} className={pick === i ? 'sel' : undefined} onClick={() => setPick(i)}>
                      <td><button type="button" className="xp-o-linkbtn" aria-pressed={pick === i} onClick={() => setPick(i)}>{itemName(d, l.itemId, ar)}</button><div className="bx-small bx-muted">{itemOf(d, l.itemId)?.sku}</div></td>
                      <td className="bx-num">{l.qty} <span className="bx-muted">{itemOf(d, l.itemId)?.uom}</span></td>
                      <td className="bx-num">{open
                        ? <input className="xp-o-qty" type="number" min={0} max={l.qty} value={qty[i] ?? 0} aria-label={t('qtyToReceiveFor', { item: itemName(d, l.itemId, ar) })}
                            onChange={(e) => { const v = Math.max(0, Math.min(l.qty, Number(e.target.value) || 0)); setQty(qty.map((q, j) => (j === i ? v : q))); }} onClick={(e) => e.stopPropagation()} />
                        : <span className="bx-muted">0</span>}</td>
                      <td className="bx-num">{got}{got < l.qty && p.status === 'received' ? <span className="xp-o-short bx-small"> −{l.qty - got}</span> : null}</td>
                      <td className="bx-num">{p.status === 'received' && !bill ? got : 0}</td>
                      <td className="bx-num">{money(l.unitCostMinor)}</td>
                      <td className="bx-num">{money(l.qty * l.unitCostMinor)}</td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
            {open ? (
              <div className="xp-o-receive-form">
                <label>{t('deliveryNote')}<input value={dn} onChange={(e) => setDn(e.target.value)} placeholder={t('deliveryNoteHint')} /></label>
                <p className="bx-small bx-muted">{full ? t('willReceiveAll') : none ? t('nothingToReceive') : t('partNotYet')}</p>
              </div>
            ) : p.past && p.status === 'ordered' ? <p className="bx-note bx-note-info">{t('pastPo')}</p> : null}
            <dl className="xp-o-totals" data-part="bxpo.totals">
              <div><dt>{t('beforeVat')}</dt><dd>{money(poTotal(p))}</dd></div>
              <div><dt>{t('vat14')}</dt><dd>{money(vatOf(poTotal(p)))}</dd></div>
              <div className="xp-o-grand"><dt>{t('total')}</dt><dd>{money(gross(p))}</dd></div>
            </dl>
          </section>
        </div>
        <aside className="xp-o-factbox" data-part="bxpo.side" aria-label={t('itemDetails')}>
          <section className="bx-panel xp-o-fast">
            <h2 className="bx-h3">{t('itemDetails')}</h2>
            <p><b>{itemName(d, line.itemId, ar)}</b> <span className="bx-muted bx-small">{it?.sku}</span></p>
            <dl className="xp-o-dl xp-o-dl-tight">
              <div><dt>{t('onHandIn', { wh: whName(d, p) })}</dt><dd>{have} {it?.uom}</dd></div>
              <div><dt>{t('reorderLevel')}</dt><dd>{it?.reorderLevel ?? '—'}</dd></div>
              <div><dt>{t('afterReceipt')}</dt><dd>{have + (open ? (qty[pick] ?? 0) : 0)} {it?.uom}</dd></div>
            </dl>
            {it?.reorderLevel != null && have <= it.reorderLevel ? <p className="xp-o-flag warn"><Icon name="alert" size={14} />{t('lowStock')}</p> : null}
          </section>
          <section className="bx-panel xp-o-fast">
            <h2 className="bx-h3">{t('pricePaidBefore')}</h2>
            {hist.length ? <ul className="xp-o-plain">{hist.slice(-4).reverse().map((h) => <li key={h.po.id + h.at}><span>{f.short(h.at)} · {h.po.number}</span><b className="bx-num">{money(h.cost)}</b></li>)}</ul> : <p className="bx-muted">{t('none')}</p>}
          </section>
        </aside>
      </div>
    </div>
  );
}
