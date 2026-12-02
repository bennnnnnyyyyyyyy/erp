import { useMemo, useState } from 'react';
import { act, itemOf, onHand } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt } from '../../Shell';
import type { AltProps } from '../kit';
import { bills, expected, itemName, Missing, receivedQty, shortQty, supName, To, Top, useRun, useSort, whName } from './lib';
import { daysTxt, StandWords, standing, useP2O } from './p2oshared';

// bxpo J: Ben's pick D as guided receiving. Three steps down the page: note the supplier's delivery paper, count what arrived on each
// line (short or over is said in words), then confirm. The real receive call (the same one the pick uses) runs only when every line
// is all here, because the sample build receives an order only in full; otherwise the page says what to do. A received order shows
// what came against what was ordered.

type K = 'no' | 'item' | 'qty' | 'diff';

export function PoJ({ d, id, go, reload }: AltProps) {
  const { t, ar } = useP2O();
  const f = useFmt();
  const { busy, run, note } = useRun(reload);
  const s = useSort<K>('no', 'asc');
  const bl = useMemo(() => bills(d), [d]);
  const p = d.pos.find((x) => x.id === id);
  const [count, setCount] = useState<(number | null)[]>(() => p?.lines.map(() => null) ?? []);
  const [dn, setDn] = useState('');
  if (!p) return <Missing go={go} back="/bx/buy/orders" label={t('backToOrders')} />;
  const open = p.status === 'ordered';
  const canReceive = open && !p.past;
  const st = standing(p, bl);
  const wh = p.warehouseId ?? 'w1';
  // On a received order the count is what came (sample: some came short); on an open one, what the person typed.
  const counted = (i: number) => (open ? count[i] ?? null : receivedQty(p, i));
  const diff = (i: number) => { const c = counted(i); return c === null ? null : c - p.lines[i]!.qty; };
  const set = (i: number, v: number | null) => setCount(count.map((c, j) => (j === i ? (v === null ? null : Math.max(0, Math.min(99999, v))) : c)));
  const done = p.lines.filter((_, i) => counted(i) !== null).length;
  const exact = p.lines.filter((_, i) => diff(i) === 0).length;
  const allExact = exact === p.lines.length;
  const rows = s.sort(p.lines.map((l, i) => ({ l, i })), { no: (r) => r.i, item: (r) => itemName(d, r.l.itemId, ar), qty: (r) => r.l.qty, diff: (r) => diff(r.i) ?? -1e9 });
  const value = p.lines.reduce((n, l, i) => n + (counted(i) ?? 0) * l.unitCostMinor, 0);
  const stepAt = !open ? 3 : done < p.lines.length ? 2 : 3;

  const verdict = (i: number) => {
    const x = diff(i);
    if (x === null) return <span className="xp2o-v xp2o-v-wait">{t('notCounted')}</span>;
    if (x === 0) return <span className="xp2o-v xp2o-v-ok"><span className="xp2o-ico" aria-hidden="true"><Icon name="check" size={14} /></span>{t('allHere')}</span>;
    if (x < 0) return <span className="xp2o-v xp2o-v-short"><span className="xp2o-ico" aria-hidden="true"><Icon name="alert" size={14} /></span>{t('shortBy', { n: -x })}</span>;
    return <span className="xp2o-v xp2o-v-over"><span className="xp2o-ico" aria-hidden="true"><Icon name="alert" size={14} /></span>{t('overBy', { n: x })}</span>;
  };
  const stepCls = (n: number) => `xp2o-gstep${stepAt === n ? ' xp2o-now' : ''}${stepAt > n || !open ? ' xp2o-done' : ''}`;

  return (
    <div className="bx-page bx-wide xp2o-page">
      <Top screen="bxpo" go={go} crumbs={[{ label: t('home'), to: '/bx' }, { label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('purchaseOrders'), to: '/bx/buy/orders' }, { label: p.number }]}
        kicker={t('receiveKicker')} title={<>{p.number} · {supName(d, p.supplierId)}</>} badges={<StandWords s={st} fmt={f.short} />}
        sub={t('receiveSub', { wh: whName(d, p), date: f.date(expected(p)) })}
        actions={<>
          {st.bill ? <button type="button" className="bx-btn" onClick={() => go(`/bx/buy/bills/${st.bill!.id}`)}><Icon name="file" size={16} />{t('openBill')}</button> : null}
          <button type="button" className="bx-btn" onClick={() => go('/bx/buy/orders')}>{t('backToOrders')}</button>
        </>} />
      {note}
      {!open ? (
        <p className={`bx-note ${p.status === 'cancelled' ? 'bx-note-info' : st.short ? 'xp2o-note-warn' : 'bx-note-ok'}`} data-part="bxpo.next">
          {p.status === 'cancelled' ? t('jCancelled') : st.short ? t('jReceivedShort', { date: p.receivedAt ? f.date(p.receivedAt) : '—', n: st.short }) : t('jReceivedFull', { date: p.receivedAt ? f.date(p.receivedAt) : '—' })}
        </p>
      ) : p.past ? <p className="bx-note bx-note-info" data-part="bxpo.next">{t('sampleReadOnly')}</p> : (
        <p className="bx-note bx-note-info" data-part="bxpo.next">{t('jHow')}</p>
      )}
      {p.status === 'cancelled' ? null : (
        <div className="xp2o-guide">
          <section className={stepCls(1)} data-part="bxpo.general" aria-labelledby="xp2o-g1">
            <h2 className="bx-h3" id="xp2o-g1"><span className="xp2o-gnum" aria-hidden="true">1</span>{t('g1')}</h2>
            <div className="xp2o-g1">
              <dl className="xp2o-dl">
                <div className="xp2o-pair"><dt>{t('supplier')}</dt><dd><To go={go} to={`/bx/buy/suppliers/${p.supplierId}`}>{supName(d, p.supplierId)}</To></dd></div>
                <div className="xp2o-pair"><dt>{t('receiveInto')}</dt><dd>{whName(d, p)}</dd></div>
                <div className="xp2o-pair"><dt>{t('hDueFull')}</dt><dd>{f.date(expected(p))}</dd></div>
              </dl>
              {open ? (
                <label className="xp2o-field xp2o-field-col"><span>{t('deliveryNote')}</span>
                  <input value={dn} onChange={(e) => setDn(e.target.value.slice(0, 40))} maxLength={40} placeholder={t('deliveryNoteHint')} disabled={!canReceive} /></label>
              ) : null}
            </div>
          </section>
          <section className={stepCls(2)} data-part="bxpo.lines" aria-labelledby="xp2o-g2">
            <div className="xp2o-sechead">
              <h2 className="bx-h3" id="xp2o-g2"><span className="xp2o-gnum" aria-hidden="true">2</span>{open ? t('g2') : t('g2Done')}</h2>
              {canReceive ? <button type="button" className="bx-btn bx-btn-ghost xp2o-btn-sm" onClick={() => setCount(p.lines.map((l) => l.qty))}>{t('allArrived')}</button> : null}
            </div>
            <div className="bx-tablewrap">
              <table className="bx-table xp2o-table">
                <thead><tr>{s.th('no', '#')}{s.th('item', t('item'))}{s.th('qty', t('hQty'), true)}<th scope="col">{open ? t('hCounted') : t('hGotFull')}</th>{s.th('diff', t('hCheck'))}<th scope="col" className="bx-num" title={t('hAfterFull')}>{t('hAfter')}</th></tr></thead>
                <tbody>{rows.map(({ l, i }) => {
                  const it = itemOf(d, l.itemId);
                  const c = counted(i);
                  const x = diff(i);
                  return (
                    <tr key={`${l.itemId}${i}`} className={x !== null && x !== 0 ? 'xp2o-row-warn' : undefined}>
                      <td className="bx-muted">{i + 1}</td>
                      <td>{itemName(d, l.itemId, ar)}<div className="bx-small bx-muted">{it?.sku} · {money(l.unitCostMinor)}</div></td>
                      <td className="bx-num xp2o-nw">{l.qty} <span className="bx-muted">{it?.uom}</span></td>
                      <td>{canReceive ? (
                        <div className="xp2o-stepper">
                          <button type="button" className="bx-icon-btn" onClick={() => set(i, (c ?? l.qty) - 1)} aria-label={t('less', { item: itemName(d, l.itemId, ar) })}>−</button>
                          <input type="number" inputMode="numeric" min={0} max={99999} value={c ?? ''} placeholder="—" onChange={(e) => set(i, e.target.value === '' ? null : Math.round(Number(e.target.value) || 0))}
                            aria-label={t('countedFor', { item: itemName(d, l.itemId, ar) })} />
                          <button type="button" className="bx-icon-btn" onClick={() => set(i, (c ?? l.qty - 1) + 1)} aria-label={t('more', { item: itemName(d, l.itemId, ar) })}>+</button>
                        </div>
                      ) : <span className="xp2o-nw">{c ?? '—'} <span className="bx-muted">{it?.uom}</span></span>}</td>
                      <td>{verdict(i)}</td>
                      <td className="bx-num xp2o-nw">{open ? (c === null ? <span className="bx-muted">—</span> : onHand(d, l.itemId, wh) + c) : <span className="bx-muted">{onHand(d, l.itemId, wh)}</span>}</td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
            {!open && shortQty(p, 0) ? <p className="bx-small bx-muted">{t('sampleShort')}</p> : null}
          </section>
          <section className={stepCls(3)} data-part="bxpo.totals" aria-labelledby="xp2o-g3">
            <h2 className="bx-h3" id="xp2o-g3"><span className="xp2o-gnum" aria-hidden="true">3</span>{t('g3')}</h2>
            <dl className="xp2o-dl">
              <div className="xp2o-pair"><dt>{t('linesCounted')}</dt><dd>{t('xOfY', { x: done, y: p.lines.length })}</dd></div>
              <div className="xp2o-pair"><dt>{t('linesExact')}</dt><dd>{t('xOfY', { x: exact, y: p.lines.length })}</dd></div>
              <div className="xp2o-pair"><dt>{t('valueCounted')}</dt><dd>{money(value)}</dd></div>
            </dl>
            {!open ? <p className="bx-small">{t('jAfter')}</p> : !canReceive ? null : allExact ? (
              <div className="xp2o-confirm">
                <p>{t('jReady', { wh: whName(d, p) })}{dn.trim() ? ` ${t('jWithNote', { dn: dn.trim() })}` : ''}</p>
                <button type="button" className="bx-btn bx-btn-yes" disabled={busy} onClick={() => run(() => act.receive(p.id), dn.trim() ? t('receivedWithNote', { n: p.number, dn: dn.trim() }) : t('receivedDone', { n: p.number }))}>
                  <Icon name="truck" size={16} />{t('receiveAll')}
                </button>
              </div>
            ) : (
              <p className="xp2o-blocked" role="status">
                <span className="xp2o-ico" aria-hidden="true"><Icon name="alert" size={16} /></span>
                {done < p.lines.length ? t('jCountAll', { n: p.lines.length - done }) : t('jNotFull')}
              </p>
            )}
          </section>
        </div>
      )}
      <p className="bx-small bx-muted xp2o-foot" data-part="bxpo.side">{t('jFoot', { days: daysTxt(t, 3) })}</p>
    </div>
  );
}
