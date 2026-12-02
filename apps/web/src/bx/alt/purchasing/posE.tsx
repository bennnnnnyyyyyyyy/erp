import { useMemo, useState } from 'react';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { type Bill, bills, DAY, daysFrom, expected, gross, shortQty, supName, Top, whName } from './lib';
import { useOW } from './wordsOrders';

// bxpos E: Odoo-style purchase dashboard. A block of counts to act on (to receive, late, to pay) and a block of averages, then the
// orders with a receipt status and a billing status column, as Odoo's purchase list shows them.

type Filter = 'all' | 'toReceive' | 'late' | 'toPay' | 'received' | 'cancelled';
type SortKey = 'number' | 'supplier' | 'date' | 'expected' | 'receipt' | 'billing' | 'total';

export function PosE({ d, go }: AltProps) {
  const { t, n } = useOW();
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

  // Sort keys for the status columns: what needs someone first (late, waiting), then the rest.
  const whenOf = (p: (typeof d.pos)[number]) => p.receivedAt ?? (p.status === 'ordered' ? expected(p) : '');
  const receiptRank = (id: string) => { const p = d.pos.find((x) => x.id === id)!; return p.status === 'cancelled' ? 4 : p.status === 'ordered' ? (late(id) ? 0 : 1) : p.lines.some((_, i) => shortQty(p, i)) ? 2 : 3; };
  const billingRank = (id: string) => { const b = billOf(id); return !b ? 3 : b.status === 'overdue' ? 0 : b.status === 'paid' ? 2 : 1; };
  const rows = d.pos
    .filter((p) => match(filter, p.id))
    .filter((p) => !mine || p.createdBy === 'u1')
    .filter((p) => !q || `${p.number} ${supName(d, p.supplierId)}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => {
      const v = sort.k === 'number' ? a.number.localeCompare(b.number) : sort.k === 'supplier' ? supName(d, a.supplierId).localeCompare(supName(d, b.supplierId))
        : sort.k === 'total' ? gross(a) - gross(b) : sort.k === 'expected' ? whenOf(a).localeCompare(whenOf(b))
        : sort.k === 'receipt' ? receiptRank(a.id) - receiptRank(b.id) : sort.k === 'billing' ? billingRank(a.id) - billingRank(b.id)
        : a.createdAt.localeCompare(b.createdAt);
      return (sort.up ? v : -v) || b.createdAt.localeCompare(a.createdAt);
    });
  const live = rows.filter((p) => p.status !== 'cancelled');
  const sum = live.reduce((s, p) => s + gross(p), 0);

  const receipt = (id: string) => {
    const p = d.pos.find((x) => x.id === id)!;
    if (p.status === 'cancelled') return <span className="bx-muted">—</span>;
    if (p.status === 'ordered') return late(id) ? <span className="xp-o-flag bad"><Icon name="alert" size={14} />{t('lateBy', { days: n('day', -daysFrom(expected(p))) })}</span> : <span className="xp-o-flag">{t('waiting')}</span>;
    const ordered = p.lines.reduce((s, l) => s + l.qty, 0);
    const short = p.lines.reduce((s, _, i) => s + shortQty(p, i), 0);
    return short ? <span className="xp-o-flag warn"><Icon name="alert" size={14} />{t('partReceived', { p: Math.round(((ordered - short) / ordered) * 100) })}</span> : <span className="xp-o-flag ok"><Icon name="check" size={14} />{t('fullyReceived')}</span>;
  };
  const billing = (id: string) => {
    const b = billOf(id);
    if (!b) return <span className="bx-muted">{t('nothingBilled')}</span>;
    return b.status === 'paid' ? <span className="xp-o-flag ok"><Icon name="check" size={14} />{t('stPaid')}</span> : b.status === 'overdue' ? <span className="xp-o-flag bad"><Icon name="alert" size={14} />{t('billedOverdue')}</span> : <span className="xp-o-flag">{t('billedToPay')}</span>;
  };
  const th = (k: SortKey, label: string, num = false) => (
    <th scope="col" className={num ? 'bx-num' : undefined} aria-sort={sort.k === k ? (sort.up ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="xp-o-sort" onClick={() => setSort({ k, up: sort.k === k ? !sort.up : k !== 'date' && k !== 'total' })}>{label}<span className="xp-o-arrow" aria-hidden="true">{sort.k === k ? (sort.up ? '▲' : '▼') : '↕'}</span></button>
    </th>
  );
  const tile = (x: Filter, label: string, tone = '') => (
    <button type="button" className={`xp-o-tile ${tone}`} aria-pressed={filter === x} onClick={() => setFilter(filter === x ? 'all' : x)}>
      <b>{count(x)}</b><span>{label}</span>
    </button>
  );

  return (
    <div className="bx-page xp-o-page bx-wide">
      <Top screen="bxpos" go={go} crumbs={[{ label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('purchaseOrders') }]} title={t('purchaseOrders')}
        actions={<button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="plus" size={16} />{t('newPo')}</button>} />
      <section className="xp-o-dash" data-part="bxpos.band" aria-label={t('overview')}>
        <div className="xp-o-dash-acts">{tile('toReceive', t('toReceive'))}{tile('late', t('late'), count('late') ? 'bad' : '')}{tile('toPay', t('billsToPay'))}</div>
        <dl className="xp-o-dash-avg">
          <div><dt>{t('avgOrder30')}</dt><dd>{whole(avgOrder)}</dd></div>
          <div><dt>{t('bought30')}</dt><dd>{whole(recent.reduce((s, p) => s + gross(p), 0))}</dd></div>
          <div><dt>{t('avgLead')}</dt><dd>{n('day', Math.round(lead * 10) / 10)}</dd></div>
        </dl>
      </section>
      <div className="xp-o-bar" data-part="bxpos.filters">
        <label className="xp-o-search"><Icon name="search" size={16} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchPo')} aria-label={t('searchPo')} /></label>
        <div className="bx-seg" role="group" aria-label={t('show')} data-part="bxpos.views">
          {(['all', 'toReceive', 'received', 'cancelled'] as const).map((x) => <button key={x} type="button" aria-pressed={filter === x} onClick={() => setFilter(x)}>{t(x === 'all' ? 'all' : x === 'toReceive' ? 'toReceive' : x === 'received' ? 'stReceived' : 'stCancelled')}</button>)}
        </div>
        <button type="button" className="bx-chip" aria-pressed={mine} onClick={() => setMine(!mine)}><Icon name="user" size={16} />{t('myOrders')}</button>
      </div>
      <div className="bx-panel bx-tablewrap" data-part="bxpos.table">
        <table className="bx-table bx-table-rows xp-o-table">
          <caption className="bx-sr">{t('purchaseOrders')}</caption>
          <thead><tr>{th('number', t('number'))}{th('supplier', t('supplier'))}{th('date', t('orderedOn'))}{th('expected', t('expectedOrGot'))}{th('receipt', t('receipt'))}{th('billing', t('billing'))}{th('total', t('totalVat'), true)}</tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} onClick={() => go(`/bx/buy/orders/${p.id}`)}>
                <td><a href={`/bx/buy/orders/${p.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/orders/${p.id}`); }}>{p.number}</a><div className="bx-small bx-muted">{whName(d, p)}</div></td>
                <td>{supName(d, p.supplierId)}</td>
                <td className="bx-muted xp-o-date">{f.date(p.createdAt)}</td>
                <td className="xp-o-date">{p.receivedAt ? f.date(p.receivedAt) : p.status === 'ordered' ? <b>{f.date(expected(p))}</b> : '—'}</td>
                <td>{receipt(p.id)}</td>
                <td>{billing(p.id)}</td>
                <td className="bx-num">{p.status === 'cancelled' ? <s className="bx-muted">{whole(gross(p))}</s> : whole(gross(p))}</td>
              </tr>
            ))}
            {rows.length ? null : <tr><td colSpan={7} className="bx-muted">{t('noneMatch')}</td></tr>}
          </tbody>
          <tfoot><tr><th scope="row" colSpan={6}>{t('totalOfN', { orders: n('order', live.length) })}</th><td className="bx-num"><b>{whole(sum)}</b></td></tr></tfoot>
        </table>
      </div>
      <p className="bx-small bx-muted xp-o-foot">{t('sampleNote')}</p>
    </div>
  );
}
