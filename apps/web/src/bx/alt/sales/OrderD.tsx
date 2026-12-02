import { useState } from 'react';
import { customerOf, itemOf, PEOPLE, type Status, vatOf } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs, orderHistory } from '../../ui';
import { useT } from '../../words';
import { type AltProps, useW } from '../kit';
import { allInvoices, CancelOrder, chev, facts, Lnk, Note, useOrderAct, warehouseOf } from './shared';
import { Missing } from './Missing';
import { SW } from './words';
import { personName, WO } from './wordsOrders';

// A sales order, version D: a form with a status bar and a chatter (after Odoo's sales order form: behaviour only). The actions sit
// at the start of the top row and the steps at its end, as arrows; a row of "smart buttons" links what hangs off the order (its
// stock request, its invoice, the customer's other orders and what they owe); the order is a sheet with tabs; and a chatter beside
// it keeps the history and lets you log a note (kept on this page).
const BAR: Status[] = ['open', 'stock_requested', 'approved', 'delivered'];

export function OrderD({ d, id, go, reload }: AltProps) {
  const { t, ar } = useW(SW);
  const w = useW(WO).t;
  const tt = useT();
  const f = useFmt();
  const acts = useOrderAct(go, reload);
  const [tab, setTab] = useState<'lines' | 'other'>('lines');
  const [writing, setWriting] = useState(false);
  const [draft, setDraft] = useState('');
  const [notes, setNotes] = useState<{ at: string; text: string }[]>([]);
  const o = d.orders.find((x) => x.id === id);
  if (!o) return <Missing go={go} to="/bx/sales/orders" list="salesOrders" />;
  const c = customerOf(d, o.customerId);
  const x = facts(o.customerId);
  const act = acts.primary(o);
  const vat = vatOf(o.totalMinor);
  const others = d.orders.filter((y) => y.customerId === o.customerId).length;
  const idx = d.orders.findIndex((y) => y.id === o.id);
  const prev = d.orders[idx - 1]; const next = d.orders[idx + 1];
  const ch = chev(ar);
  const feed = [...orderHistory(o, ar, tt.t).map((h) => ({ ...h, note: false })), ...notes.map((n) => ({ ...n, note: true }))].reverse();
  const inv = allInvoices(d).find((i) => i.order?.id === o.id);
  const maker = PEOPLE[o.createdBy];

  return (
    <div className="bx-page bx-wide xsl-o-page xsl-o-odoo">
      <header data-part="bxorder.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('salesOrders'), to: '/bx/sales/orders' }, { label: o.number }]} />
        <div className="xsl-o-od-top">
          <div className="xsl-o-od-acts" data-part="bxorder.actions">
            {act ? <button type="button" className="bx-btn bx-btn-primary" onClick={act.doIt}><Icon name={act.icon} size={16} />{act.label}</button> : null}
            <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
            <button type="button" className="bx-btn" onClick={() => go('/bx/soon/sendEmail')}><Icon name="send" size={16} />{t('sendByEmail')}</button>
            <CancelOrder o={o} onCancel={acts.cancel} />
          </div>
          <ol className={`xsl-o-od-bar${o.status === 'cancelled' ? ' xsl-o-od-bar-off' : ''}`} aria-label={t('steps')} data-part="bxorder.next">
            {o.status === 'cancelled' ? <li className="now" aria-current="step">{t('st_cancelled')}</li> : null}
            {BAR.map((s) => <li key={s} className={o.status === s ? 'now' : undefined} aria-current={o.status === s ? 'step' : undefined}>{o.status === s ? <span className="bx-sr">{t('nowAt')} </span> : null}{t(`st_${s}` as keyof typeof SW)}</li>)}
          </ol>
        </div>
      </header>
      <Note msg={acts.msg} />
      {o.past ? <p className="bx-note bx-note-info">{t('pastReadOnly')}</p> : null}
      <div className="xsl-o-od-grid">
        <article className="bx-panel xsl-o-sheet">
          <nav className="xsl-o-smart" aria-label={t('related')}>
            <button type="button" className="xsl-o-smart-btn" disabled={!o.requestNumber} onClick={() => go(o.requestId ? `/bx/stock/requests/${o.requestId}` : '/bx/stock/requests')}><Icon name="box" size={18} /><span><b>{o.requestNumber ?? '—'}</b><small>{t('stockRequest')}</small></span></button>
            <button type="button" className="xsl-o-smart-btn" disabled={!inv} onClick={() => inv && go(`/bx/sales/invoices/${inv.id}`)}><Icon name="file" size={18} /><span><b>{inv ? inv.number : '—'}</b><small>{t('invoiceWord')}</small></span></button>
            <button type="button" className="xsl-o-smart-btn" onClick={() => go(`/bx/sales/customers/${o.customerId}`)}><Icon name="list" size={18} /><span><b>{others}</b><small>{t('theirOrders')}</small></span></button>
            <button type="button" className="xsl-o-smart-btn" onClick={() => go(`/bx/sales/customers/${o.customerId}`)}><Icon name="wallet" size={18} /><span><b className={x?.overdueMinor ? 'bx-bad' : undefined}>{whole(x?.balanceMinor ?? 0)}</b><small>{x?.overdueMinor ? t('owesLate') : t('owes')}</small></span></button>
          </nav>
          <div className="xsl-o-sheet-body">
            <div className="xsl-o-sheet-head">
              <p className="bx-kicker">{t('salesOrder')}</p>
              <h1 className="bx-h1">{o.number}</h1>
              <span className="xsl-o-pager">
                <button type="button" className="bx-icon-btn" disabled={!prev} onClick={() => prev && go(`/bx/sales/orders/${prev.id}`)} aria-label={t('prevRecord')}><Icon name={ch.start} size={16} /></button>
                <span className="bx-small bx-muted">{t('ofN', { a: idx + 1, n: d.orders.length })}</span>
                <button type="button" className="bx-icon-btn" disabled={!next} onClick={() => next && go(`/bx/sales/orders/${next.id}`)} aria-label={t('nextRecord')}><Icon name={ch.end} size={16} /></button>
              </span>
            </div>
            <dl className="xsl-o-od-fields" data-part="bxorder.general">
              <div><dt>{t('customer')}</dt><dd><Lnk to={`/bx/sales/customers/${o.customerId}`} go={go}>{c?.name}</Lnk><span className="xsl-o-sub">{c?.address}</span></dd></div>
              <div><dt>{t('orderDate')}</dt><dd>{f.date(o.createdAt)}</dd></div>
              <div><dt>{t('warehouse')}</dt><dd>{warehouseOf(d, o.warehouseId)}</dd></div>
              <div><dt>{t('paymentTerms')}</dt><dd>{t('days30')}</dd></div>
              <div><dt>{t('salesperson')}</dt><dd>{personName(x?.salesperson, ar)}</dd></div>
              <div><dt>{t('createdBy')}</dt><dd>{(ar ? maker?.nameAr : maker?.name) ?? '—'}</dd></div>
            </dl>
            <div className="bx-tabs" role="tablist" data-part="bxorder.tabs">
              <button type="button" role="tab" aria-selected={tab === 'lines'} onClick={() => setTab('lines')}>{t('orderLines')}<span className="bx-count">{o.lines.length}</span></button>
              <button type="button" role="tab" aria-selected={tab === 'other'} onClick={() => setTab('other')}>{t('otherInfo')}</button>
            </div>
            {tab === 'lines' ? (
              <div role="tabpanel" className="bx-tablewrap" data-part="bxorder.lines">
                <table className="bx-table">
                  <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col" className="bx-num">{t('unitPrice')}</th><th scope="col" className="bx-num">{t('taxes')}</th><th scope="col" className="bx-num">{t('lineTotal')}</th></tr></thead>
                  <tbody>{o.lines.map((l, i) => { const it = itemOf(d, l.itemId); return <tr key={`${l.itemId}${i}`}><td><span className="bx-muted">[{it?.sku}]</span> {ar ? it?.nameAr : it?.name}</td><td className="bx-num">{l.qty} <span className="bx-muted">{it?.uom}</span></td><td className="bx-num">{money(l.unitPriceMinor)}</td><td className="bx-num"><span className="xsl-o-pill">14%</span></td><td className="bx-num">{money(l.qty * l.unitPriceMinor)}</td></tr>; })}</tbody>
                </table>
                <dl className="bx-totals xsl-o-od-totals" data-part="bxorder.totals">
                  <div><dt>{t('untaxed')}</dt><dd>{money(o.totalMinor)}</dd></div>
                  <div><dt>{t('vat14')}</dt><dd>{money(vat)}</dd></div>
                  <div className="bx-totals-big"><dt>{t('total')}</dt><dd>{money(o.totalMinor + vat)}</dd></div>
                </dl>
              </div>
            ) : (
              <div role="tabpanel">
                <dl className="xsl-o-od-fields">
                  <div><dt>{t('shipFrom')}</dt><dd>{warehouseOf(d, o.warehouseId)}</dd></div>
                  <div><dt>{t('shipTo')}</dt><dd>{c?.address || '—'}</dd></div>
                  <div><dt>{t('contact')}</dt><dd>{c?.contact || '—'} · <bdi>{c?.phone}</bdi></dd></div>
                  <div><dt>{t('stockRequest')}</dt><dd>{o.requestNumber ?? t('notYet')}</dd></div>
                </dl>
              </div>
            )}
          </div>
        </article>
        <aside className="xsl-o-chatter" aria-label={t('chatter')} data-part="bxorder.side">
          <div className="xsl-o-chatter-acts">
            <button type="button" className="bx-btn" aria-expanded={writing} onClick={() => setWriting(!writing)}><Icon name="file" size={16} />{t('logNote')}</button>
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/sendEmail')}><Icon name="send" size={16} />{t('sendMessage')}</button>
          </div>
          {writing ? (
            <form className="xsl-o-compose" onSubmit={(e) => { e.preventDefault(); if (!draft.trim()) return; setNotes([...notes, { at: new Date().toISOString(), text: draft.trim() }]); setDraft(''); setWriting(false); }}>
              <label className="bx-sr" htmlFor="xsl-o-od-note">{t('logNote')}</label>
              <textarea id="xsl-o-od-note" rows={3} maxLength={500} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t('notePlaceholder')} />
              <div className="xsl-o-compose-acts"><span className="bx-small bx-muted">{t('charsLeft', { n: 500 - draft.length })}</span><button type="submit" className="bx-btn bx-btn-primary" disabled={!draft.trim()}>{t('log')}</button></div>
              <p className="bx-small bx-muted">{t('notesStayHere')}</p>
            </form>
          ) : null}
          <ol className="xsl-o-feed">
            {feed.map((h, i) => (
              <li key={i} className={h.note ? 'xsl-o-feed-note' : undefined}>
                <span className="xsl-o-avatar" aria-hidden="true">{h.note ? w('youWord').slice(0, 1) : <Icon name="clock" size={14} />}</span>
                <div><p className="xsl-o-feed-meta"><b>{h.note ? w('youWord') : t('system')}</b> · <span className="xsl-o-nowrap">{f.date(h.at)}</span>{h.note ? <span className="xsl-o-pill">{t('noteWord')}</span> : null}</p><p>{h.text}</p></div>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </div>
  );
}
