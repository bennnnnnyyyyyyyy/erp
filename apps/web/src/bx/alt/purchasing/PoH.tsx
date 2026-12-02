import { useMemo } from 'react';
import { act, itemOf, PEOPLE, poTotal, SUPPLIER_FACTS, vatOf } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { bills, chev, DAY, daysFrom, expected, gross, itemName, Missing, receivedQty, shortQty, supName, To, Top, useRun, useSort, whName } from './lib';
import { CostCompare, daysTxt, lastCostBefore, Pair, StandWords, standing, termsDays, useP2O } from './p2oshared';

// bxpo H: Ben's pick D with the critique fixed. The steps across the page (ordered, received, billed, paid) with their dates; one
// money verdict with its date ("We owe EGP 8,078 on this order, due 4 Jan (in 33 days)"); the lines with ordered, received and still to
// come, a progress bar in words, and the cost against last time; its bill and its state at the side. Receive uses the pick's real call.

type K = 'no' | 'item' | 'qty' | 'got' | 'cost' | 'total';

export function PoH({ d, id, go, reload }: AltProps) {
  const { t, ar } = useP2O();
  const f = useFmt();
  const { busy, run, note } = useRun(reload);
  const s = useSort<K>('no', 'asc');
  const bl = useMemo(() => bills(d), [d]);
  const p = d.pos.find((x) => x.id === id);
  if (!p) return <Missing go={go} back="/bx/buy/orders" label={t('backToOrders')} />;
  const at = d.pos.indexOf(p);
  const prev = d.pos[at - 1];
  const next = d.pos[at + 1];
  const st = standing(p, bl);
  const bill = st.bill;
  const canReceive = p.status === 'ordered' && !p.past;
  const terms = termsDays(p.supplierId);
  const owed = SUPPLIER_FACTS[p.supplierId]?.owedMinor ?? 0;
  const who = p.createdBy ? PEOPLE[p.createdBy] : undefined;
  const inDays = (n: number) => (n === 0 ? t('todayWord') : n > 0 ? t('inDays', { days: daysTxt(t, n) }) : t('daysAgo', { days: daysTxt(t, n) }));

  // One money verdict, with its date.
  let verdict: string;
  if (p.status === 'cancelled') verdict = t('vCancelledPo');
  else if (p.status === 'ordered') verdict = t('vNothingYet', { amount: whole(gross(p)), terms: daysTxt(t, terms), date: f.date(new Date(new Date(expected(p)).getTime() + terms * DAY).toISOString()) });
  else if (!bill || bill.status === 'paid') verdict = bill?.paidAt ? t('vPaid', { amount: whole(gross(p)), date: f.date(bill.paidAt) }) : t('vPaidNoDate', { amount: whole(gross(p)) });
  else verdict = t(bill.status === 'overdue' ? 'vOweLate' : 'vOwe', { amount: whole(bill.openMinor), date: f.date(bill.due), when: inDays(daysFrom(bill.due)) });
  const nextStep = p.status === 'ordered'
    ? (st.stage === 'late' ? t('nLate', { wh: whName(d, p), date: f.date(expected(p)), when: inDays(st.days) }) : t('nArrive', { wh: whName(d, p), date: f.date(expected(p)), when: inDays(st.days) }))
    : p.status === 'cancelled' ? t('nNothing') : bill && bill.status !== 'paid' ? t('nPay') : t('nDone');

  const steps = [
    { k: 'sOrdered', done: true, date: f.date(p.createdAt) },
    { k: 'sReceived', done: p.status === 'received', date: p.receivedAt ? f.date(p.receivedAt) : p.status === 'ordered' ? t('expectedOn', { date: f.date(expected(p)) }) : '—' },
    { k: 'sBilled', done: !!bill, date: bill ? f.date(bill.date) : '—' },
    { k: 'sPaid', done: bill?.status === 'paid', date: bill?.status === 'paid' && bill.paidAt ? f.date(bill.paidAt) : bill ? t('dueOn', { date: f.date(bill.due) }) : '—' },
  ] as const;
  const nowAt = p.status === 'cancelled' ? -1 : steps.findIndex((x) => !x.done);

  const lines = p.lines.map((l, i) => ({ l, i, got: receivedQty(p, i), short: shortQty(p, i), before: lastCostBefore(d, p, l.itemId) }));
  const rows = s.sort(lines, { no: (r) => r.i, item: (r) => itemName(d, r.l.itemId, ar), qty: (r) => r.l.qty, got: (r) => (r.l.qty ? r.got / r.l.qty : 0), cost: (r) => r.l.unitCostMinor, total: (r) => r.l.qty * r.l.unitCostMinor });
  const ordered = p.lines.reduce((n, l) => n + l.qty, 0);
  const got = lines.reduce((n, r) => n + r.got, 0);

  return (
    <div className="bx-page bx-wide xp2o-page">
      <Top screen="bxpo" go={go} crumbs={[{ label: t('home'), to: '/bx' }, { label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('purchaseOrders'), to: '/bx/buy/orders' }, { label: p.number }]}
        kicker={t('purchaseOrder')} title={<>{p.number} · {supName(d, p.supplierId)}</>} badges={<StandWords s={st} fmt={f.short} />}
        actions={<>
          {canReceive ? <button type="button" className="bx-btn bx-btn-primary" disabled={busy} onClick={() => run(() => act.receive(p.id), t('receivedDone', { n: p.number }))}><Icon name="truck" size={16} />{t('receiveGoods')}</button> : null}
          {bill ? <button type="button" className={`bx-btn${canReceive ? '' : ' bx-btn-primary'}`} onClick={() => go(`/bx/buy/bills/${bill.id}`)}><Icon name="file" size={16} />{t('openBill')}</button> : null}
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
          <span className="xp2o-pager">
            <button type="button" className="bx-icon-btn" disabled={!prev} onClick={() => prev && go(`/bx/buy/orders/${prev.id}`)} aria-label={t('prev')} title={t('prev')}><Icon name={chev(ar, 'back')} /></button>
            <span className="bx-small bx-muted">{t('nOfM', { n: at + 1, m: d.pos.length })}</span>
            <button type="button" className="bx-icon-btn" disabled={!next} onClick={() => next && go(`/bx/buy/orders/${next.id}`)} aria-label={t('next')} title={t('next')}><Icon name={chev(ar, 'fwd')} /></button>
          </span>
        </>} />
      {note}
      <ol className="xp2o-steps" aria-label={t('steps')}>
        {steps.map((x, i) => (
          <li key={x.k} className={`xp2o-step${x.done ? ' xp2o-done' : ''}${i === nowAt ? ' xp2o-now' : ''}`} aria-current={i === nowAt ? 'step' : undefined}>
            <span className="xp2o-step-mark" aria-hidden="true">{x.done ? <Icon name="check" size={14} /> : i + 1}</span>
            <span className="xp2o-step-txt"><b>{t(x.k)}</b><span className="bx-small">{x.done ? t('stepDone') : i === nowAt ? t('stepNow') : t('stepLater')} · {x.date}</span></span>
          </li>
        ))}
      </ol>
      <section className={`xp2o-verdict${st.stage === 'late' || st.stage === 'billLate' ? ' xp2o-verdict-bad' : st.stage === 'arriving' || st.stage === 'toPay' ? ' xp2o-verdict-act' : ''}`} data-part="bxpo.next">
        <p className="xp2o-verdict-main">{verdict}</p>
        <p className="bx-small"><b>{t('nextStep')}</b> {nextStep}</p>
        {p.past && p.status === 'ordered' ? <p className="bx-small bx-muted">{t('sampleReadOnly')}</p> : null}
      </section>
      <div className="xp2o-rec">
        <div className="xp2o-rec-main">
          <section className="bx-panel bx-pad" data-part="bxpo.general">
            <h2 className="bx-h3">{t('general')}</h2>
            <dl className="xp2o-dl">
              <Pair k={t('supplier')} v={<To go={go} to={`/bx/buy/suppliers/${p.supplierId}`}>{supName(d, p.supplierId)}</To>} />
              <Pair k={t('hOrdered')} v={f.date(p.createdAt)} />
              <Pair k={t('receiveInto')} v={whName(d, p)} />
              <Pair k={t('hDueFull')} v={p.receivedAt ? `${f.date(p.receivedAt)} (${t('cameOn')})` : f.date(expected(p))} />
              <Pair k={t('orderedBy')} v={who ? (ar ? who.nameAr : who.name) : '—'} />
              <Pair k={t('paymentTerms')} v={<>{daysTxt(t, terms)} <span className="bx-muted bx-small">({t('sample')})</span></>} />
            </dl>
          </section>
          <section className="bx-panel bx-pad" data-part="bxpo.lines">
            <div className="xp2o-sechead">
              <h2 className="bx-h3">{t('lines')}</h2>
              <span className="bx-small bx-muted">{p.status === 'cancelled' ? t('stCancelled') : t('gotOfOrdered', { got, ordered })}</span>
            </div>
            <div className="bx-tablewrap">
              <table className="bx-table xp2o-table">
                <thead><tr>
                  {s.th('no', '#')}{s.th('item', t('item'))}{s.th('qty', t('hQty'), true)}{s.th('got', <span title={t('hGotFull')}>{t('hGot')}</span>)}
                  {s.th('cost', t('hCost'), true)}<th scope="col" title={t('hVsLastFull')}>{t('hVsLast')}</th>{s.th('total', t('hTotal'), true)}
                </tr></thead>
                <tbody>{rows.map(({ l, i, got: g, short, before }) => {
                  const it = itemOf(d, l.itemId);
                  const pct = l.qty ? Math.round((g / l.qty) * 100) : 0;
                  const toCome = p.status === 'ordered' ? l.qty : 0;
                  return (
                    <tr key={`${l.itemId}${i}`}>
                      <td className="bx-muted">{i + 1}</td>
                      <td>{itemName(d, l.itemId, ar)}<div className="bx-small bx-muted">{it?.sku}</div></td>
                      <td className="bx-num xp2o-nw">{l.qty} <span className="bx-muted">{it?.uom}</span></td>
                      <td>
                        <div className="xp2o-prog">
                          <span className="xp2o-prog-bar" aria-hidden="true"><i className={short ? 'xp2o-prog-short' : undefined} style={{ inlineSize: `${pct}%` }} /></span>
                          <span className="bx-small">{p.status === 'cancelled' ? '—' : toCome ? t('toComeN', { n: toCome }) : short ? t('shortN', { got: g, n: short }) : t('allHere')}</span>
                        </div>
                      </td>
                      <td className="bx-num xp2o-nw">{money(l.unitCostMinor)}</td>
                      <td className="bx-small"><CostCompare now={l.unitCostMinor} before={before} fmt={f.short} /></td>
                      <td className="bx-num xp2o-nw">{money(l.qty * l.unitCostMinor)}</td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
            <dl className="xp2o-totals" data-part="bxpo.totals">
              <Pair k={t('beforeVat')} v={money(poTotal(p))} />
              <Pair k={t('vat14')} v={money(vatOf(poTotal(p)))} />
              <div className="xp2o-pair xp2o-grand"><dt>{t('totalWithVat')}</dt><dd>{money(gross(p))}</dd></div>
            </dl>
          </section>
        </div>
        <aside className="xp2o-rec-side" data-part="bxpo.side">
          <section className="bx-panel bx-pad">
            <h2 className="bx-h3">{t('theBill')}</h2>
            {bill ? (
              <>
                <p><To go={go} to={`/bx/buy/bills/${bill.id}`}><b>{bill.number}</b></To></p>
                <dl className="xp2o-dl xp2o-dl-1">
                  <Pair k={t('billDate')} v={f.date(bill.date)} />
                  <Pair k={t('dueOnLabel')} v={<>{f.date(bill.due)} <span className="bx-small bx-muted">({inDays(daysFrom(bill.due))})</span></>} />
                  <Pair k={t('paidSoFar')} v={whole(bill.paidMinor)} />
                  <Pair k={t('leftToPay')} v={<b className={bill.status === 'overdue' ? 'xp2o-bad' : undefined}>{whole(bill.openMinor)}</b>} />
                </dl>
              </>
            ) : <p className="bx-muted bx-small">{p.status === 'cancelled' ? t('noBillCancelled') : t('noBillYet')}</p>}
          </section>
          <section className="bx-panel bx-pad">
            <h2 className="bx-h3">{supName(d, p.supplierId)}</h2>
            <p className="bx-small">{owed ? t('supOwe', { amount: whole(owed) }) : t('supOweNone')}</p>
            <p className="bx-small bx-muted">{t('sampleFacts')}</p>
            <button type="button" className="bx-btn bx-btn-ghost xp2o-btn-sm" onClick={() => go(`/bx/buy/suppliers/${p.supplierId}`)}>{t('openSupplier')}</button>
          </section>
        </aside>
      </div>
    </div>
  );
}
