import { useState } from 'react';
import { Icon } from '../../icons';
import { money, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { allInvoices, daysTo, downloadCsv, invTotal, type Invoice, Lnk, SortTh, useSort } from './shared';
import { custName, inLast, lateDays, openSum, ST_RANK, StBadge, stOf, totalSum, useCount, useI2, vatSum, Where, whName, whOf } from './i2shared';

// Invoices, version H: Ben's pick D, with the critique's fixes. Every column sorts (newest first by default: Ben, "allow me to sort on
// all tables by whatever, default newest"). The four figures are buttons that filter the list, so "Late" is one press away. A
// "left to pay" column; the due chip only for money still open; VAT over the last 30 days (a month-to-date figure read "EGP 0" on the
// 2nd). A warehouse filter for companies with many branches. Late and part-paid rows carry a coloured edge and a word.
type Tile = 'late' | 'week' | 'unpaid' | null;
type Col = 'number' | 'customer' | 'date' | 'due' | 'vat' | 'total' | 'left' | 'status';

export function InvoicesH({ d, go }: AltProps) {
  const { t, ar, f } = useI2();
  const count = useCount();
  const [tile, setTile] = useState<Tile>(null);
  const [wh, setWh] = useState('all');
  const [q, setQ] = useState('');
  const { s: sort, by, press } = useSort<Col>('date');
  const all = allInvoices(d);
  const late = all.filter((i) => i.status === 'overdue');
  const unpaid = all.filter((i) => i.status === 'unpaid');
  const week = all.filter((i) => i.status === 'unpaid' && daysTo(i.due) <= 7);
  const vat30 = all.filter((i) => inLast(i.date, 30));
  const oldest = late.reduce((m, i) => Math.max(m, lateDays(i)), 0);
  const whs = d.warehouses.filter((w) => all.some((i) => whOf(i) === w.id));
  const s = q.trim().toLowerCase();
  const base = tile === 'late' ? late : tile === 'week' ? week : tile === 'unpaid' ? unpaid : all;
  const rows0 = base.filter((i) => (wh === 'all' || whOf(i) === wh) && (!s || i.number.toLowerCase().includes(s) || custName(d, i.customerId).toLowerCase().includes(s)));
  const rows = by(rows0, (i: Invoice, k) => (k === 'number' ? i.number : k === 'customer' ? custName(d, i.customerId) : k === 'date' ? i.date : k === 'due' ? i.due
    : k === 'vat' ? i.vatMinor : k === 'total' ? invTotal(i) : k === 'left' ? i.openMinor : -ST_RANK[stOf(i)]));
  const th = (col: Col, label: Parameters<typeof t>[0], o: { num?: boolean; text?: boolean; title?: Parameters<typeof t>[0] } = {}) => <SortTh col={col} s={sort} press={press} label={t(label)} num={o.num} text={o.text} />;
  const tileBtn = (k: Exclude<Tile, null>, label: Parameters<typeof t>[0], value: number, sub: string, tone?: 'bad' | 'warn') => (
    <button type="button" className={`xs-i2-tile${tone ? ` ${tone}` : ''}`} aria-pressed={tile === k} onClick={() => setTile(tile === k ? null : k)}>
      <span className="xs-i2-tile-l">{tone === 'bad' ? <Icon name="alert" size={14} /> : null}{t(label)}</span>
      <b className="bx-num">{whole(value)}</b>
      <small>{sub}</small>
      <span className="xs-i2-tile-act">{tile === k ? t('showingThese') : t('showThese')}</span>
    </button>
  );
  const exportCsv = () => downloadCsv('invoices.csv', [[t('number'), t('customer'), t('invoiceDate'), t('dueOn'), t('vat14'), t('total'), t('leftToPay'), t('status')],
    ...rows.map((i) => [i.number, custName(d, i.customerId), i.date.slice(0, 10), i.due.slice(0, 10), i.vatMinor / 100, invTotal(i) / 100, i.openMinor / 100, stOf(i)])]);

  return (
    <div className="bx-page bx-wide xs-i2-page">
      <header data-part="bxinvoices.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('invoices') }]} />
        <h1 className="bx-h1">{t('invoices')}</h1>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxinvoices.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders?view=delivered')}><Icon name="plus" size={16} />{t('newInvoice')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('recordPayment')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={exportCsv}><Icon name="download" size={16} />{t('export')}</button>
        <span className="bx-cmd-gap" />
        <label className="bx-search bx-search-in"><Icon name="search" size={16} /><input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={t('searchInv')} aria-label={t('searchInv')} /></label>
      </div>
      <section className="xs-i2-tiles" data-part="bxinvoices.band" aria-label={t('figures')}>
        {tileBtn('late', 'tLate', openSum(late), late.length ? t('lateSub', { n: late.length, days: oldest }) : t('noneLate'), late.length ? 'bad' : undefined)}
        {tileBtn('week', 'tWeek', openSum(week), count(week.length), week.length ? 'warn' : undefined)}
        {tileBtn('unpaid', 'tUnpaid', openSum(unpaid), count(unpaid.length))}
        <div className="xs-i2-tile still">
          <span className="xs-i2-tile-l">{t('tVat30')}</span>
          <b className="bx-num">{whole(vatSum(vat30))}</b>
          <small>{t('vatSub', { n: vat30.length, sales: whole(totalSum(vat30) - vatSum(vat30)) })}</small>
        </div>
      </section>
      {late.length ? <p className="xs-i2-says" data-part="bxinvoices.side"><Icon name="alert" size={14} />{t('saysLate', { amount: whole(openSum(late)), n: late.length, days: oldest })}</p> : null}
      <div className="xs-i2-toolrow" data-part="bxinvoices.filters">
        {tile ? <button type="button" className="bx-chip" onClick={() => setTile(null)}>{t(tile === 'late' ? 'tLate' : tile === 'week' ? 'tWeek' : 'tUnpaid')} <Icon name="x" size={14} /><span className="bx-sr">{t('clearFilter')}</span></button> : null}
        {whs.length > 1 ? (
          <label className="xs-i2-inline"><span>{t('warehouse')}</span>
            <select value={wh} onChange={(e) => setWh(e.target.value)}><option value="all">{t('allWarehouses')}</option>{whs.map((w) => <option key={w.id} value={w.id}>{(ar ? w.nameAr : null) ?? w.name}</option>)}</select>
          </label>
        ) : null}
        <span className="bx-muted bx-small">{count(rows.length)} · {t('sortedBy')}</span>
      </div>
      <section className="bx-panel" data-part="bxinvoices.table">
        <div className="bx-tablewrap">
          <table className="bx-table bx-table-rows xs-i2-table">
            <thead><tr>{th('number', 'number', { text: true })}{th('customer', 'customer', { text: true })}{th('date', 'invoiceDate')}{th('due', 'dueOn')}{th('vat', 'vat14', { num: true })}{th('total', 'total', { num: true })}{th('left', 'leftToPay', { num: true })}{th('status', 'status')}</tr></thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id} className={`xs-i2-row xs-i2-st-${stOf(i)}`} onClick={() => go(`/bx/sales/invoices/${i.id}`)}>
                  <td><Lnk to={`/bx/sales/invoices/${i.id}`} go={go}>{i.number}</Lnk></td>
                  <td>{custName(d, i.customerId)}{whName(d, i, ar) && whs.length > 1 ? <small className="xs-i2-sub">{whName(d, i, ar)}</small> : null}</td>
                  <td className="xs-i2-nowrap">{f.date(i.date)}</td>
                  <td className="xs-i2-nowrap">{i.status === 'paid' ? <span className="bx-muted">{f.date(i.due)}</span> : <Where i={i} />}</td>
                  <td className="bx-num bx-muted">{money(i.vatMinor)}</td>
                  <td className="bx-num">{money(invTotal(i))}</td>
                  <td className="bx-num">{i.openMinor > 0 ? <b className={i.status === 'overdue' ? 'bx-bad' : undefined}>{money(i.openMinor)}</b> : <span className="bx-muted">—</span>}</td>
                  <td><StBadge i={i} /></td>
                </tr>
              ))}
            </tbody>
            {rows.length ? <tfoot><tr><td colSpan={4}>{count(rows.length)}</td><td className="bx-num">{money(vatSum(rows))}</td><td className="bx-num">{money(totalSum(rows))}</td><td className="bx-num">{money(openSum(rows))}</td><td /></tr></tfoot> : null}
          </table>
        </div>
        {!rows.length ? <p className="bx-empty">{t('noResults')}</p> : null}
      </section>
      <p className="bx-small bx-muted">{t('sampleNote')}</p>
    </div>
  );
}
