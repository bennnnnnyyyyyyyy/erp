import { useState } from 'react';
import { Icon } from '../../icons';
import { Initial } from '../../kit/viz';
import { whole } from '../../Shell';
import type { AltProps } from '../kit';
import { supExtra, supStats, termsOf, tn, Top, usePW } from './lib';

// bxsuppliers E: SAP-style supplier evaluation, as a comparison. The suppliers stand side by side as columns; each row is one measure
// (on time, full quantity, lead time, terms, spend, what we owe), the best in each row is marked. The person says what matters most and
// the overall score and rank follow; clicking a measure ranks the suppliers by that measure instead.

type Weight = 'balanced' | 'time' | 'money';
const W: Record<Weight, { time: number; qty: number; terms: number }> = { balanced: { time: 1, qty: 1, terms: 1 }, time: { time: 3, qty: 2, terms: 1 }, money: { time: 1, qty: 1, terms: 3 } };

export function SupsE({ d, go }: AltProps) {
  const { t, ar } = usePW();
  const [weight, setWeight] = useState<Weight>('balanced');
  const [by, setBy] = useState('score');
  const rows = d.suppliers.map((s) => ({ s, st: supStats(d, s), terms: termsOf(s.id) }));
  type R = (typeof rows)[number];
  const maxTerms = Math.max(1, ...rows.map((r) => r.terms));
  const w = W[weight];
  const score = (r: R) => Math.round(((r.st.onTimePct ?? 0) * w.time + (r.st.fullPct ?? 0) * w.qty + (r.terms / maxTerms) * 100 * w.terms) / (w.time + w.qty + w.terms));
  type Row = { k: string; label: string; get: (r: R) => number | null; show: (v: number | null) => string; best: 'high' | 'low' | null };
  const measures: Row[] = [
    { k: 'ontime', label: t('onTimeRate'), get: (r) => r.st.onTimePct, show: (v) => (v === null ? '—' : `${v}%`), best: 'high' },
    { k: 'full', label: t('fullRate'), get: (r) => r.st.fullPct, show: (v) => (v === null ? '—' : `${v}%`), best: 'high' },
    { k: 'lead', label: t('avgLead'), get: (r) => (r.st.got.length ? r.st.lead : null), show: (v) => (v === null ? '—' : tn(t, 'daysN', v)), best: 'low' },
    { k: 'terms', label: t('paymentTerms'), get: (r) => r.terms, show: (v) => tn(t, 'daysN', v ?? 0), best: 'high' },
    { k: 'orders', label: t('purchaseOrders'), get: (r) => r.st.pos.length, show: (v) => String(v ?? 0), best: null },
    { k: 'spend', label: t('spend'), get: (r) => r.st.spend, show: (v) => whole(v ?? 0), best: null },
    { k: 'open', label: t('openBills'), get: (r) => r.st.open, show: (v) => whole(v ?? 0), best: null },
  ];
  const m = measures.find((x) => x.k === by);
  // Rank by the score, or by the measure picked (best first; lead time: shortest first; no figure yet: last).
  const ranked = [...rows].sort((a, b) => {
    if (!m) return score(b) - score(a);
    const x = m.get(a); const y = m.get(b);
    if (x === null || y === null) return x === null ? (y === null ? 0 : 1) : -1;
    return m.best === 'low' ? x - y : y - x;
  });
  const bestOf = (row: Row) => {
    if (!row.best) return null;
    const vals = ranked.map(row.get).filter((v): v is number => v !== null);
    if (vals.length < 2 || new Set(vals).size < 2) return null;
    return row.best === 'high' ? Math.max(...vals) : Math.min(...vals);
  };
  const rankBtn = (k: string, label: string) => (
    <button type="button" className="xp-sortbtn" onClick={() => setBy(k)} aria-pressed={by === k}>
      {label}<span className={`xp-sortmark${by === k ? ' on' : ''}`} aria-hidden="true">{by === k ? '▼' : '↕'}</span>
    </button>
  );

  return (
    <div className="bx-page bx-wide">
      <Top screen="bxsuppliers" go={go} crumbs={[{ label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('suppliers') }]} title={t('compareSuppliers')} sub={t('compareLead')}
        actions={<button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newSupplier')}><Icon name="plus" size={16} />{t('newSupplier')}</button>} />
      <div className="xp-bar" data-part="bxsuppliers.filters">
        <span className="bx-small bx-muted" id="xpi-w-l">{t('whatMatters')}</span>
        <div className="bx-seg" role="group" aria-labelledby="xpi-w-l" data-part="bxsuppliers.views">
          {(['balanced', 'time', 'money'] as const).map((x) => <button key={x} type="button" aria-pressed={weight === x} onClick={() => { setWeight(x); setBy('score'); }}>{t(x === 'balanced' ? 'wBalanced' : x === 'time' ? 'wTime' : 'wMoney')}</button>)}
        </div>
        <span className="bx-small bx-muted">{t('rankedBy', { x: m ? m.label : t('overallScore') })}</span>
      </div>
      <div className="bx-panel bx-tablewrap" data-part="bxsuppliers.table">
        <table className="bx-table xp-table xp-compare">
          <thead>
            <tr>
              <th scope="col"><span className="bx-sr">{t('measure')}</span></th>
              {ranked.map((r, i) => (
                <th key={r.s.id} scope="col" className="xp-compare-col">
                  <span className="xp-rank">{t('rankN', { n: i + 1 })}</span>
                  <a href={`/bx/buy/suppliers/${r.s.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/suppliers/${r.s.id}`); }} className="xp-compare-name"><Initial name={r.s.name} /><span>{r.s.name}<small>{supExtra(r.s.id).cat[ar ? 1 : 0]} · {r.s.city}</small></span></a>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="xp-score-row" data-part="bxsuppliers.band">
              <th scope="row" aria-sort={by === 'score' ? 'descending' : 'none'}>{rankBtn('score', t('overallScore'))}</th>
              {ranked.map((r) => { const sc = score(r); return <td key={r.s.id}><span className="xp-score"><b>{sc}</b><small>/100</small></span><span className="xp-prog" aria-hidden="true"><span style={{ inlineSize: `${sc}%` }} /></span></td>; })}
            </tr>
            {measures.map((row) => {
              const best = bestOf(row);
              return (
                <tr key={row.k}>
                  <th scope="row" aria-sort={by === row.k ? (row.best === 'low' ? 'ascending' : 'descending') : 'none'}>{rankBtn(row.k, row.label)}</th>
                  {ranked.map((r) => { const v = row.get(r); const isBest = best !== null && v === best; return (
                    <td key={r.s.id} className={isBest ? 'xp-best' : undefined}>{row.show(v)}{isBest ? <span className="xp-best-tag"><Icon name="check" size={12} />{t('best')}</span> : null}</td>
                  ); })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="bx-small bx-muted xp-foot">{t('scoreHow')} {t('sampleNote')}</p>
    </div>
  );
}
