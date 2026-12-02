import { type ReactNode, useState } from 'react';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs, StatusBadge, withVat } from '../../ui';
import type { AltProps } from '../kit';
import { C2Th, cmoney, CreditExplain, CreditLine, InvState, invoicesOf, lastOrderOf, lastPaidOf, openOf, StatusPill, tel, useC2, type C2Key } from './c2shared';
import { AgeKey, AgeWords, chev, cityName, personName, useSort } from './shared';
import { Missing } from './Missing';

// A customer, version G (round 2, from Ben's pick B, "B with the expandability of A"): B's paper with every section folding, and the
// fixes from the critique. The money is said once, at the top, with a verdict in words ("Owes EGP 82,000. Nothing is late. Uses 33%
// of a EGP 250,000 limit (sample): fine"), not three times. The main action (a new sales order) is in the top bar; Call is a real
// tap-to-call. Orders and invoices sort by every column, newest first; the invoices show what is left to pay. A notes section.
type FoldId = 'general' | 'money' | 'orders' | 'invoices' | 'notes';
type OCol = 'number' | 'date' | 'status' | 'total';
type ICol = 'number' | 'date' | 'due' | 'state' | 'total' | 'left';
const STATUS_RANK = { open: 1, stock_requested: 2, approved: 3, delivered: 4, cancelled: 0 } as const;

export function CustomerG({ d, id, go }: AltProps) {
  const { t, tn, ar } = useC2();
  const f = useFmt();
  const [open, setOpen] = useState<Set<FoldId>>(new Set(['general', 'money', 'orders']));
  const [notes, setNotes] = useState<{ at: string; text: string }[]>([]);
  const [draft, setDraft] = useState('');
  const os = useSort<OCol>('date');
  const is = useSort<ICol>('date');
  const c = d.customers.find((x) => x.id === id);
  if (!c) return <Missing go={go} to="/bx/sales/customers" list="customers" />;
  const m = cmoney(c.id);
  const orders = d.orders.filter((o) => o.customerId === c.id);
  const inv = invoicesOf(d, c.id);
  const openInv = openOf(d, c.id).sort((a, b) => a.due.localeCompare(b.due));
  const lateInv = openInv.filter((i) => i.status === 'overdue');
  const lp = lastPaidOf(d, c.id);
  const lo = lastOrderOf(d, c.id);
  const idx = d.customers.findIndex((x) => x.id === c.id);
  const prev = d.customers[idx - 1];
  const next = d.customers[idx + 1];
  const ch = chev(ar);
  const first = c.contact.split(' ')[0] ?? c.contact;
  const all: FoldId[] = ['general', 'money', 'orders', 'invoices', 'notes'];
  const allOpen = all.every((k) => open.has(k));
  const flip = (k: FoldId) => setOpen((p) => { const n = new Set(p); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const sortedOrders = os.by(orders, (o, k) => (k === 'number' ? o.number : k === 'date' ? o.createdAt : k === 'status' ? STATUS_RANK[o.status] : withVat(o)));
  const sortedInv = is.by(inv, (i, k) => (k === 'number' ? i.number : k === 'date' ? i.date : k === 'due' ? i.due : k === 'state' ? (i.status === 'overdue' ? 3 : i.status === 'unpaid' ? 2 : 1) : k === 'total' ? i.subMinor + i.vatMinor : i.openMinor));

  const fold = (k: FoldId, title: C2Key, closedSays: string, body: ReactNode, part?: string) => (
    <section className="xs-c2-fold" data-part={part}>
      <h2 className="xs-c2-fold-h">
        <button type="button" aria-expanded={open.has(k)} aria-controls={`xs-c2-f-${k}`} onClick={() => flip(k)}>
          <Icon name={open.has(k) ? 'chevDown' : ch.end} size={16} /><span>{t(title)}</span>
          {!open.has(k) ? <small className="bx-muted">{closedSays}</small> : null}
        </button>
      </h2>
      {open.has(k) ? <div id={`xs-c2-f-${k}`} className="xs-c2-fold-b">{body}</div> : null}
    </section>
  );

  return (
    <div className="bx-page bx-wide xs-c2-page">
      <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('customers'), to: '/bx/sales/customers' }, { label: c.name }]} />
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxcustomer.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders/new')}><Icon name="plus" size={16} />{t('newOrder')}</button>
        <a className="bx-btn" href={tel(c.phone)}><Icon name="phone" size={16} />{t('callWho', { who: first })}</a>
        {m.late > 0 ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/remind')}><Icon name="send" size={16} />{t('remindShort')}</button> : null}
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/statement')}><Icon name="file" size={16} />{t('statement')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
        <span className="bx-cmd-gap" />
        <span className="xs-c2-pager">
          <button type="button" className="bx-btn bx-btn-ghost" disabled={!prev} onClick={() => prev && go(`/bx/sales/customers/${prev.id}`)} aria-label={t('prevCustomer')}><Icon name={ch.start} size={16} /></button>
          <span className="bx-small bx-muted">{t('nOfM', { n: idx + 1, m: d.customers.length })}</span>
          <button type="button" className="bx-btn bx-btn-ghost" disabled={!next} onClick={() => next && go(`/bx/sales/customers/${next.id}`)} aria-label={t('nextCustomer')}><Icon name={ch.end} size={16} /></button>
        </span>
      </div>
      <div className="xs-c2-rec">
        <article className="xs-c2-paper">
          <header className="xs-c2-paper-h" data-part="bxcustomer.title">
            <div><p className="bx-kicker">{t('customer')}</p><h1 className="bx-h1">{c.name}</h1></div>
            <StatusPill id={c.id} strong />
          </header>
          <div className={`xs-c2-verdict${m.late > 0 ? ' late' : ''}`} data-part="bxcustomer.next">
            <Icon name={m.late > 0 ? 'alert' : 'check'} size={20} />
            <div>
              <p className="xs-c2-verdict-1">
                {m.bal === 0 ? t('vOwesNothing') : m.late > 0 ? t('vOwesLate', { amount: whole(m.bal), late: whole(m.late), n: m.days }) : t('vOwesFine', { amount: whole(m.bal) })}
              </p>
              {m.late > 0 ? <p className="xs-c2-verdict-2">{tn('lateInvN', lateInv.length, { list: lateInv.map((i) => i.number).join(t('listSep')) })} {t('vCallNow', { who: c.contact })}</p> : null}
              <CreditLine id={c.id} />
            </div>
            {m.late > 0 ? <a className="bx-btn bx-btn-primary" href={tel(c.phone)}><Icon name="phone" size={16} />{t('callWho', { who: first })}</a> : null}
          </div>
          <div className="xs-c2-foldbar">
            <button type="button" className="xs-c2-linkbtn" onClick={() => setOpen(allOpen ? new Set() : new Set(all))}>{allOpen ? t('closeAll') : t('openAll')}</button>
          </div>
          {fold('general', 'fGeneral', `${c.contact} · ${cityName(c.city, ar)}`, (
            <dl className="xs-c2-fields">
              <div><dt>{t('contact')}</dt><dd>{c.contact}</dd></div>
              <div><dt>{t('hPhone')}</dt><dd><a href={tel(c.phone)} className="xs-c2-tel"><Icon name="phone" size={14} /><bdi>{c.phone}</bdi></a></dd></div>
              <div><dt>{t('hCity')}</dt><dd>{cityName(c.city, ar)}</dd></div>
              <div><dt>{t('address')}</dt><dd>{c.address || '—'}</dd></div>
              <div><dt>{t('salesperson')}</dt><dd>{personName(m.sp, ar)}</dd></div>
              <div><dt>{t('paymentTerms')}</dt><dd>{t('days30')}</dd></div>
            </dl>
          ), 'bxcustomer.general')}
          {fold('money', 'fMoney', m.late > 0 ? t('lateWords', { amount: whole(m.late), n: m.days }) : t('nothingLate'), (
            <div className="xs-c2-moneyf">
              <div>
                <p className="xs-c2-why-h">{t('howOld')}</p>
                <AgeWords id={c.id} wide />
                <AgeKey />
              </div>
              <dl className="xs-c2-fields">
                <div><dt>{t('notDueYet')}</dt><dd className="bx-num">{whole(m.notDue)}</dd></div>
                <div><dt>{t('lastPayment')}</dt><dd>{lp?.paidAt ? t('paidOnAmt', { date: f.date(lp.paidAt), amount: money(lp.paidMinor) }) : '—'}</dd></div>
                <div><dt>{t('lastOrder')}</dt><dd>{lo ? f.date(lo.createdAt) : '—'}</dd></div>
              </dl>
              <CreditExplain />
            </div>
          ), 'bxcustomer.totals')}
          {fold('orders', 'fOrders', t('ordersCount', { n: orders.length }), (
            <div className="bx-tablewrap">
              <table className="bx-table xs-c2-table">
                <thead><tr>
                  <C2Th col="number" s={os.s} press={os.press} label={t('hOrder')} text />
                  <C2Th col="date" s={os.s} press={os.press} label={t('hDate')} />
                  <C2Th col="status" s={os.s} press={os.press} label={t('hStatus')} />
                  <C2Th col="total" s={os.s} press={os.press} label={t('hTotal')} full={t('hTotalFull')} num />
                </tr></thead>
                <tbody>{sortedOrders.map((o) => (
                  <tr key={o.id} className="xs-c2-click" onClick={() => go(`/bx/sales/orders/${o.id}`)}>
                    <td><a href={`/bx/sales/orders/${o.id}`} className="xs-c2-name" onClick={(e) => { e.preventDefault(); e.stopPropagation(); go(`/bx/sales/orders/${o.id}`); }}>{o.number}</a></td>
                    <td className="xs-c2-nowrap">{f.date(o.createdAt)}</td>
                    <td><StatusBadge s={o.status} /></td>
                    <td className="bx-num">{money(withVat(o))}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ), 'bxcustomer.lines')}
          {fold('invoices', 'fInvoices', t('openInvCount', { n: openInv.length }), (
            <div className="bx-tablewrap">
              <table className="bx-table xs-c2-table">
                <thead><tr>
                  <C2Th col="number" s={is.s} press={is.press} label={t('hInvoice')} text />
                  <C2Th col="date" s={is.s} press={is.press} label={t('hDate')} />
                  <C2Th col="due" s={is.s} press={is.press} label={t('hDue')} full={t('hDueFull')} />
                  <C2Th col="state" s={is.s} press={is.press} label={t('hState')} />
                  <C2Th col="total" s={is.s} press={is.press} label={t('hTotal')} full={t('hTotalFull')} num />
                  <C2Th col="left" s={is.s} press={is.press} label={t('hLeft')} full={t('hLeftFull')} num />
                </tr></thead>
                <tbody>{sortedInv.map((i) => (
                  <tr key={i.id} className="xs-c2-click" onClick={() => go(`/bx/sales/invoices/${i.id}`)}>
                    <td><a href={`/bx/sales/invoices/${i.id}`} className="xs-c2-name" onClick={(e) => { e.preventDefault(); e.stopPropagation(); go(`/bx/sales/invoices/${i.id}`); }}>{i.number}</a></td>
                    <td className="xs-c2-nowrap">{f.date(i.date)}</td>
                    <td className="xs-c2-nowrap">{f.date(i.due)}</td>
                    <td><InvState i={i} /></td>
                    <td className="bx-num">{money(i.subMinor + i.vatMinor)}</td>
                    <td className="bx-num">{i.openMinor > 0 ? <b>{money(i.openMinor)}</b> : '—'}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ))}
          {fold('notes', 'fNotes', t('notesCount', { n: notes.length }), (
            <div className="xs-c2-notes">
              <label className="xs-c2-notes-in"><span className="bx-sr">{t('newNote')}</span>
                <textarea rows={2} value={draft} maxLength={500} placeholder={t('notePh')} onChange={(e) => setDraft(e.target.value)} />
              </label>
              <div className="xs-c2-notes-row">
                <small className="bx-muted">{t('charsLeft', { n: 500 - draft.length })}</small>
                <button type="button" className="bx-btn" disabled={!draft.trim()} onClick={() => { setNotes([{ at: new Date().toISOString(), text: draft.trim() }, ...notes]); setDraft(''); }}>{t('addNote')}</button>
              </div>
              {notes.length ? <ul className="xs-c2-notelist">{notes.map((n) => <li key={n.at}><small className="bx-muted">{f.date(n.at)}</small><p>{n.text}</p></li>)}</ul> : <p className="bx-muted bx-small">{t('noNotes')}</p>}
              <p className="bx-small bx-muted">{t('notesNote')}</p>
            </div>
          ))}
        </article>
        <aside className="xs-c2-side" data-part="bxcustomer.side">
          <section className="bx-panel xs-c2-pad">
            <h2 className="bx-h3">{t('openInvoices')}</h2>
            {openInv.length ? (
              <ul className="xs-c2-minilist">{openInv.map((i) => (
                <li key={i.id}>
                  <a href={`/bx/sales/invoices/${i.id}`} className="xs-c2-name" onClick={(e) => { e.preventDefault(); go(`/bx/sales/invoices/${i.id}`); }}>{i.number}</a>
                  <InvState i={i} />
                  <b className="bx-num">{money(i.openMinor)}</b>
                </li>
              ))}</ul>
            ) : <p className="bx-muted bx-small">{t('noOpenInv')}</p>}
          </section>
          <section className="bx-panel xs-c2-pad">
            <h2 className="bx-h3">{t('whoToTalk')}</h2>
            <p className="xs-c2-person"><b>{c.contact}</b><a href={tel(c.phone)} className="xs-c2-tel"><Icon name="phone" size={14} /><bdi>{c.phone}</bdi></a></p>
            <p className="bx-small bx-muted">{t('spLine', { who: personName(m.sp, ar) })}</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
