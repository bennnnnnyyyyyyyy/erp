import { useMemo, useState } from 'react';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { type Bill, bills, DAY, daysFrom, expected, gross, PoBadge, shortQty, supName, Top, usePW, whName } from './lib';

// bxpos E: Odoo-style purchase dashboard. A block of counts to act on (to receive, late, to pay) and a block of averages, then the
// orders with a receipt status and a billing status column, as Odoo's purchase list shows them.

type Filter = 'all' | 'toReceive' | 'late' | 'toPay' | 'received' | 'cancelled';
type SortKey = 'number' | 'supplier' | 'date' | 'total';

export function PosE({ d, go }: AltProps) {
  const { t } = usePW();
  const f = useFmt();
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [mine, setMine] = useState(false);
  const [sort, setSort] = useState<{ k: SortKey; up: boolean }>({ k: 'date', up: false });
  const bl = useMemo(() => bills(d), [d]);
  const billOf = (id: string): Bill | undefined => bl.find((b) => b.po.id === id);
  const late = (id: string) => { const p = d.pos.find((x) => x.id === id); return !!p && p.status === 'ordered' && daysFrom(expected(p)) < 0; };

  const recent = d.pos.filter((p) => p.status !== 'cancelled' && Date.now() - new Date(p.createdAt).getTime() <= 30 * DAY);
  const got = d.pos.filter((p) => p.status === 'received' && p.receivedAt);
  const avgOrder = recent.length ? recent.reduce((s, p) => s + gross(p), 0) / recent.length : 0;
  const lead = got.length ? got.reduce((s, p) => s + (new Date(p.receivedAt!).getTime() - new Date(p.createdAt).getTime()) / DAY, 0) / got.length : 0;
  const count = (x: Filter) => d.pos.filter((p) => match(x, p.id)).length;
  function match(x: Filter, id: string) {
    const p = d.pos.find((y) => y.id === id)!;
    const b = billOf(id);
    if (x === 'toReceive') return p.status === 'ordered';
    if (x === 'late') return late(id);
    if (x === 'toPay') return !!b && b.status !== 'paid';
    if (x === 'received') return p.status === 'received';
    if (x === 'cancelled') return p.status === 'cancelled';
    return true;
  }

  const rows = d.pos
    .filter((p) => match(filter, p.id))
    .filter((p) => !mine || p.createdBy === 'u1')
    .filter((p) => !q || `${p.number} ${supName(d, p.supplierId)}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => {
      const v = sort.k === 'number' ? a.number.localeCompare(b.number) : sort.k === 'supplier' ? supName(d, a.supplierId).localeCompare(supName(d, b.supplierId)) : sort.k === 'total' ? gross(a) - gross(b) : a.createdAt.localeCompare(b.createdAt);
      return sort.up ? v : -v;
    });
  const sum = rows.filter((p) => p.status !== 'cancelled').reduce((s, p) => s + gross(p), 0);

  const receipt = (id: string) => {
    const p = d.pos.find((x) => x.id === id)!;
    if (p.status === 'cancelled') return <span className="bx-muted">—</span>;
    if (p.status === 'ordered') return late(id) ? <span className="xp-flag bad"><Icon name="alert" size={14} />{t('lateBy', { n: -daysFrom(expected(p)) })}</span> : <span className="xp-flag">{t('waiting')}</span>;
    const ordered = p.lines.reduce((s, l) => s + l.qty, 0);
    const short = p.lines.reduce((s, _, i) => s + shortQty(p, i), 0);
    return short ? <span className="xp-flag warn"><Icon name="alert" size={14} />{t('partReceived', { p: Math.round(((ordered - short) / ordered) * 100) })}</span> : <span className="xp-flag ok"><Icon name="check" size={14} />{t('fullyReceived')}</span>;
  };
  const billing = (id: string) => {
    const b = billOf(id);
    if (!b) return <span className="bx-muted">{t('nothingBilled')}</span>;
    return b.status === 'paid' ? <span className="xp-flag ok"><Icon name="check" size={14} />{t('stPaid')}</span> : b.status === 'overdue' ? <span className="xp-flag bad"><Icon name="alert" size={14} />{t('billedOverdue')}</span> : <span className="xp-flag">{t('billedToPay')}</span>;
  };
  const th = (k: SortKey, label: string, num = false) => (
    <th scope="col" className={num ? 'bx-num' : undefined} aria-sort={sort.k === k ? (sort.up ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="xp-sort" onClick={() => setSort({ k, up: sort.k === k ? !sort.up : true })}>{label}{sort.k === k ? <Icon name="chevDown" size={12} className={sort.up ? 'bx-rot' : undefined} /> : null}</button>
    </th>
  );
  const tile = (x: Filter, label: string, tone = '') => (
    <button type="button" className={`xp-tile ${tone}`} aria-pressed={filter === x} onClick={() => setFilter(filter === x ? 'all' : x)}>
      <b>{count(x)}</b><span>{label}</span>
    </button>
  );

  return (
    <div className="bx-page bx-wide">
      <Top screen="bxpos" go={go} crumbs={[{ label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('purchaseOrders') }]} title={t('purchaseOrders')}
        actions={<button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="plus" size={16} />{t('newPo')}</button>} />
      <section className="xp-dash" data-part="bxpos.band" aria-label={t('overview')}>
        <div className="xp-dash-acts">{tile('toReceive', t('toReceive'))}{tile('late', t('late'), count('late') ? 'bad' : '')}{tile('toPay', t('billsToPay'))}</div>
        <dl className="xp-dash-avg">
          <div><dt>{t('avgOrder30')}</dt><dd>{whole(avgOrder)}</dd></div>
          <div><dt>{t('bought30')}</dt><dd>{whole(recent.reduce((s, p) => s + gross(p), 0))}</dd></div>
          <div><dt>{t('avgLead')}</dt><dd>{t('daysN', { n: Math.round(lead * 10) / 10 })}</dd></div>
        </dl>
      </section>
      <div className="xp-bar" data-part="bxpos.filters">
        <label className="xp-search"><Icon name="search" size={16} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchPo')} aria-label={t('searchPo')} /></label>
        <div className="bx-seg" role="group" aria-label={t('show')} data-part="bxpos.views">
          {(['all', 'toReceive', 'received', 'cancelled'] as const).map((x) => <button key={x} type="button" aria-pressed={filter === x} onClick={() => setFilter(x)}>{t(x === 'all' ? 'all' : x === 'toReceive' ? 'toReceive' : x === 'received' ? 'stReceived' : 'stCancelled')}</button>)}
        </div>
        <button type="button" className="bx-chip" aria-pressed={mine} onClick={() => setMine(!mine)}><Icon name="user" size={16} />{t('myOrders')}</button>
      </div>
      <div className="bx-panel bx-tablewrap" data-part="bxpos.table">
        <table className="bx-table bx-table-rows xp-table">
          <caption className="bx-sr">{t('purchaseOrders')}</caption>
          <thead><tr>{th('number', t('number'))}{th('supplier', t('supplier'))}{th('date', t('orderedOn'))}<th scope="col">{t('expectedOrGot')}</th><th scope="col">{t('receipt')}</th><th scope="col">{t('billing')}</th>{th('total', t('totalVat'), true)}</tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} onClick={() => go(`/bx/buy/orders/${p.id}`)}>
                <td><a href={`/bx/buy/orders/${p.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/orders/${p.id}`); }}>{p.number}</a><div className="bx-small bx-muted">{whName(d, p)}</div></td>
                <td>{supName(d, p.supplierId)}</td>
                <td className="bx-muted">{f.date(p.createdAt)}</td>
                <td>{p.receivedAt ? f.date(p.receivedAt) : p.status === 'ordered' ? <b>{f.date(expected(p))}</b> : '—'}</td>
                <td>{receipt(p.id)}</td>
                <td>{billing(p.id)}</td>
                <td className="bx-num">{p.status === 'cancelled' ? <s className="bx-muted">{whole(gross(p))}</s> : whole(gross(p))}</td>
              </tr>
            ))}
            {rows.length ? null : <tr><td colSpan={7} className="bx-muted">{t('noneMatch')}</td></tr>}
          </tbody>
          <tfoot><tr><th scope="row" colSpan={6}>{t('totalOfN', { n: rows.length })}</th><td className="bx-num"><b>{whole(sum)}</b></td></tr></tfoot>
        </table>
      </div>
      <p className="bx-small bx-muted xp-foot">{t('sampleNote')}</p>
    </div>
  );
}
