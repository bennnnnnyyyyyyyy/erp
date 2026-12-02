import { Fragment, useMemo, useState } from 'react';
import { Icon } from '../../icons';
import { AgeBar } from '../../kit/viz';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { type Bill, BillBadge, billGross, bills, DAY, Top, usePW } from './lib';

// bxbills F: NetSuite-style accounts payable aging. One row per supplier, what we owe split by how late it is (not yet due, 1-30,
// 31-60, 61-90, over 90 days), a total row, and each supplier opens to show its bills. The date it is counted on can be changed.

const BUCKETS = ['notDue', 'b1', 'b2', 'b3', 'b4'] as const;
type Bucket = (typeof BUCKETS)[number];

export function BillsF({ d, go }: AltProps) {
  const { t } = usePW();
  const f = useFmt();
  const all = useMemo(() => bills(d), [d]);
  const [asOf, setAsOf] = useState<'today' | 'monthEnd'>('today');
  const [openRows, setOpenRows] = useState<string[]>([]);
  const [sort, setSort] = useState<Bucket | 'total'>('total');
  const now = new Date();
  const at = asOf === 'today' ? now.getTime() : new Date(now.getFullYear(), now.getMonth(), 0, 23, 59).getTime();
  // Open on the chosen date: billed by then and not paid (paid bills count as paid on their due date, sample).
  const openAt = all.filter((b) => new Date(b.date).getTime() <= at && (b.status !== 'paid' || new Date(b.due).getTime() > at));
  const late = (b: Bill) => Math.floor((at - new Date(b.due).getTime()) / DAY);
  const bucketOf = (b: Bill): Bucket => { const n = late(b); return n <= 0 ? 'notDue' : n <= 30 ? 'b1' : n <= 60 ? 'b2' : n <= 90 ? 'b3' : 'b4'; };
  const rows = d.suppliers.map((s) => {
    const bs = openAt.filter((b) => b.supplierId === s.id);
    const parts = BUCKETS.map((k) => bs.filter((b) => bucketOf(b) === k).reduce((n, b) => n + billGross(b), 0));
    return { s, bs, parts, total: parts.reduce((n, v) => n + v, 0) };
  }).filter((r) => r.bs.length)
    .sort((a, b) => (sort === 'total' ? b.total - a.total : b.parts[BUCKETS.indexOf(sort)]! - a.parts[BUCKETS.indexOf(sort)]!));
  const sums = BUCKETS.map((_, i) => rows.reduce((n, r) => n + r.parts[i]!, 0));
  const grand = sums.reduce((n, v) => n + v, 0);
  const label: Record<Bucket, string> = { notDue: t('notDueYet'), b1: t('late1to30'), b2: t('late31to60'), b3: t('late61to90'), b4: t('lateOver90') };
  const sortTh = (k: Bucket | 'total', text: string) => (
    <th scope="col" className="bx-num" aria-sort={sort === k ? 'descending' : 'none'}><button type="button" className="xp-sort" onClick={() => setSort(k)}>{text}{sort === k ? <Icon name="chevDown" size={12} /> : null}</button></th>
  );

  return (
    <div className="bx-page bx-wide">
      <Top screen="bxbills" go={go} crumbs={[{ label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('bills') }]} title={t('agingTitle')}
        sub={t('agingAsOf', { date: f.date(new Date(at).toISOString()) })}
        actions={<>
          <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/money/payments?view=out')}><Icon name="wallet" size={16} />{t('payBills')}</button>
        </>} />
      <div className="xp-bar" data-part="bxbills.filters">
        <span className="bx-small bx-muted">{t('countedOn')}</span>
        <div className="bx-seg" role="group" aria-label={t('countedOn')}>
          <button type="button" aria-pressed={asOf === 'today'} onClick={() => setAsOf('today')}>{t('today')}</button>
          <button type="button" aria-pressed={asOf === 'monthEnd'} onClick={() => setAsOf('monthEnd')}>{t('endLastMonth')}</button>
        </div>
        <span className="xp-grow" />
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setOpenRows(openRows.length ? [] : rows.map((r) => r.s.id))}>{openRows.length ? t('foldAll') : t('openAll')}</button>
      </div>
      <dl className="xp-age-sum" data-part="bxbills.band">
        {BUCKETS.map((k, i) => <div key={k} className={`a${i}`}><dt>{label[k]}</dt><dd>{whole(sums[i]!)}</dd></div>)}
        <div className="xp-grand"><dt>{t('totalOwed')}</dt><dd>{whole(grand)}</dd></div>
      </dl>
      <div className="bx-panel bx-tablewrap" data-part="bxbills.table">
        <table className="bx-table xp-table xp-aging">
          <thead><tr><th scope="col">{t('supplier')}</th><th scope="col">{t('ageShape')}</th>{BUCKETS.map((k) => <Fragment key={k}>{sortTh(k, label[k])}</Fragment>)}{sortTh('total', t('total'))}</tr></thead>
          <tbody>
            {rows.map((r) => {
              const isOpen = openRows.includes(r.s.id);
              return (
                <Fragment key={r.s.id}>
                  <tr className="xp-age-row">
                    <th scope="row">
                      <button type="button" className="xp-group-btn" aria-expanded={isOpen} onClick={() => setOpenRows(isOpen ? openRows.filter((x) => x !== r.s.id) : [...openRows, r.s.id])}>
                        <Icon name="chevDown" size={14} className={isOpen ? undefined : 'xp-rot-side'} />{r.s.name} <span className="bx-muted bx-small">· {t('nBills', { n: r.bs.length })}</span>
                      </button>
                    </th>
                    <td><AgeBar parts={r.parts} total={r.total} label={BUCKETS.map((k, i) => `${label[k]}: ${whole(r.parts[i]!)}`).join(', ')} /></td>
                    {r.parts.map((v, i) => <td key={BUCKETS[i]} className="bx-num">{v ? whole(v) : <span className="bx-muted">—</span>}</td>)}
                    <td className="bx-num"><b>{whole(r.total)}</b></td>
                  </tr>
                  {isOpen ? r.bs.map((b) => {
                    const k = bucketOf(b);
                    return (
                      <tr key={b.id} className="xp-age-bill">
                        <td colSpan={2}>
                          <a className="xp-link" href={`/bx/buy/bills/${b.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/bills/${b.id}`); }}>{b.number}</a>
                          <span className="bx-small bx-muted"> · {t('dueOnDate', { date: f.date(b.due) })} </span><BillBadge s={b.status} />
                        </td>
                        {BUCKETS.map((x) => <td key={x} className="bx-num">{x === k ? whole(billGross(b)) : ''}</td>)}
                        <td className="bx-num">{whole(billGross(b))}</td>
                      </tr>
                    );
                  }) : null}
                </Fragment>
              );
            })}
            {rows.length ? null : <tr><td colSpan={8} className="bx-muted">{t('nothingOwed')}</td></tr>}
          </tbody>
          <tfoot><tr><th scope="row" colSpan={2}>{t('total')}</th>{sums.map((v, i) => <td key={BUCKETS[i]} className="bx-num"><b>{whole(v)}</b></td>)}<td className="bx-num"><b>{whole(grand)}</b></td></tr></tfoot>
        </table>
      </div>
      <p className="bx-small bx-muted xp-foot">{t('sampleNote')}</p>
    </div>
  );
}
