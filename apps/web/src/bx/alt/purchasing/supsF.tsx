import { useState } from 'react';
import { vatOf } from '../../data';
import { Icon } from '../../icons';
import { Bars, ShareBars } from '../../kit/viz';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { DAY, gross, itemName, tn, Top, usePW } from './lib';

// bxsuppliers F: Coupa-style spend view. Where the buying money goes: by supplier or by item, over a chosen period, as bars with each
// one's share. Picking a supplier shows what we buy from it and its spend by month; the supplier's page is one click away.

type Period = 30 | 90 | 0;

export function SupsF({ d, go }: AltProps) {
  const { t, ar } = usePW();
  const f = useFmt();
  const [period, setPeriod] = useState<Period>(90);
  const [by, setBy] = useState<'supplier' | 'item'>('supplier');
  const [pick, setPick] = useState<string | null>(null);
  const pos = d.pos.filter((p) => p.status !== 'cancelled' && (!period || Date.now() - new Date(p.createdAt).getTime() <= period * DAY));
  const total = pos.reduce((s, p) => s + gross(p), 0);
  const bySup = d.suppliers.map((s) => ({ s, v: pos.filter((p) => p.supplierId === s.id).reduce((n, p) => n + gross(p), 0) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const itemSpend = (sid: string | null) => d.items.map((it) => ({ it, v: Math.round(pos.filter((p) => !sid || p.supplierId === sid).flatMap((p) => p.lines).filter((l) => l.itemId === it.id).reduce((n, l) => n + l.qty * l.unitCostMinor + vatOf(l.qty * l.unitCostMinor), 0)) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const picked = d.suppliers.find((s) => s.id === pick);
  const months = [...new Set(pos.map((p) => p.createdAt.slice(0, 7)))].sort();
  const monthly = (sid: string) => months.map((m) => pos.filter((p) => p.supplierId === sid && p.createdAt.startsWith(m)).reduce((n, p) => n + gross(p), 0) / 100);

  return (
    <div className="bx-page bx-wide">
      <Top screen="bxsuppliers" go={go} crumbs={[{ label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('suppliers') }]} title={t('spendTitle')}
        sub={tn(t, 'spendLead', pos.length, { amount: whole(total) })}
        actions={<button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newSupplier')}><Icon name="plus" size={16} />{t('newSupplier')}</button>} />
      <div className="xp-bar" data-part="bxsuppliers.filters">
        <div className="bx-seg" role="group" aria-label={t('period')}>
          {([30, 90, 0] as const).map((x) => <button key={x} type="button" aria-pressed={period === x} onClick={() => setPeriod(x)}>{x ? t('lastNDays', { n: x }) : t('allTime')}</button>)}
        </div>
        <div className="bx-seg" role="group" aria-label={t('groupBy')} data-part="bxsuppliers.views">
          <button type="button" aria-pressed={by === 'supplier'} onClick={() => setBy('supplier')}>{t('bySupplier')}</button>
          <button type="button" aria-pressed={by === 'item'} onClick={() => { setBy('item'); setPick(null); }}>{t('byItem')}</button>
        </div>
      </div>
      <div className="xp-spend">
        <section className="bx-panel xp-pad" data-part="bxsuppliers.table" aria-labelledby="xpi-sp-h">
          <h2 className="bx-h3" id="xpi-sp-h">{by === 'supplier' ? t('spendBySupplier') : t('spendByItem')}</h2>
          {by === 'supplier' ? (
            bySup.length ? <>
              <ShareBars fmt={whole} rows={bySup.map((x) => ({ k: x.s.id, label: x.s.name, value: x.v }))} />
              <div className="xp-pickrow" role="group" aria-label={t('pickSupplier')}>
                {bySup.map((x) => <button key={x.s.id} type="button" className="bx-chip" aria-pressed={pick === x.s.id} onClick={() => setPick(pick === x.s.id ? null : x.s.id)}>{x.s.name}</button>)}
              </div>
            </> : <p className="bx-muted">{t('noSpend')}</p>
          ) : (
            itemSpend(null).length ? <ShareBars fmt={whole} rows={itemSpend(null).map((x) => ({ k: x.it.id, label: itemName(d, x.it.id, ar), value: x.v }))} /> : <p className="bx-muted">{t('noSpend')}</p>
          )}
        </section>
        <aside className="bx-panel xp-pad" data-part="bxsuppliers.side" aria-labelledby="xpi-sp-side">
          {picked ? <>
            <h2 className="bx-h3" id="xpi-sp-side">{picked.name}</h2>
            <p className="bx-small bx-muted">{t('whatWeBuy')}</p>
            <ul className="xp-plain">{itemSpend(picked.id).map((x) => <li key={x.it.id}><span>{itemName(d, x.it.id, ar)}</span><b className="bx-num">{whole(x.v)}</b></li>)}</ul>
            {months.length > 1 ? <Bars labels={months.map((m) => f.month(m))} series={[{ name: t('spendEgp'), values: monthly(picked.id), tone: 'a' }]} height={120} /> : null}
            <button type="button" className="bx-btn" onClick={() => go(`/bx/buy/suppliers/${picked.id}`)}>{t('openSupplier')}</button>
          </> : <>
            <h2 className="bx-h3" id="xpi-sp-side">{t('topFacts')}</h2>
            <dl className="xp-dl">
              <div><dt>{t('biggestSupplier')}</dt><dd>{bySup[0] ? `${bySup[0].s.name} · ${Math.round((bySup[0].v / (total || 1)) * 100)}%` : '—'}</dd></div>
              <div><dt>{t('biggestItem')}</dt><dd>{itemSpend(null)[0] ? itemName(d, itemSpend(null)[0]!.it.id, ar) : '—'}</dd></div>
              <div><dt>{t('ordersInPeriod')}</dt><dd>{pos.length}</dd></div>
              <div><dt>{t('avgOrder')}</dt><dd>{whole(pos.length ? total / pos.length : 0)}</dd></div>
            </dl>
            {bySup[0] && bySup[0].v / (total || 1) > 0.5 ? <p className="xp-flag warn"><Icon name="alert" size={14} />{t('oneSupplierRisk')}</p> : null}
            <p className="bx-small bx-muted">{t('pickHint')}</p>
          </>}
        </aside>
      </div>
    </div>
  );
}
