import { useState } from 'react';
import { Icon } from '../../icons';
import { whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { StatusPill } from './c2shared';
import { AgeKey, AgeWords, cityName, CreditWords, downloadCsv, facts, limitPct, Lnk, OwedTiles, useSort } from './shared';
import { abcOf, A_CUT, B_CUT, Chips, type Cls, Day, S3Th, type S3Key, useS3 } from './s3shared';

// Customers, version K (Ben, 2 Dec 2026, 21:14: "g is cool, find a way to merge d and g smartly"). D is kept as Ben liked it: money
// first, the three top figures (owed to you, late, late payers) and the status of each customer. G's A / B / C ranking by sales is
// not a separate block any more: it is a column (class and rank) and a filter (A, B, C), and the one bar on top says in words how
// the sales split between the classes. Every column sorts; newest order first by default. The call list (I) is its own page now:
// "Who to call today" (/bx/sales/collect), linked from here.
type Col = 'name' | 'cls' | 'sales' | 'status' | 'late' | 'credit' | 'last' | 'owes';
type St = 'all' | 'late' | 'ontime';
type ClsF = 'all' | Cls;
const CLS_WORD: Record<Cls, S3Key> = { A: 'clsA', B: 'clsB', C: 'clsC' };

export function CustomersK({ d, go }: AltProps) {
  const { t, ar } = useS3();
  const [st, setSt] = useState<St>('all');
  const [cf, setCf] = useState<ClsF>('all');
  const [q, setQ] = useState('');
  const { s, by, press } = useSort<Col>('last');
  const abc = abcOf(d);
  const rk = (id: string) => abc.get(id) ?? { cls: 'C' as Cls, rank: 0, sales: 0, share: 0, orders: 0 };
  const lastAt = (id: string) => d.orders.filter((o) => o.customerId === id && o.status !== 'cancelled').reduce((m, o) => (o.createdAt > m ? o.createdAt : m), '');
  const bal = (id: string) => facts(id)?.balanceMinor ?? 0;
  const late = (id: string) => facts(id)?.overdueMinor ?? 0;
  const stTest: Record<St, (id: string) => boolean> = { all: () => true, late: (id) => late(id) > 0, ontime: (id) => late(id) === 0 };
  const needle = q.trim().toLowerCase();
  const rows0 = d.customers.filter((c) => stTest[st](c.id) && (cf === 'all' || rk(c.id).cls === cf) && (!needle || `${c.name} ${c.city} ${c.contact}`.toLowerCase().includes(needle)));
  const rows = by(rows0, (c, k) => (k === 'name' ? c.name : k === 'cls' ? -rk(c.id).rank : k === 'sales' ? rk(c.id).sales : k === 'status' ? late(c.id) * 1000 + (facts(c.id)?.daysLate ?? 0) : k === 'late' ? late(c.id)
    : k === 'credit' ? limitPct(c.id) : k === 'owes' ? bal(c.id) : lastAt(c.id)));
  const total = [...abc.values()].reduce((n, r) => n + r.sales, 0) || 1;
  const cls = (['A', 'B', 'C'] as const).map((k) => { const ids = d.customers.filter((c) => rk(c.id).cls === k); const sales = ids.reduce((n, c) => n + rk(c.id).sales, 0); return { k, n: ids.length, sales, pct: Math.round((sales / total) * 100) }; });
  const th = (col: Col, label: S3Key, full: S3Key, o: { num?: boolean; text?: boolean } = {}) => <S3Th col={col} s={s} press={press} label={t(label)} full={t(full)} num={o.num} text={o.text} />;
  const csv = () => downloadCsv('customers.csv', [[t('hCustomer'), t('hClass'), t('hSales'), t('hOwes'), t('hLate'), t('hLast')],
    ...rows.map((c) => [c.name, rk(c.id).cls, Math.round(rk(c.id).sales / 100), Math.round(bal(c.id) / 100), Math.round(late(c.id) / 100), lastAt(c.id).slice(0, 10)])]);
  const sumBal = rows.reduce((n, c) => n + bal(c.id), 0);
  const sumLate = rows.reduce((n, c) => n + late(c.id), 0);
  const sumSales = rows.reduce((n, c) => n + rk(c.id).sales, 0);
  const lateN = d.customers.filter((c) => late(c.id) > 0).length;

  return (
    <div className="bx-page bx-wide xs3-page">
      <header data-part="bxcustomers.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('customers') }]} />
        <h1 className="bx-h1">{t('customers')}</h1>
        <p className="bx-muted xs3-lead">{t('kLead')}</p>
      </header>
      <div data-part="bxcustomers.band">
        <OwedTiles d={d} lateOn={st === 'late'} onLate={() => setSt(st === 'late' ? 'all' : 'late')} />
        <section className="bx-panel xs3-abcband" aria-label={t('abcTitle')}>
          <p className="xs3-says"><b>{t('abcSays', { n: cls[0]!.n, pct: cls[0]!.pct })}</b> {t('abcSaysRest', { b: cls[1]!.pct, c: cls[2]!.pct })}</p>
          <div className="xs3-abcbar" role="img" aria-label={cls.map((x) => `${t(CLS_WORD[x.k])}: ${x.pct}%`).join(', ')}>
            {cls.map((x) => (x.pct > 0 ? <span key={x.k} className={`xs3-abcseg xs3-abc-${x.k}`} style={{ inlineSize: `${x.pct}%` }}><b>{x.k}</b> {x.pct}%</span> : null))}
          </div>
        </section>
      </div>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxcustomers.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/customers')}><Icon name="plus" size={16} />{t('newCustomer')}</button>
        <button type="button" className="bx-btn" onClick={() => go('/bx/sales/collect')}><Icon name="phone" size={16} />{t('toCollect')}{lateN ? <span className="xs3-chip-n xs3-chip-n-bad">{lateN}</span> : null}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={csv}><Icon name="download" size={16} />{t('export')}</button>
        <span className="bx-cmd-gap" />
        <label className="bx-search bx-search-in">
          <Icon name="search" size={16} />
          <input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={t('searchCust')} aria-label={t('searchCust')} />
        </label>
      </div>
      <div className="xs3-filters" data-part="bxcustomers.filters">
        <Chips<St> label={t('show')} value={st} set={setSt} items={[
          { k: 'all', label: t('chipAll'), n: d.customers.length },
          { k: 'late', label: t('chipLate'), n: lateN, tone: 'bad' },
          { k: 'ontime', label: t('chipOnTime'), n: d.customers.length - lateN },
        ]} />
        <Chips<ClsF> label={t('hClassFull')} value={cf} set={setCf} items={[
          { k: 'all', label: t('clsAll') },
          ...cls.map((x) => ({ k: x.k, label: <><span className={`xs3-cls xs3-cls-${x.k}`} aria-hidden="true">{x.k}</span>{t('clsChip', { pct: x.pct })}</>, n: x.n })),
        ]} />
      </div>
      <section className="bx-panel xs3-tablebox" data-part="bxcustomers.table">
        <div className="bx-tablewrap">
          <table className="bx-table xs3-table xs3-ktable">
            <thead><tr>
              {th('name', 'hCustomer', 'hCustomer', { text: true })}{th('cls', 'hClass', 'hClassFull')}{th('sales', 'hSales', 'hSalesFull', { num: true })}
              {th('status', 'hStatus', 'hStatus')}{th('late', 'hLate', 'hLateFull')}{th('credit', 'hCredit', 'hCreditFull')}
              {th('last', 'hLast', 'hLastFull')}{th('owes', 'hOwes', 'hOwesFull', { num: true })}
            </tr></thead>
            <tbody>
              {rows.map((c) => {
                const r = rk(c.id);
                const lo = lastAt(c.id);
                return (
                  <tr key={c.id} className={`xs3-click${late(c.id) > 0 ? ' xs3-row-late' : ''}`} onClick={() => go(`/bx/sales/customers/${c.id}`)}>
                    <td><Lnk to={`/bx/sales/customers/${c.id}`} go={go} className="xs3-name">{c.name}</Lnk><span className="xs3-sub">{cityName(c.city, ar)} · {c.contact}</span></td>
                    <td><span className={`xs3-cls xs3-cls-${r.cls}`} title={t(CLS_WORD[r.cls])}>{r.cls}<span className="bx-sr"> {t(CLS_WORD[r.cls])}</span></span><span className="xs3-sub">{t('rankN', { n: r.rank })}</span></td>
                    <td className="bx-num"><b>{whole(r.sales)}</b><span className="xs3-sub">{t('shareN', { n: r.share })}</span></td>
                    <td><StatusPill id={c.id} /></td>
                    <td><AgeWords id={c.id} /></td>
                    <td className="xs3-creditcell"><CreditWords id={c.id} /></td>
                    <td>{lo ? <Day iso={lo} /> : <span className="bx-muted">—</span>}</td>
                    <td className="bx-num"><b>{whole(bal(c.id))}</b></td>
                  </tr>
                );
              })}
            </tbody>
            {rows.length ? (
              <tfoot><tr>
                <td>{t('shownN', { n: rows.length })}</td><td />
                <td className="bx-num">{whole(sumSales)}</td><td />
                <td>{sumLate > 0 ? <span className="bx-bad">{t('lateTotal', { amount: whole(sumLate) })}</span> : <span className="bx-muted">{t('nothingLate')}</span>}</td>
                <td colSpan={2} />
                <td className="bx-num">{whole(sumBal)}</td>
              </tr></tfoot>
            ) : null}
          </table>
        </div>
        {!rows.length ? <p className="bx-empty">{t('noResults')}</p> : null}
      </section>
      <AgeKey />
      <p className="bx-small bx-muted">{t('newestFirst')} {t('creditSample')}</p>
      <details className="xs3-explain">
        <summary>{t('abcHow')}</summary>
        <p>{t('abcHowText', { a: A_CUT, b: B_CUT })}</p>
      </details>
    </div>
  );
}
