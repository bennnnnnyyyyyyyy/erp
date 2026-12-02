import { useState } from 'react';
import { Icon } from '../../icons';
import { Meter, Spark } from '../../kit/viz';
import { money, useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { Check, costHistory, DAY, itemName, lateDays, Missing, promisedAt, shortQty, supExtra, supStats, tn, Top, usePW, useSort } from './lib';

// bxsupplier G: SAP-style supplier evaluation for one supplier. An overall score made of three plain criteria (comes on time, sends
// the full quantity, keeps its prices), each with its own score and why; then every delivery, order by order, with its checks, and the
// price of each item over time.

export function SupG({ d, id, go }: AltProps) {
  const { t, ar } = usePW();
  const f = useFmt();
  const [onlyBad, setOnlyBad] = useState(false);
  const so = useSort<'po' | 'promised' | 'received' | 'lead' | 'ontime' | 'full' | 'value'>('received');
  const s = d.suppliers.find((x) => x.id === id);
  if (!s) return <Missing go={go} back="/bx/buy/suppliers" label={t('backToSuppliers')} />;
  const st = supStats(d, s);
  const itemIds = [...new Set(st.pos.flatMap((p) => p.lines.map((l) => l.itemId)))];
  const prices = itemIds.map((iid) => { const h = costHistory(d, s.id, iid); const a = h[0]?.cost ?? 0; const b = h[h.length - 1]?.cost ?? 0; return { iid, h, change: a ? ((b - a) / a) * 100 : 0 }; });
  const steady = prices.length ? Math.round(100 - Math.min(100, prices.reduce((n, p) => n + Math.abs(p.change), 0) / prices.length * 10)) : null;
  const crit = [
    { k: 'ontime', label: t('critOnTime'), v: st.onTimePct, why: st.got.length === 1 ? t('critOnTimeWhyOne', { n: st.got.filter((p) => lateDays(p) === 0).length }) : t('critOnTimeWhy', { n: st.got.filter((p) => lateDays(p) === 0).length, m: st.got.length }) },
    { k: 'full', label: t('critFull'), v: st.fullPct, why: t('critFullWhy') },
    { k: 'price', label: t('critPrice'), v: steady, why: tn(t, 'critPriceWhy', prices.filter((p) => p.change !== 0).length) },
  ];
  const scored = crit.filter((c) => c.v !== null);
  const overall = scored.length ? Math.round(scored.reduce((n, c) => n + (c.v ?? 0), 0) / scored.length) : null;
  const grade = overall === null ? '—' : overall >= 90 ? 'A' : overall >= 75 ? 'B' : overall >= 60 ? 'C' : 'D';
  const deliveries = st.got
    .map((p) => ({ p, late: lateDays(p), short: p.lines.reduce((n, _, i) => n + shortQty(p, i), 0), lead: Math.round((new Date(p.receivedAt!).getTime() - new Date(p.createdAt).getTime()) / DAY) }))
    .filter((x) => !onlyBad || x.late || x.short)
    .map((x) => ({ ...x, value: x.p.lines.reduce((n, l) => n + l.qty * l.unitCostMinor, 0) }));
  const shown = so.sort(deliveries, { po: (x) => x.p.number, promised: (x) => promisedAt(x.p), received: (x) => x.p.receivedAt ?? '', lead: (x) => x.lead, ontime: (x) => x.late, full: (x) => x.short, value: (x) => x.value });

  return (
    <div className="bx-page bx-wide">
      <Top screen="bxsupplier" go={go} crumbs={[{ label: t('suppliers'), to: '/bx/buy/suppliers' }, { label: s.name }]} kicker={t('scorecard')} title={s.name}
        sub={`${supExtra(s.id).cat[ar ? 1 : 0]} · ${s.city}`}
        actions={<>
          <button type="button" className="bx-btn" onClick={() => go(`/bx/buy/orders`)}><Icon name="cart" size={16} />{t('purchaseOrders')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="plus" size={16} />{t('newPo')}</button>
        </>} />
      <div className="xp-score-top" data-part="bxsupplier.next">
        <section className="bx-panel xp-pad xp-grade" aria-labelledby="xpi-gr-h">
          <h2 className="bx-h3" id="xpi-gr-h">{t('overallScore')}</h2>
          <p className="xp-grade-big"><b>{grade}</b><span>{overall === null ? t('noDeliveries') : t('scoreOf', { n: overall })}</span></p>
          <p className="bx-small bx-muted">{tn(t, 'basedOnN', st.got.length)}</p>
        </section>
        {crit.map((c) => (
          <section key={c.k} className="bx-panel xp-pad xp-crit" aria-labelledby={`xpi-c-${c.k}`}>
            <h2 className="bx-h3" id={`xpi-c-${c.k}`}>{c.label}</h2>
            <p className="xp-crit-v"><b>{c.v === null ? '—' : `${c.v}`}</b><small>/100</small></p>
            {c.v !== null ? <Meter used={c.v} of={100} label={`${c.label}: ${c.v}`} /> : null}
            <p className="bx-small bx-muted">{c.why}</p>
          </section>
        ))}
      </div>
      <section className="bx-panel" data-part="bxsupplier.lines" aria-labelledby="xpi-dl-h">
        <div className="xp-fast-head xp-pad-h">
          <h2 className="bx-h3" id="xpi-dl-h">{t('deliveries')}</h2>
          <span className="xp-grow" />
          <label className="xp-tick"><input type="checkbox" checked={onlyBad} onChange={(e) => setOnlyBad(e.target.checked)} />{t('onlyProblems')}</label>
        </div>
        <div className="bx-tablewrap">
          <table className="bx-table xp-table">
            <thead><tr>{so.th('po', t('purchaseOrder'))}{so.th('promised', t('promisedOn'))}{so.th('received', t('receivedOn'))}{so.th('lead', t('leadTime'), true)}{so.th('ontime', t('critOnTime'))}{so.th('full', t('critFull'))}{so.th('value', t('value'), true)}</tr></thead>
            <tbody>{shown.map((x) => (
              <tr key={x.p.id}>
                <td><a className="xp-link" href={`/bx/buy/orders/${x.p.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/orders/${x.p.id}`); }}>{x.p.number}</a></td>
                <td className="bx-muted xp-nowrap">{f.date(promisedAt(x.p))}</td>
                <td className="xp-nowrap">{f.date(x.p.receivedAt!)}</td>
                <td className="bx-num">{tn(t, 'daysN', x.lead)}</td>
                <td><Check ok={!x.late} label={x.late ? tn(t, 'lateBy', x.late) : t('onTime')} /></td>
                <td><Check ok={!x.short} label={x.short ? t('shortN', { n: x.short }) : t('fullQty')} /></td>
                <td className="bx-num">{whole(x.value)}</td>
              </tr>
            ))}
            {deliveries.length ? null : <tr><td colSpan={7} className="bx-muted">{onlyBad ? t('noProblems') : t('noDeliveries')}</td></tr>}</tbody>
          </table>
        </div>
      </section>
      <section className="bx-panel xp-pad" data-part="bxsupplier.side" aria-labelledby="xpi-pr-h">
        <h2 className="bx-h3" id="xpi-pr-h">{t('pricesOverTime')}</h2>
        <div className="xp-price-cards">
          {prices.map((p) => (
            <div key={p.iid} className="xp-price-card">
              <b>{itemName(d, p.iid, ar)}</b>
              <Spark values={p.h.map((x) => x.cost)} />
              <span className="bx-small">{money(p.h[p.h.length - 1]?.cost ?? 0)} · {p.change === 0 ? <span className="bx-muted">{t('noChange')}</span> : <span className={p.change > 0 ? 'bx-bad' : 'bx-good'}>{p.change > 0 ? '▲' : '▼'} {Math.abs(Math.round(p.change * 10) / 10)}%</span>}</span>
              <span className="bx-small bx-muted">{tn(t, 'nTimes', p.h.length)}</span>
            </div>
          ))}
        </div>
      </section>
      <p className="bx-small bx-muted xp-foot">{t('scoreSample')}</p>
    </div>
  );
}
