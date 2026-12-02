import { useState } from 'react';
import type { Customer, Data } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { type AltProps, useW } from '../kit';
import { AgeKey, AgeWords, cityName, daysSince, downloadCsv, facts, Lnk, OwedTiles, SortTh, useSort, withVat, useTn } from './shared';
import { CUSTOMER_SINCE } from './facts';
import { SW } from './words';

// Customers, version F: segments (after Shopify's customer segments: behaviour only). Ben (2 Dec 2026) asked for pages like
// customers D (its three top figures and its clear status) with graphs that are easy to read: so D's three figures sit on top; a
// list of ready segments on the side, each with how many customers it holds; picking one shows what that group is worth, then a
// table of who is in it with their status in words and what they owe, the age bar saying its point under it. Every column sorts.
type Seg = 'all' | 'repeat' | 'top' | 'quiet' | 'late' | 'new';
const SEGS: Seg[] = ['all', 'late', 'repeat', 'top', 'quiet', 'new'];
const SEG_KEY: Record<Seg, keyof typeof SW> = { all: 'segAll', repeat: 'segRepeat', top: 'segTop', quiet: 'segQuiet', late: 'segLate', new: 'segNew' };
const SEG_ABOUT: Record<Seg, keyof typeof SW> = { all: 'segAllAbout', repeat: 'segRepeatAbout', top: 'segTopAbout', quiet: 'segQuietAbout', late: 'segLateAbout', new: 'segNewAbout' };
type Col = 'name' | 'status' | 'orders' | 'spent' | 'owed' | 'last';

const stats = (d: Data, c: Customer) => {
  const orders = d.orders.filter((o) => o.customerId === c.id && o.status !== 'cancelled');
  const spent = orders.reduce((s, o) => s + withVat(o), 0);
  return { orders: orders.length, spent, last: orders[0]?.createdAt ?? null };
};

export function CustomersF({ d, go }: AltProps) {
  const { t, ar } = useW(SW);
  const tn = useTn();
  const f = useFmt();
  const [seg, setSeg] = useState<Seg>('all');
  const { s: sort, by, press } = useSort<Col>('owed');
  const rows = d.customers.map((c) => ({ c, ...stats(d, c) }));
  type Row = (typeof rows)[number];
  const top3 = [...rows].sort((a, b) => b.spent - a.spent).slice(0, 3).map((r) => r.c.id);
  const thisYear = new Date().getFullYear();
  const lateOf = (r: Row) => facts(r.c.id)?.overdueMinor ?? 0;
  const inSeg = (s: Seg, r: Row) => s === 'all' || (s === 'repeat' && r.orders >= 3) || (s === 'top' && top3.includes(r.c.id))
    || (s === 'quiet' && (!r.last || daysSince(r.last) > 30)) || (s === 'late' && lateOf(r) > 0) || (s === 'new' && (CUSTOMER_SINCE[r.c.id] ?? 0) >= thisYear - 2);
  const key = (r: Row, k: Col): string | number => (k === 'name' ? r.c.name : k === 'orders' ? r.orders
    : k === 'status' ? (lateOf(r) > 0 ? 2 : 1) * 1e12 + lateOf(r) : k === 'owed' ? facts(r.c.id)?.balanceMinor ?? 0 : k === 'last' ? r.last ?? '' : r.spent);
  const shown = by(rows.filter((r) => inSeg(seg, r)), key);
  const allSpent = rows.reduce((s, r) => s + r.spent, 0) || 1;
  const segSpent = shown.reduce((s, r) => s + r.spent, 0);
  const segOrders = shown.reduce((s, r) => s + r.orders, 0);
  const segOwed = shown.reduce((s, r) => s + (facts(r.c.id)?.balanceMinor ?? 0), 0);
  const segLate = shown.reduce((s, r) => s + lateOf(r), 0);
  const share = Math.round((segSpent / allSpent) * 100);
  const csv = () => downloadCsv(`customers-${seg}.csv`, [[t('customer'), t('contact'), t('phone'), t('city'), t('ordersWord'), t('spent'), t('owedCol'), t('lateTotal')], ...shown.map((r) => [r.c.name, r.c.contact, r.c.phone, cityName(r.c.city, ar), r.orders, (r.spent / 100).toFixed(2), ((facts(r.c.id)?.balanceMinor ?? 0) / 100).toFixed(2), (lateOf(r) / 100).toFixed(2)])]);
  const th = (col: Col, label: keyof typeof SW, o: { num?: boolean; text?: boolean } = {}) => <SortTh col={col} s={sort} press={press} label={t(label)} num={o.num} text={o.text} />;

  return (
    <div className="bx-page bx-wide xsl-page xsl-ci">
      <header data-part="bxcustomers.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('customers') }]} />
        <div className="xsl-title"><h1 className="bx-h1">{t('customers')}</h1><span className="bx-muted">· {t(SEG_KEY[seg])}</span></div>
      </header>
      <div data-part="bxcustomers.band">
        <OwedTiles d={d} lateOn={seg === 'late'} onLate={() => setSeg(seg === 'late' ? 'all' : 'late')} />
      </div>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxcustomers.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/customers')}><Icon name="plus" size={16} />{t('newCustomer')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={csv}><Icon name="download" size={16} />{t('saveSegment')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/remind')}><Icon name="send" size={16} />{t('messageSegment')}</button>
      </div>
      <div className="xsl-seg-grid">
        <nav className="bx-panel xsl-seglist" aria-label={t('segments')} data-part="bxcustomers.views">
          <h2 className="bx-h3">{t('segments')}</h2>
          <ul>
            {SEGS.map((s) => (
              <li key={s}>
                <button type="button" aria-pressed={seg === s} onClick={() => setSeg(s)}>
                  <span className="xsl-seglist-t">{t(SEG_KEY[s])}<small>{t(SEG_ABOUT[s])}</small></span><b className="xsl-seglist-n">{rows.filter((r) => inSeg(s, r)).length}</b>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="xsl-seg-main">
          <section className="xsl-segband" aria-label={t('segmentWorth')}>
            <div><span className="bx-kpi-label">{t('customers')}</span><b>{t('nOfM', { n: shown.length, m: rows.length })}</b></div>
            <div>
              <span className="bx-kpi-label">{t('shareOfSales')}</span><b>{share}%</b>
              <span className="xsl-share" aria-hidden="true"><span style={{ inlineSize: `${share}%` }} /></span>
              <small>{whole(segSpent)}</small>
            </div>
            <div><span className="bx-kpi-label">{t('avgOrder')}</span><b className="bx-num">{whole(segOrders ? Math.round(segSpent / segOrders) : 0)}</b><small>{tn('ordersN', segOrders)}</small></div>
            <div><span className="bx-kpi-label">{t('owedCol')}</span><b className="bx-num">{whole(segOwed)}</b><small className={segLate ? 'bx-bad' : undefined}>{segLate ? `${t('lateTotal')}: ${whole(segLate)}` : t('nothingLate')}</small></div>
          </section>
          <section className="bx-panel" data-part="bxcustomers.table">
            <p className="bx-small bx-muted xsl-tablehint">{t('biggestFirst')}</p>
            <div className="bx-tablewrap">
              <table className="bx-table bx-table-rows xsl-ftable">
                <thead><tr>{th('name', 'customer', { text: true })}{th('status', 'status')}{th('orders', 'ordersWord', { num: true })}{th('spent', 'spent', { num: true })}{th('owed', 'owedCol')}{th('last', 'lastOrder')}</tr></thead>
                <tbody>
                  {shown.map((r) => {
                    const x = facts(r.c.id);
                    return (
                      <tr key={r.c.id} onClick={() => go(`/bx/sales/customers/${r.c.id}`)}>
                        <td><Lnk to={`/bx/sales/customers/${r.c.id}`} go={go}>{r.c.name}</Lnk><span className="xsl-sub">{r.c.contact} · {cityName(r.c.city, ar)}</span></td>
                        <td>{lateOf(r) > 0 ? <span className="bx-badge bx-badge-bad">{t('stLate')}</span> : (x?.balanceMinor ?? 0) > 0 ? <span className="bx-badge bx-badge-ok">{t('stOnTime')}</span> : <span className="bx-badge bx-badge-done">{t('stNothing')}</span>}</td>
                        <td className="bx-num">{r.orders}</td>
                        <td className="bx-num">{whole(r.spent)}</td>
                        <td><AgeWords id={r.c.id} /></td>
                        <td className="xsl-nowrap">{r.last ? <span title={tn('daysAgo', daysSince(r.last))}>{f.short(r.last)}</span> : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
                {shown.length ? <tfoot><tr><td colSpan={2}>{tn('nCustomers', shown.length)}</td><td className="bx-num">{segOrders}</td><td className="bx-num">{whole(segSpent)}</td><td className="bx-num xsl-start">{whole(segOwed)}</td><td /></tr></tfoot> : null}
              </table>
            </div>
            {!shown.length ? <p className="bx-empty">{t('segEmpty')}</p> : null}
          </section>
          <AgeKey />
          <p className="bx-small bx-muted">{t('spentNote')}</p>
        </div>
      </div>
    </div>
  );
}
