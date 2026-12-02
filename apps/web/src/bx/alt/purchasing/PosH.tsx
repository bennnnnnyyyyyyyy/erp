import { useMemo, useState } from 'react';
import { act } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { bills, expected, gross, itemName, supName, Top, useRun, useSort, whName } from './lib';
import { daysTxt, STAGE_RANK, StandWords, standing, useP2O } from './p2oshared';

// bxpos H: Ben's pick D with the critique fixed. Every column sorts (newest first by default); a "where it stands" column says late to
// arrive / arrives in N days / to pay by / paid, in words; open orders stand out and finished ones are quiet; a compact strip of what
// is still to arrive (late first) with the real receive call; and a warehouse filter for companies with many branches.

type View = 'open' | 'all' | 'done' | 'cancelled';
type K = 'number' | 'supplier' | 'wh' | 'date' | 'expected' | 'stand' | 'total';

export function PosH({ d, go, reload }: AltProps) {
  const { t, ar } = useP2O();
  const f = useFmt();
  const { busy, run, note } = useRun(reload);
  const [view, setView] = useState<View>('all');
  const [wh, setWh] = useState('');
  const [q, setQ] = useState('');
  const s = useSort<K>('date');
  const bl = useMemo(() => bills(d), [d]);
  const st = (id: string) => standing(d.pos.find((p) => p.id === id)!, bl);

  const open = d.pos.filter((p) => p.status === 'ordered').sort((a, b) => expected(a).localeCompare(expected(b)));
  const inWh = d.pos.filter((p) => !wh || (p.warehouseId ?? 'w1') === wh);
  const match = (v: View, status: string) => v === 'all' || (v === 'open' ? status === 'ordered' : v === 'done' ? status === 'received' : status === 'cancelled');
  const count = (v: View) => inWh.filter((p) => match(v, p.status)).length;
  const rows = s.sort(
    inWh.filter((p) => match(view, p.status)).filter((p) => !q || `${p.number} ${supName(d, p.supplierId)}`.toLowerCase().includes(q.toLowerCase())),
    {
      number: (p) => p.number, supplier: (p) => supName(d, p.supplierId), wh: (p) => whName(d, p), date: (p) => p.createdAt,
      expected: (p) => p.receivedAt ?? (p.status === 'ordered' ? expected(p) : ''), stand: (p) => -STAGE_RANK[st(p.id).stage], total: (p) => (p.status === 'cancelled' ? 0 : gross(p)),
    },
  );
  const live = rows.filter((p) => p.status !== 'cancelled');
  const late = open.filter((p) => st(p.id).stage === 'late');

  return (
    <div className="bx-page bx-wide xp2o-page">
      <Top screen="bxpos" go={go} crumbs={[{ label: t('home'), to: '/bx' }, { label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('purchaseOrders') }]} title={t('purchaseOrders')}
        sub={t('posHSub', { open: open.length, late: late.length })}
        actions={<button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="plus" size={16} />{t('newPo')}</button>} />
      {note}
      <section className="xp2o-strip" data-part="bxpos.band" aria-labelledby="xp2o-h-strip">
        <h2 className="bx-h3" id="xp2o-h-strip">{t('stillToArrive', { n: open.length })}</h2>
        {open.length ? (
          <ul className="xp2o-strip-list">
            {open.map((p) => {
              const x = st(p.id);
              return (
                <li key={p.id} className={`xp2o-strip-row${x.stage === 'late' ? ' xp2o-is-late' : ''}`}>
                  <StandWords s={x} fmt={f.date} />
                  <a href={`/bx/buy/orders/${p.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/orders/${p.id}`); }}><b>{p.number}</b></a>
                  <span>{supName(d, p.supplierId)}</span>
                  <span className="bx-muted xp2o-ell">{p.lines.map((l) => `${l.qty} ${itemName(d, l.itemId, ar)}`).join(', ')} · {whName(d, p)}</span>
                  <span className="xp2o-grow" />
                  {p.past ? <span className="bx-small bx-muted">{t('sampleReadOnly')}</span>
                    : <button type="button" className="bx-btn bx-btn-primary xp2o-btn-sm" disabled={busy} onClick={() => run(() => act.receive(p.id), t('receivedDone', { n: p.number }))}><Icon name="truck" size={16} />{t('receiveGoods')}</button>}
                </li>
              );
            })}
          </ul>
        ) : <p className="bx-muted">{t('nothingToArrive')}</p>}
      </section>
      <div className="xp2o-bar" data-part="bxpos.filters">
        <div className="bx-seg" role="group" aria-label={t('show')} data-part="bxpos.views">
          {(['all', 'open', 'done', 'cancelled'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{t(v === 'all' ? 'vAll' : v === 'open' ? 'vOpen' : v === 'done' ? 'vDone' : 'vCancelled', { n: count(v) })}</button>
          ))}
        </div>
        <label className="xp2o-field"><span>{t('warehouse')}</span>
          <select value={wh} onChange={(e) => setWh(e.target.value)}>
            <option value="">{t('allWarehouses')}</option>
            {d.warehouses.map((w) => <option key={w.id} value={w.id}>{ar && w.nameAr ? w.nameAr : w.name}</option>)}
          </select>
        </label>
        <label className="xp2o-search"><span className="xp2o-ico" aria-hidden="true"><Icon name="search" size={16} /></span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchPo')} aria-label={t('searchPo')} /></label>
      </div>
      <div className="bx-panel bx-tablewrap" data-part="bxpos.table">
        <table className="bx-table xp2o-table">
          <caption className="bx-sr">{t('purchaseOrders')}</caption>
          <thead><tr>
            {s.th('number', t('hNo'))}{s.th('supplier', t('supplier'))}{s.th('wh', t('hWh'))}{s.th('date', t('hOrdered'))}
            {s.th('expected', <span title={t('hDueFull')}>{t('hDue')}</span>)}{s.th('stand', t('hStand'))}{s.th('total', t('hTotal'), true)}
          </tr></thead>
          <tbody>
            {rows.map((p) => {
              const x = st(p.id);
              const quiet = x.stage === 'paid' || x.stage === 'cancelled';
              return (
                <tr key={p.id} className={`xp2o-row${quiet ? ' xp2o-quiet' : ' xp2o-live'}${x.stage === 'late' || x.stage === 'billLate' ? ' xp2o-row-bad' : ''}`} onClick={() => go(`/bx/buy/orders/${p.id}`)}>
                  <td><a href={`/bx/buy/orders/${p.id}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); go(`/bx/buy/orders/${p.id}`); }}>{p.number}</a></td>
                  <td>{supName(d, p.supplierId)}</td>
                  <td className="bx-muted">{whName(d, p)}</td>
                  <td className="xp2o-nw bx-muted">{f.date(p.createdAt)}</td>
                  <td className="xp2o-nw">{p.status === 'ordered' ? <b>{f.date(expected(p))}</b> : p.receivedAt ? f.date(p.receivedAt) : '—'}</td>
                  <td><StandWords s={x} fmt={f.short} wide /></td>
                  <td className="bx-num xp2o-nw">{p.status === 'cancelled' ? <s className="bx-muted">{whole(gross(p))}</s> : whole(gross(p))}</td>
                </tr>
              );
            })}
            {rows.length ? null : <tr><td colSpan={7} className="bx-muted">{t('noneMatch')}</td></tr>}
          </tbody>
          <tfoot><tr><th scope="row" colSpan={6} className="xp2o-foot-l">{t('shownTotal', { n: live.length })}</th><td className="bx-num xp2o-nw"><b>{whole(live.reduce((n, p) => n + gross(p), 0))}</b></td></tr></tfoot>
        </table>
      </div>
      <p className="bx-small bx-muted xp2o-foot">{t('sampleNoteOrders', { days: daysTxt(t, 3) })}</p>
    </div>
  );
}
