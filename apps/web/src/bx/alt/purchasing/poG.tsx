import { useState } from 'react';
import { act, PEOPLE, poTotal } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { billGross, bills, Check, expected, gross, itemName, lateDays, Missing, PoBadge, promisedAt, receivedQty, supExtra, supName, supStats, termsOf, Top, useRun, whName } from './lib';
import { useOW } from './wordsOrders';

// bxpo G: SAP Fiori-style object page. A header with the key figures (value, how much has arrived, how much is billed), a row of
// section links, and a document flow that follows the order to its receipt, its bill and its payment; each step opens.

type Sec = 'flow' | 'items' | 'supplier';

export function PoG({ d, id, go, reload }: AltProps) {
  const { t, ar, n } = useOW();
  const f = useFmt();
  const { busy, run, note } = useRun(reload);
  const [sec, setSec] = useState<Sec>('flow');
  const p = d.pos.find((x) => x.id === id);
  if (!p) return <Missing go={go} back="/bx/buy/orders" label={t('backToOrders')} />;
  const bill = bills(d).find((b) => b.po.id === p.id);
  const ordered = p.lines.reduce((s, l) => s + l.qty, 0);
  const got = p.lines.reduce((s, _, i) => s + receivedQty(p, i), 0);
  const delPct = ordered ? Math.round((got / ordered) * 100) : 0;
  const billPct = bill ? 100 : 0;
  const st = supStats(d, p.supplierId);
  const who = p.createdBy ? PEOPLE[p.createdBy] : undefined;
  const nodes = [
    { k: 'po', title: t('purchaseOrder'), no: p.number, date: p.createdAt, state: p.status === 'cancelled' ? 'off' : 'done', text: t(p.status === 'cancelled' ? 'stCancelled' : 'flowSent'), amount: gross(p) },
    { k: 'gr', title: t('goodsReceipt'), no: p.receivedAt ? p.number.replace('PO', 'GR') : '', date: p.receivedAt ?? null, state: p.status === 'received' ? (got < ordered ? 'warn' : 'done') : p.status === 'ordered' ? 'now' : 'off', text: p.status === 'received' ? (got < ordered ? t('partReceived', { p: delPct }) : t('fullyReceived')) : p.status === 'ordered' ? t('expectedOnDate', { date: f.date(expected(p)) }) : '—', amount: null },
    { k: 'bill', title: t('supplierBill'), no: bill?.number ?? '', date: bill?.date ?? null, state: bill ? 'done' : p.status === 'cancelled' ? 'off' : 'todo', text: bill ? t('billedOn', { date: f.date(bill.date) }) : t('notYet'), amount: bill ? billGross(bill) : null, to: bill ? `/bx/buy/bills/${bill.id}` : undefined },
    { k: 'pay', title: t('payment'), no: '', date: bill?.paidAt ?? null, state: bill?.status === 'paid' ? 'done' : bill?.status === 'overdue' ? 'bad' : bill ? 'now' : p.status === 'cancelled' ? 'off' : 'todo', text: bill ? (bill.status === 'paid' ? t('stPaid') : bill.status === 'overdue' ? t('stOverdue') : t('dueOnDate', { date: f.date(bill.due) })) : t('notYet'), amount: bill ? (bill.status === 'paid' ? bill.paidMinor : bill.openMinor) : null, to: bill && bill.status !== 'paid' ? '/bx/money/payments?view=out' : undefined },
  ];
  const stateWord = (s: string) => t(s === 'done' ? 'flowDone' : s === 'warn' ? 'flowCheck' : s === 'now' ? 'flowNow' : s === 'bad' ? 'flowLate' : s === 'off' ? 'flowOff' : 'flowTodo');
  const tab = (k: Sec, label: string) => <button key={k} type="button" role="tab" aria-selected={sec === k} id={`xpid-g-${k}`} aria-controls={`xpid-gp-${k}`} onClick={() => setSec(k)}>{label}</button>;

  return (
    <div className="bx-page xp-o-page bx-wide">
      <div className="xp-o-objhead">
        <Top screen="bxpo" go={go} crumbs={[{ label: t('purchaseOrders'), to: '/bx/buy/orders' }, { label: p.number }]} kicker={t('purchaseOrder')}
          title={p.number} badges={<PoBadge s={p.status} />} sub={`${supName(d, p.supplierId)} · ${whName(d, p)}`}
          actions={<>
            {p.status === 'ordered' && !p.past ? <button type="button" className="bx-btn bx-btn-primary" disabled={busy} onClick={() => run(() => act.receive(p.id), t('receivedDone', { n: p.number }))}><Icon name="truck" size={16} />{t('receive')}</button> : null}
            <button type="button" className="bx-btn" onClick={() => go(`/bx/buy/suppliers/${p.supplierId}`)}><Icon name="user" size={16} />{t('supplier')}</button>
          </>} />
        <dl className="xp-o-keyfigs" data-part="bxpo.totals">
          <div><dt>{t('netValue')}</dt><dd>{money(poTotal(p))}</dd><small>{t('withVatX', { x: whole(gross(p)) })}</small></div>
          <div><dt>{t('delivered')}</dt><dd>{delPct}%</dd><span className="xp-o-prog" aria-hidden="true"><span style={{ inlineSize: `${delPct}%` }} /></span></div>
          <div><dt>{t('billed')}</dt><dd>{billPct}%</dd><span className="xp-o-prog" aria-hidden="true"><span style={{ inlineSize: `${billPct}%` }} /></span></div>
          <div><dt>{t('orderedBy')}</dt><dd className="xp-o-dd-text">{who ? (ar ? who.nameAr : who.name) : '—'}</dd><small>{f.date(p.createdAt)}</small></div>
        </dl>
      </div>
      {note}
      <div className="xp-o-anchors" role="tablist" aria-label={t('sections')}>{tab('flow', t('docFlow'))}{tab('items', t('itemsN', { n: p.lines.length }))}{tab('supplier', t('supplier'))}</div>
      {sec === 'flow' ? (
        <section role="tabpanel" id="xpid-gp-flow" aria-labelledby="xpid-g-flow" className="bx-panel xp-o-pad" data-part="bxpo.next">
          <h2 className="bx-h2">{t('docFlow')}</h2>
          <p className="bx-muted bx-small">{t('docFlowLead')}</p>
          <ol className="xp-o-flow">
            {nodes.map((nd) => (
              <li key={nd.k} className={`xp-o-node ${nd.state}`}>
                {nd.to ? <button type="button" className="xp-o-node-box" onClick={() => go(nd.to!)}><NodeBody n={nd} word={stateWord(nd.state)} f={f.date} /></button>
                  : <div className="xp-o-node-box"><NodeBody n={nd} word={stateWord(nd.state)} f={f.date} /></div>}
              </li>
            ))}
          </ol>
        </section>
      ) : sec === 'items' ? (
        <section role="tabpanel" id="xpid-gp-items" aria-labelledby="xpid-g-items" className="bx-panel bx-tablewrap" data-part="bxpo.lines">
          <table className="bx-table xp-o-table">
            <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('ordered')}</th><th scope="col">{t('deliveryProgress')}</th><th scope="col">{t('promisedOn')}</th><th scope="col" className="bx-num">{t('unitCost')}</th><th scope="col" className="bx-num">{t('netValue')}</th></tr></thead>
            <tbody>{p.lines.map((l, i) => {
              const r = receivedQty(p, i);
              const pc = l.qty ? Math.round((r / l.qty) * 100) : 0;
              return (
                <tr key={`${l.itemId}${i}`}>
                  <td>{itemName(d, l.itemId, ar)}</td>
                  <td className="bx-num">{l.qty}</td>
                  <td><span className="xp-o-prog-row"><span className="xp-o-prog" aria-hidden="true"><span style={{ inlineSize: `${pc}%` }} /></span><span className="bx-small">{t('nOfM', { n: r, m: l.qty })}</span></span></td>
                  <td>{f.date(promisedAt(p))}{p.status === 'received' ? <> <Check ok={lateDays(p) === 0} label={lateDays(p) ? t('lateBy', { days: n('day', lateDays(p)) }) : t('onTime')} /></> : null}</td>
                  <td className="bx-num">{money(l.unitCostMinor)}</td>
                  <td className="bx-num">{money(l.qty * l.unitCostMinor)}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </section>
      ) : (
        <section role="tabpanel" id="xpid-gp-supplier" aria-labelledby="xpid-g-supplier" className="bx-panel xp-o-pad" data-part="bxpo.general">
          <h2 className="bx-h2">{supName(d, p.supplierId)}</h2>
          <dl className="xp-o-grid-dl">
            <div><dt>{t('taxNo')}</dt><dd><bdi>{supExtra(p.supplierId).tax}</bdi></dd></div>
            <div><dt>{t('paymentTerms')}</dt><dd>{n('day', termsOf(p.supplierId))}</dd></div>
            <div><dt>{t('onTimeRate')}</dt><dd>{st.onTimePct === null ? '—' : `${st.onTimePct}%`}</dd></div>
            <div><dt>{t('avgLead')}</dt><dd>{n('day', st.lead)}</dd></div>
            <div><dt>{t('openBills')}</dt><dd>{whole(st.open)}</dd></div>
            <div><dt>{t('toReceive')}</dt><dd>{st.toReceive}</dd></div>
          </dl>
          <p className="bx-small bx-muted">{t('sampleNote')}</p>
        </section>
      )}
    </div>
  );
}

function NodeBody({ n, word, f }: { n: { title: string; no: string; date: string | null; text: string; amount: number | null }; word: string; f: (iso: string) => string }) {
  return (
    <>
      <span className="xp-o-node-state">{word}</span>
      <b>{n.title}</b>
      {n.no ? <span className="bx-small">{n.no}</span> : null}
      <span className="bx-small bx-muted">{n.text}</span>
      {n.date ? <time className="bx-small bx-muted" dateTime={n.date}>{f(n.date)}</time> : null}
      {n.amount !== null ? <b className="bx-num">{whole(n.amount)}</b> : null}
    </>
  );
}
