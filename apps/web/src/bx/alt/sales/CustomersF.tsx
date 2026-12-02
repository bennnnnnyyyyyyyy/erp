import { useState } from 'react';
import type { Customer, Data } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { type AltProps, useW } from '../kit';
import { daysSince, downloadCsv, facts, Lnk, withVat } from './shared';
import { CUSTOMER_SINCE } from './facts';
import { SW } from './words';

// Customers, version F: segments (after Shopify's customer segments and Stripe's customer filters: behaviour only). A list of ready
// segments on the side, each with how many customers it holds; picking one shows what that group is worth (its share of all sales,
// its average order) above a table of who is in it, by what they bought. A segment can be saved as a file to call or message them.
type Seg = 'all' | 'repeat' | 'top' | 'quiet' | 'late' | 'new';
const SEGS: Seg[] = ['all', 'repeat', 'top', 'quiet', 'late', 'new'];
const SEG_KEY: Record<Seg, keyof typeof SW> = { all: 'segAll', repeat: 'segRepeat', top: 'segTop', quiet: 'segQuiet', late: 'segLate', new: 'segNew' };
const SEG_ABOUT: Record<Seg, keyof typeof SW> = { all: 'segAllAbout', repeat: 'segRepeatAbout', top: 'segTopAbout', quiet: 'segQuietAbout', late: 'segLateAbout', new: 'segNewAbout' };
type Col = 'name' | 'orders' | 'spent' | 'avg' | 'last';

const stats = (d: Data, c: Customer) => {
  const orders = d.orders.filter((o) => o.customerId === c.id && o.status !== 'cancelled');
  const spent = orders.reduce((s, o) => s + withVat(o), 0);
  return { orders: orders.length, spent, avg: orders.length ? Math.round(spent / orders.length) : 0, last: orders[0]?.createdAt ?? null };
};

export function CustomersF({ d, go }: AltProps) {
  const { t } = useW(SW);
  const f = useFmt();
  const [seg, setSeg] = useState<Seg>('all');
  const [sort, setSort] = useState<{ col: Col; asc: boolean }>({ col: 'spent', asc: false });
  const rows = d.customers.map((c) => ({ c, ...stats(d, c) }));
  const top3 = [...rows].sort((a, b) => b.spent - a.spent).slice(0, 3).map((r) => r.c.id);
  const thisYear = new Date().getFullYear();
  const inSeg = (s: Seg, r: (typeof rows)[number]) => s === 'all' || (s === 'repeat' && r.orders >= 3) || (s === 'top' && top3.includes(r.c.id))
    || (s === 'quiet' && (!r.last || daysSince(r.last) > 30)) || (s === 'late' && (facts(r.c.id)?.overdueMinor ?? 0) > 0) || (s === 'new' && (CUSTOMER_SINCE[r.c.id] ?? 0) >= thisYear - 2);
  const key = (r: (typeof rows)[number]): string | number => (sort.col === 'name' ? r.c.name : sort.col === 'orders' ? r.orders : sort.col === 'avg' ? r.avg : sort.col === 'last' ? r.last ?? '' : r.spent);
  const shown = rows.filter((r) => inSeg(seg, r)).sort((a, b) => { const x = key(a); const y = key(b); return (x < y ? -1 : x > y ? 1 : 0) * (sort.asc ? 1 : -1); });
  const allSpent = rows.reduce((s, r) => s + r.spent, 0) || 1;
  const segSpent = shown.reduce((s, r) => s + r.spent, 0);
  const segOrders = shown.reduce((s, r) => s + r.orders, 0);

  const head = (col: Col, label: keyof typeof SW, num = false) => (
    <th scope="col" className={num ? 'bx-num' : undefined} aria-sort={sort.col === col ? (sort.asc ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="bx-th-btn" onClick={() => setSort({ col, asc: sort.col === col ? !sort.asc : col === 'name' })}>{t(label)}{sort.col === col ? <span aria-hidden="true">{sort.asc ? ' ▲' : ' ▼'}</span> : null}</button>
    </th>
  );
  const csv = () => downloadCsv(`customers-${seg}.csv`, [[t('customer'), t('contact'), t('phone'), t('city'), t('ordersWord'), t('spent')], ...shown.map((r) => [r.c.name, r.c.contact, r.c.phone, r.c.city, r.orders, (r.spent / 100).toFixed(2)])]);

  return (
    <div className="bx-page bx-wide xsl-page">
      <header data-part="bxcustomers.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('customers') }]} />
        <div className="xsl-title"><h1 className="bx-h1">{t('customers')}</h1><span className="bx-muted">· {t(SEG_KEY[seg])}</span></div>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxcustomers.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/customers')}><Icon name="plus" size={16} />{t('newCustomer')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={csv}><Icon name="download" size={16} />{t('saveSegment')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/remind')}><Icon name="send" size={16} />{t('messageSegment')}</button>
      </div>
      <div className="xsl-seg-grid">
        <nav className="bx-panel xsl-seglist" aria-label={t('segments')} data-part="bxcustomers.views">
          <h2 className="bx-h3 xsl-pad-h">{t('segments')}</h2>
          <ul>
            {SEGS.map((s) => (
              <li key={s}>
                <button type="button" aria-pressed={seg === s} onClick={() => setSeg(s)}>
                  <span>{t(SEG_KEY[s])}<small>{t(SEG_ABOUT[s])}</small></span><b className="bx-count">{rows.filter((r) => inSeg(s, r)).length}</b>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="xsl-seg-main">
          <section className="xsl-segband" data-part="bxcustomers.band" aria-label={t('segmentWorth')}>
            <div><span className="bx-kpi-label">{t('customers')}</span><b>{t('nOfM', { n: shown.length, m: rows.length })}</b></div>
            <div><span className="bx-kpi-label">{t('shareOfSales')}</span><b>{Math.round((segSpent / allSpent) * 100)}%</b><span className="xsl-share"><span style={{ inlineSize: `${(segSpent / allSpent) * 100}%` }} /></span></div>
            <div><span className="bx-kpi-label">{t('spent')}</span><b className="bx-num">{whole(segSpent)}</b></div>
            <div><span className="bx-kpi-label">{t('avgOrder')}</span><b className="bx-num">{whole(segOrders ? Math.round(segSpent / segOrders) : 0)}</b></div>
          </section>
          <section className="bx-panel bx-tablewrap" data-part="bxcustomers.table">
            <table className="bx-table bx-table-rows">
              <thead><tr>{head('name', 'customer')}<th scope="col">{t('city')}</th>{head('orders', 'ordersWord', true)}{head('spent', 'spent', true)}{head('avg', 'avgOrder', true)}{head('last', 'lastOrder')}</tr></thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.c.id} onClick={() => go(`/bx/sales/customers/${r.c.id}`)}>
                    <td><Lnk to={`/bx/sales/customers/${r.c.id}`} go={go}>{r.c.name}</Lnk><span className="xsl-sub">{r.c.contact}{(facts(r.c.id)?.overdueMinor ?? 0) > 0 ? <> · <span className="bx-bad">{t('paysLate')}</span></> : null}</span></td>
                    <td className="bx-muted">{r.c.city}</td>
                    <td className="bx-num">{r.orders}</td>
                    <td className="bx-num"><b>{whole(r.spent)}</b></td>
                    <td className="bx-num">{whole(r.avg)}</td>
                    <td>{r.last ? <>{f.short(r.last)} <span className="bx-muted bx-small">({t('daysAgo', { n: daysSince(r.last) })})</span></> : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!shown.length ? <p className="bx-empty">{t('segEmpty')}</p> : null}
          </section>
          <p className="bx-small bx-muted">{t('spentNote')}</p>
        </div>
      </div>
    </div>
  );
}
