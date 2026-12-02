import { useState } from 'react';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { type AltProps, useW } from '../kit';
import { allInvoices, custName, daysTo, invTotal, type Invoice, Lnk, partPaid, SortTh, useSort, useTn } from './shared';
import { type EtaState, etaState } from './facts';
import { SW } from './words';

// Invoices, version G: grouped by customer, with the e-invoice state (after Odoo's invoice list with "Group by customer" and its
// Egyptian e-invoicing column: behaviour only). Each customer is a folding group with its subtotal and what is still open; each row
// says whether the tax authority (ETA) has the invoice: valid, sent and waiting, or not sent yet. Tick rows to send them together.
const ETA_KEY: Record<EtaState, keyof typeof SW> = { valid: 'etaValid', submitted: 'etaSubmitted', not_sent: 'etaNotSent' };
const ETA_TONE: Record<EtaState, string> = { valid: 'ok', submitted: 'info', not_sent: 'warn' };
const ETA_ICON = { valid: 'check', submitted: 'clock', not_sent: 'alert' } as const;
const ETA_RANK: Record<EtaState, number> = { not_sent: 3, submitted: 2, valid: 1 };
const PAY_RANK = { overdue: 3, unpaid: 2, paid: 1 } as const;
type Col = 'number' | 'date' | 'due' | 'eta' | 'pay' | 'total';

export function InvoicesG({ d, go }: AltProps) {
  const { t } = useW(SW);
  const tn = useTn();
  const f = useFmt();
  const [eta, setEta] = useState<EtaState | 'all'>('all');
  const [openOnly, setOpenOnly] = useState(false);
  const [closed, setClosed] = useState<string[]>([]);
  const [ticked, setTicked] = useState<string[]>([]);
  const { s: sort, by, press } = useSort<Col>('date');
  const th = (col: Col, label: keyof typeof SW, o: { num?: boolean; text?: boolean } = {}) => <SortTh col={col} s={sort} press={press} label={t(label)} num={o.num} text={o.text} />;
  const all = allInvoices(d);
  const rows = by(all, (i, k) => (k === 'number' ? i.number : k === 'date' ? i.date : k === 'due' ? i.due : k === 'eta' ? ETA_RANK[etaState(i)] : k === 'pay' ? PAY_RANK[i.status] : invTotal(i))).filter((i) => (eta === 'all' || etaState(i) === eta) && (!openOnly || i.status !== 'paid'));
  const custs = [...new Set(rows.map((i) => i.customerId))].sort((a, b) => sumOpen(rows, b) - sumOpen(rows, a));
  const notSent = all.filter((i) => etaState(i) === 'not_sent');
  const tick = (ids: string[], on: boolean) => setTicked(on ? [...new Set([...ticked, ...ids])] : ticked.filter((x) => !ids.includes(x)));
  const status = (i: Invoice) => {
    if (i.status === 'paid') return <span className="bx-badge bx-badge-ok">{t('pPaid')}</span>;
    if (i.status === 'overdue') return <span className="bx-badge bx-badge-bad">{tn('lateDays', -daysTo(i.due))}</span>;
    return partPaid(i) ? <span className="bx-badge bx-badge-warn">{t('partPaid')}</span> : <span className="bx-badge bx-badge-info">{t('pUnpaid')}</span>;
  };

  return (
    <div className="bx-page bx-wide xsl-page xsl-ci">
      <header data-part="bxinvoices.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('invoices') }]} />
        <div className="xsl-title"><h1 className="bx-h1">{t('invoices')}</h1><span className="bx-muted">· {t('byCustomerWord')}</span></div>
      </header>
      {notSent.length ? (
        <p className="bx-note xsl-warnnote" role="status" data-part="bxinvoices.band"><Icon name="alert" size={16} /> {t('etaWaiting', { n: notSent.length })} <button type="button" className="bx-link" onClick={() => setEta('not_sent')}>{t('showThem')}</button></p>
      ) : <p className="bx-note bx-note-ok" data-part="bxinvoices.band">{t('etaAllSent')}</p>}
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxinvoices.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders?view=delivered')}><Icon name="plus" size={16} />{t('newInvoice')}</button>
        <button type="button" className="bx-btn" disabled={!ticked.length} onClick={() => go('/bx/soon/eInvoice')}><Icon name="send" size={16} />{t('sendToEtaN', { n: ticked.length })}</button>
        <button type="button" className="bx-btn bx-btn-ghost" disabled={!ticked.length} onClick={() => go('/bx/soon/sendEmail')}><Icon name="send" size={16} />{t('emailN', { n: ticked.length })}</button>
        <span className="bx-cmd-gap" />
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setClosed(closed.length ? [] : custs)}>{closed.length ? t('unfoldAll') : t('foldAll')}</button>
      </div>
      <div className="xsl-toolrow" data-part="bxinvoices.filters">
        <div className="xsl-seglabel"><span className="bx-muted bx-small">{t('eInvoice')}</span>
          <div className="bx-seg" role="group" aria-label={t('eInvoice')} data-part="bxinvoices.views">
            {(['all', 'valid', 'submitted', 'not_sent'] as const).map((k) => <button key={k} type="button" aria-pressed={eta === k} onClick={() => setEta(k)}>{k === 'all' ? t('any') : t(ETA_KEY[k])}</button>)}
          </div>
        </div>
        <label className="xsl-check"><input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />{t('onlyOpen')}</label>
      </div>
      <section className="bx-panel" data-part="bxinvoices.table">
        <p className="bx-small bx-muted xsl-tablehint">{t('newestFirst')}</p>
        <div className="bx-tablewrap">
        <table className="bx-table xsl-gtable">
          <thead><tr><th scope="col" className="bx-check"><span className="bx-sr">{t('tick')}</span></th>{th('number', 'number', { text: true })}{th('date', 'invoiceDate')}{th('due', 'dueOn')}{th('eta', 'eInvoice')}{th('pay', 'payment')}{th('total', 'totalWithVat', { num: true })}</tr></thead>
          {custs.map((cid) => {
            const list = rows.filter((i) => i.customerId === cid);
            const open = !closed.includes(cid);
            const ids = list.map((i) => i.id);
            const allTicked = ids.every((x) => ticked.includes(x));
            return (
              <tbody key={cid}>
                <tr className="xsl-grow">
                  <td className="bx-check"><input type="checkbox" aria-label={t('tickAllOf', { name: custName(d, cid) })} checked={allTicked} onChange={(e) => tick(ids, e.target.checked)} /></td>
                  <th scope="rowgroup" colSpan={5}>
                    <button type="button" className="xsl-grow-btn" aria-expanded={open} onClick={() => setClosed(open ? [...closed, cid] : closed.filter((x) => x !== cid))}>
                      <Icon name="chevDown" size={14} className={open ? undefined : 'bx-rot-start'} /><b>{custName(d, cid)}</b><span className="bx-muted">({list.length})</span>
                      {sumOpen(list, cid) ? <span className="bx-small">{t('openAmount', { amount: whole(sumOpen(list, cid)) })}</span> : null}
                    </button>
                  </th>
                  <td className="bx-num"><b>{money(list.reduce((s, i) => s + invTotal(i), 0))}</b></td>
                </tr>
                {open ? list.map((i) => {
                  const e = etaState(i);
                  return (
                    <tr key={i.id} className="xsl-gline">
                      <td className="bx-check"><input type="checkbox" aria-label={i.number} checked={ticked.includes(i.id)} onChange={(ev) => tick([i.id], ev.target.checked)} /></td>
                      <td><Lnk to={`/bx/sales/invoices/${i.id}`} go={go}>{i.number}</Lnk></td>
                      <td className="xsl-nowrap">{f.date(i.date)}</td>
                      <td className="xsl-nowrap">{f.date(i.due)}</td>
                      <td><span className={`bx-badge bx-badge-${ETA_TONE[e]}`}><Icon name={ETA_ICON[e]} size={12} />{t(ETA_KEY[e])}</span></td>
                      <td>{status(i)}</td>
                      <td className="bx-num">{money(invTotal(i))}</td>
                    </tr>
                  );
                }) : null}
              </tbody>
            );
          })}
          <tfoot><tr><td /><td colSpan={5}>{tn('rowsN', rows.length)}{ticked.length ? ` · ${t('tickedN', { n: ticked.length })}` : ''}</td><td className="bx-num">{money(rows.reduce((s, i) => s + invTotal(i), 0))}</td></tr></tfoot>
        </table>
        </div>
        {!rows.length ? <p className="bx-empty">{t('noResults')}</p> : null}
      </section>
      <p className="bx-small bx-muted">{t('etaSampleNote')}</p>
    </div>
  );
}

/** What the customer still owes on these invoices (part-paid ones count for what is left). */
const sumOpen = (rows: Invoice[], cid: string) => rows.filter((i) => i.customerId === cid).reduce((s, i) => s + i.openMinor, 0);
