import { useState } from 'react';
import { act, PEOPLE, poTotal, vatOf } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { BillBadge, bills, expected, gross, itemName, Missing, receivedQty, supName, supStats, termsOf, Top, useRun, whName } from './lib';
import { useOW } from './wordsOrders';

// bxpo E: Odoo-style order form. Smart buttons at the top (receipt, bill, the supplier's orders and what we spend with them), a status
// bar of the steps, the lines with ordered, received and billed quantities, tabs for other facts, and a log under the form where a
// note can be added.

type Tab = 'lines' | 'other';

export function PoE({ d, id, go, reload }: AltProps) {
  const { t, ar, n } = useOW();
  const f = useFmt();
  const { busy, run, note } = useRun(reload);
  const [tab, setTab] = useState<Tab>('lines');
  const [draft, setDraft] = useState('');
  const [notes, setNotes] = useState<{ at: string; text: string }[]>([]);
  const p = d.pos.find((x) => x.id === id);
  if (!p) return <Missing go={go} back="/bx/buy/orders" label={t('backToOrders')} />;
  const bill = bills(d).find((b) => b.po.id === p.id);
  const st = supStats(d, p.supplierId);
  const steps = [
    { k: 'stepOrdered', done: true },
    { k: 'stepReceived', done: p.status === 'received' },
    { k: 'stepBilled', done: !!bill },
    { k: 'stepPaid', done: bill?.status === 'paid' },
  ] as const;
  const now = p.status === 'cancelled' ? -1 : steps.findIndex((s) => !s.done);
  const who = p.createdBy ? PEOPLE[p.createdBy] : undefined;
  const log = [
    { at: p.createdAt, text: t('logCreated', { who: who ? (ar ? who.nameAr : who.name) : '—' }) },
    ...(p.status === 'cancelled' ? [{ at: p.createdAt, text: t('logCancelled') }] : []),
    ...(p.receivedAt ? [{ at: p.receivedAt, text: t('logReceived', { wh: whName(d, p) }) }] : []),
    ...(bill ? [{ at: bill.date, text: t('logBilled', { n: bill.number }) }] : []),
    ...notes,
  ].sort((a, b) => b.at.localeCompare(a.at));
  const smart = (icon: 'truck' | 'file' | 'cart' | 'coin', value: string | number, label: string, to?: string) => (
    <button type="button" className="xp-o-smart" disabled={!to} onClick={() => to && go(to)}><Icon name={icon} size={18} /><span><b>{value}</b><small>{label}</small></span></button>
  );

  return (
    <div className="bx-page xp-o-page">
      <Top screen="bxpo" go={go} crumbs={[{ label: t('purchaseOrders'), to: '/bx/buy/orders' }, { label: p.number }]} kicker={t('purchaseOrder')} title={p.number}
        actions={<>
          {p.status === 'ordered' && !p.past ? <button type="button" className="bx-btn bx-btn-primary" disabled={busy} onClick={() => run(() => act.receive(p.id), t('receivedDone', { n: p.number }))}><Icon name="truck" size={16} />{t('receive')}</button> : null}
          {bill ? <button type="button" className="bx-btn" onClick={() => go(`/bx/buy/bills/${bill.id}`)}><Icon name="file" size={16} />{t('openBill')}</button> : null}
          <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
        </>} />
      {note}
      <div className="xp-o-smartbar" data-part="bxpo.next">
        <div className="xp-o-smarts">
          {smart('truck', p.status === 'received' ? 1 : 0, t('receipts'))}
          {smart('file', bill ? 1 : 0, t('bills'), bill ? `/bx/buy/bills/${bill.id}` : undefined)}
          {smart('cart', st.pos.length, t('supplierOrders'), `/bx/buy/suppliers/${p.supplierId}`)}
          {smart('coin', whole(st.spend), t('spentWith'), `/bx/buy/suppliers/${p.supplierId}`)}
        </div>
        <ol className="xp-o-statusbar" aria-label={t('step')}>
          {p.status === 'cancelled' ? <li className="now" aria-current="step">{t('stCancelled')}</li> : steps.map((s, i) => (
            <li key={s.k} className={s.done ? 'done' : i === now ? 'now' : undefined} aria-current={i === now ? 'step' : undefined}>{s.done ? <Icon name="check" size={12} /> : null}{t(s.k)}</li>
          ))}
        </ol>
      </div>
      <section className="bx-panel xp-o-sheet" data-part="bxpo.general">
        <h2 className="xp-o-sheet-title">{supName(d, p.supplierId)}</h2>
        <div className="xp-o-two">
          <dl className="xp-o-dl">
            <div><dt>{t('supplier')}</dt><dd><a href={`/bx/buy/suppliers/${p.supplierId}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/suppliers/${p.supplierId}`); }}>{supName(d, p.supplierId)}</a></dd></div>
            <div><dt>{t('orderedOn')}</dt><dd>{f.date(p.createdAt)}</dd></div>
            <div><dt>{t('orderedBy')}</dt><dd>{who ? (ar ? who.nameAr : who.name) : '—'}</dd></div>
          </dl>
          <dl className="xp-o-dl">
            <div><dt>{p.receivedAt ? t('receivedOn') : t('expectedOn')}</dt><dd>{f.date(p.receivedAt ?? expected(p))}</dd></div>
            <div><dt>{t('deliverTo')}</dt><dd>{whName(d, p)}</dd></div>
            <div><dt>{t('status')}</dt><dd>{bill ? <BillBadge s={bill.status} part={bill.part} /> : t(p.status === 'ordered' ? 'stOrdered' : 'stCancelled')}</dd></div>
          </dl>
        </div>
        <div className="xp-o-tabs" role="tablist" aria-label={t('purchaseOrder')}>
          <button type="button" role="tab" id="xpid-po-t1" aria-controls="xpid-po-p1" aria-selected={tab === 'lines'} onClick={() => setTab('lines')}>{t('products')}</button>
          <button type="button" role="tab" id="xpid-po-t2" aria-controls="xpid-po-p2" aria-selected={tab === 'other'} onClick={() => setTab('other')}>{t('otherInfo')}</button>
        </div>
        {tab === 'lines' ? (
          <div role="tabpanel" id="xpid-po-p1" aria-labelledby="xpid-po-t1" data-part="bxpo.lines">
            <div className="bx-tablewrap">
              <table className="bx-table xp-o-table">
                <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('ordered')}</th><th scope="col" className="bx-num">{t('received')}</th><th scope="col" className="bx-num">{t('billed')}</th><th scope="col" className="bx-num">{t('unitCost')}</th><th scope="col" className="bx-num">{t('vat')}</th><th scope="col" className="bx-num">{t('subtotal')}</th></tr></thead>
                <tbody>{p.lines.map((l, i) => {
                  const got = receivedQty(p, i);
                  return (
                    <tr key={`${l.itemId}${i}`}>
                      <td>{itemName(d, l.itemId, ar)}</td>
                      <td className="bx-num">{l.qty}</td>
                      <td className={`bx-num${p.status === 'received' && got < l.qty ? ' xp-o-short' : ''}`}>{got}{p.status === 'received' && got < l.qty ? <span className="bx-small"> ({t('shortN', { n: l.qty - got })})</span> : null}</td>
                      <td className="bx-num">{bill ? l.qty : 0}</td>
                      <td className="bx-num">{money(l.unitCostMinor)}</td>
                      <td className="bx-num">14%</td>
                      <td className="bx-num">{money(l.qty * l.unitCostMinor)}</td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
            <dl className="xp-o-totals" data-part="bxpo.totals">
              <div><dt>{t('beforeVat')}</dt><dd>{money(poTotal(p))}</dd></div>
              <div><dt>{t('vat14')}</dt><dd>{money(vatOf(poTotal(p)))}</dd></div>
              <div className="xp-o-grand"><dt>{t('total')}</dt><dd>{money(gross(p))}</dd></div>
              {bill ? <div><dt>{t('stillToPay')}</dt><dd>{money(bill.openMinor)}</dd></div> : null}
            </dl>
          </div>
        ) : (
          <div role="tabpanel" id="xpid-po-p2" aria-labelledby="xpid-po-t2">
            <dl className="xp-o-dl">
              <div><dt>{t('paymentTerms')}</dt><dd>{n('day', termsOf(p.supplierId))}</dd></div>
              <div><dt>{t('currency')}</dt><dd>EGP</dd></div>
              <div><dt>{t('deliverTo')}</dt><dd>{whName(d, p)}</dd></div>
              <div><dt>{t('linesN')}</dt><dd>{p.lines.length}</dd></div>
            </dl>
            {p.past ? <p className="bx-note bx-note-info">{t('pastPo')}</p> : null}
          </div>
        )}
      </section>
      <section className="xp-o-chatter" data-part="bxpo.side" aria-labelledby="xpid-po-log">
        <h2 className="bx-h2" id="xpid-po-log">{t('log')}</h2>
        <form className="xp-o-note-form" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) { setNotes([...notes, { at: new Date().toISOString(), text: draft.trim() }]); setDraft(''); } }}>
          <label className="bx-sr" htmlFor="xpid-po-note">{t('addNote')}</label>
          <textarea id="xpid-po-note" rows={2} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t('notePlaceholder')} />
          <button type="submit" className="bx-btn" disabled={!draft.trim()}>{t('addNote')}</button>
        </form>
        <ol className="xp-o-log">{log.map((x, i) => <li key={`${x.at}${i}`}><span className="xp-o-dot" aria-hidden="true" /><span>{x.text}</span><time className="bx-small bx-muted" dateTime={x.at}>{f.date(x.at)}</time></li>)}</ol>
        {notes.length ? <p className="bx-small bx-muted">{t('notesLocal')}</p> : null}
      </section>
    </div>
  );
}
