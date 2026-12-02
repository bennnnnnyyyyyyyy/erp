import { Fragment, useState } from 'react';
import { Icon } from '../../icons';
import { money, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { allInvoices, chev, invTotal, type Invoice, itemName, Lnk, SortTh, useSort } from './shared';
import { paidOn } from './facts';
import { custName, inLast, openSum, ST_RANK, stOf, totalSum, useCount, useI2, Where } from './i2shared';

// Invoices, version J: calm and dense. No tiles, no badges: one sentence with the money, a period switch, and one compact table where
// the status is a word with a small mark. Each row opens in place to show its lines, what was paid and when, and the order it came
// from, so checking an invoice never leaves the list. Every column sorts, newest first.
type Range = 30 | 90 | 365 | 0;
type Col = 'date' | 'number' | 'customer' | 'total' | 'left' | 'state';
const RANGES: Range[] = [30, 90, 365, 0];

export function InvoicesJ({ d, go }: AltProps) {
  const { t, ar, f } = useI2();
  const count = useCount();
  const ch = chev(ar);
  const [range, setRange] = useState<Range>(90);
  const [openId, setOpenId] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const { s: sort, by, press } = useSort<Col>('date');
  const all = allInvoices(d);
  const s = q.trim().toLowerCase();
  const rows0 = all.filter((i) => (!range || inLast(i.date, range)) && (!s || i.number.toLowerCase().includes(s) || custName(d, i.customerId).toLowerCase().includes(s)));
  const rows = by(rows0, (i: Invoice, k) => (k === 'date' ? i.date : k === 'number' ? i.number : k === 'customer' ? custName(d, i.customerId) : k === 'total' ? invTotal(i) : k === 'left' ? i.openMinor : -ST_RANK[stOf(i)]));
  const late = all.filter((i) => i.status === 'overdue');
  const paid30 = all.filter((i) => i.paidMinor > 0 && inLast(paidOn(i), 30)).reduce((sum, i) => sum + i.paidMinor, 0);
  const th = (col: Col, label: Parameters<typeof t>[0], o: { num?: boolean; text?: boolean } = {}) => <SortTh col={col} s={sort} press={press} label={t(label)} num={o.num} text={o.text} />;
  const rangeWord = (r: Range) => (r === 30 ? t('last30') : r === 90 ? t('last90') : r === 365 ? t('lastYear') : t('allTime'));

  return (
    <div className="bx-page bx-wide xs-i2-page xs-i2-calm">
      <header data-part="bxinvoices.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('invoices') }]} />
        <div className="xs-i2-calm-head">
          <h1 className="bx-h1">{t('invoices')}</h1>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders?view=delivered')} data-part="bxinvoices.actions"><Icon name="plus" size={16} />{t('newInvoice')}</button>
        </div>
        <p className="xs-i2-calm-say" data-part="bxinvoices.band">
          {t('calmSay', { open: whole(openSum(all)), paid: whole(paid30) })}{' '}
          {late.length ? <b className="bx-bad">{t('calmLate', { amount: whole(openSum(late)), n: late.length })}</b> : t('noneLate')}
        </p>
      </header>
      <div className="xs-i2-toolrow" data-part="bxinvoices.filters">
        <div className="bx-seg" role="group" aria-label={t('period')}>
          {RANGES.map((r) => <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>{rangeWord(r)}</button>)}
        </div>
        <label className="bx-search bx-search-in xs-i2-grow"><Icon name="search" size={16} /><input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={t('searchInv')} aria-label={t('searchInv')} /></label>
      </div>
      <section className="xs-i2-calm-table" data-part="bxinvoices.table">
        <div className="bx-tablewrap">
          <table className="bx-table xs-i2-table xs-i2-dense">
            <thead><tr><th scope="col"><span className="bx-sr">{t('openRow')}</span></th>{th('date', 'invoiceDate')}{th('number', 'number', { text: true })}{th('customer', 'customer', { text: true })}{th('state', 'whereItStands')}{th('total', 'total', { num: true })}{th('left', 'leftToPay', { num: true })}</tr></thead>
            <tbody>
              {rows.map((i) => {
                const on = openId === i.id;
                return (
                  <Fragment key={i.id}>
                    <tr className={`xs-i2-row xs-i2-st-${stOf(i)}${on ? ' on' : ''}`}>
                      <td><button type="button" className="xs-i2-open" aria-expanded={on} aria-controls={`xs-i2-x-${i.id}`} onClick={() => setOpenId(on ? null : i.id)}><Icon name={on ? 'chevDown' : ch.end} size={14} /><span className="bx-sr">{t('openRowN', { no: i.number })}</span></button></td>
                      <td className="xs-i2-nowrap">{f.date(i.date)}</td>
                      <td><Lnk to={`/bx/sales/invoices/${i.id}`} go={go}>{i.number}</Lnk></td>
                      <td>{custName(d, i.customerId)}</td>
                      <td className="xs-i2-nowrap"><Where i={i} /></td>
                      <td className="bx-num">{money(invTotal(i))}</td>
                      <td className="bx-num">{i.openMinor > 0 ? money(i.openMinor) : <span className="bx-muted">—</span>}</td>
                    </tr>
                    {on ? (
                      <tr className="xs-i2-x" id={`xs-i2-x-${i.id}`}>
                        <td />
                        <td colSpan={6}>
                          <div className="xs-i2-x-grid">
                            <div>
                              <p className="bx-kicker">{t('lines')}</p>
                              <ul className="xs-i2-x-list">{i.lines.map((l, n) => <li key={`${l.itemId}${n}`}><span>{itemName(d, l.itemId, ar)} × {l.qty}</span><span className="bx-num">{money(l.qty * l.unitPriceMinor)}</span></li>)}
                                <li className="xs-i2-x-tot"><span>{t('vat14')}</span><span className="bx-num">{money(i.vatMinor)}</span></li></ul>
                            </div>
                            <div>
                              <p className="bx-kicker">{t('payments')}</p>
                              <ul className="xs-i2-x-list">{i.paidMinor > 0 ? <li><span>{f.date(paidOn(i))}</span><span className="bx-num">{money(i.paidMinor)}</span></li> : <li className="bx-muted">{t('noPayments')}</li>}
                                <li className="xs-i2-x-tot"><span>{t('leftToPay')}</span><span className="bx-num">{money(i.openMinor)}</span></li></ul>
                            </div>
                            <div>
                              <p className="bx-kicker">{t('fromOrder')}</p>
                              <p>{i.order ? <Lnk to={`/bx/sales/orders/${i.order.id}`} go={go}>{i.order.number}</Lnk> : t('directInvoice')}</p>
                              <p className="bx-small bx-muted">{t('dueOnDate', { date: f.date(i.due) })}</p>
                              <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(`/bx/sales/invoices/${i.id}`)}>{t('openFull')}<Icon name={ch.end} size={14} /></button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
            {rows.length ? <tfoot><tr><td /><td colSpan={4}>{count(rows.length)} · {rangeWord(range)}</td><td className="bx-num">{money(totalSum(rows))}</td><td className="bx-num">{money(openSum(rows))}</td></tr></tfoot> : null}
          </table>
        </div>
        {!rows.length ? <p className="bx-empty">{t('noResults')}</p> : null}
      </section>
      <p className="bx-small bx-muted">{t('sampleNote')}</p>
    </div>
  );
}
