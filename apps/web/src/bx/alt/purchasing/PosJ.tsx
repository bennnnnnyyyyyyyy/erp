import { Fragment, useMemo, useState } from 'react';
import type { PO } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { bills, DAY, gross, supName, Top, useSort, whName } from './lib';
import { STAGE_RANK, StandWords, standing, useP2O } from './p2oshared';

// bxpos J: Ben's pick D seen by supplier and warehouse. A grid of what we bought from each supplier into each warehouse in a window
// (30 days, 90 days or all), with totals each way and the 30 days before beside it (like with like). Its point is said in words.
// Press a cell, a supplier or a warehouse to list just those orders below; every column of both tables sorts.

type Win = 30 | 90 | 0;
type GK = 'supplier' | 'total' | 'prev' | 'orders' | 'open' | `w:${string}`;
type OK = 'number' | 'date' | 'supplier' | 'wh' | 'stand' | 'total';

export function PosJ({ d, go }: AltProps) {
  const { t, ar } = useP2O();
  const f = useFmt();
  const [win, setWin] = useState<Win>(30);
  const [sel, setSel] = useState<{ s?: string; w?: string }>({});
  const g = useSort<GK>('total');
  const o = useSort<OK>('date');
  const bl = useMemo(() => bills(d), [d]);
  const now = Date.now();
  const age = (p: PO) => (now - new Date(p.createdAt).getTime()) / DAY;
  const inWin = (p: PO) => p.status !== 'cancelled' && (win === 0 || age(p) <= win);
  const inPrev = (p: PO) => p.status !== 'cancelled' && win !== 0 && age(p) > win && age(p) <= win * 2;
  // Every warehouse gets a column (many branches); with many, the grid scrolls sideways.
  const whs = d.warehouses;
  const wOf = (p: PO) => p.warehouseId ?? 'w1';
  const sum = (ps: PO[]) => ps.reduce((n, p) => n + gross(p), 0);
  const wName = (w: (typeof whs)[number]) => (ar && w.nameAr ? w.nameAr : w.name);
  const win1 = d.pos.filter(inWin);
  const total = sum(win1);
  const prevTotal = sum(d.pos.filter(inPrev));
  const grid = d.suppliers.map((s) => {
    const mine = win1.filter((p) => p.supplierId === s.id);
    return { s, total: sum(mine), prev: sum(d.pos.filter((p) => inPrev(p) && p.supplierId === s.id)), orders: mine.length, open: d.pos.filter((p) => p.supplierId === s.id && p.status === 'ordered').length,
      by: Object.fromEntries(whs.map((w) => [w.id, sum(mine.filter((p) => wOf(p) === w.id))])) as Record<string, number> };
  });
  const getters: Record<GK, (r: (typeof grid)[number]) => string | number> = {
    supplier: (r) => r.s.name, total: (r) => r.total, prev: (r) => r.prev, orders: (r) => r.orders, open: (r) => r.open,
    ...Object.fromEntries(whs.map((w) => [`w:${w.id}`, (r: (typeof grid)[number]) => r.by[w.id] ?? 0])),
  };
  const rows = g.sort(grid, getters);
  const top = [...grid].sort((a, b) => b.total - a.total)[0];
  const whTot = whs.map((w) => ({ w, v: sum(win1.filter((p) => wOf(p) === w.id)) })).sort((a, b) => b.v - a.v);
  const pct = (v: number) => (total ? Math.round((v / total) * 100) : 0);
  const winWord = win === 0 ? t('winAll') : t(win === 30 ? 'win30' : 'win90');

  const list = o.sort(d.pos.filter((p) => (win === 0 || age(p) <= win) && (!sel.s || p.supplierId === sel.s) && (!sel.w || wOf(p) === sel.w)), {
    number: (p) => p.number, date: (p) => p.createdAt, supplier: (p) => supName(d, p.supplierId), wh: (p) => whName(d, p), stand: (p) => -STAGE_RANK[standing(p, bl).stage], total: (p) => (p.status === 'cancelled' ? 0 : gross(p)),
  });
  const selW = whs.find((w) => w.id === sel.w);
  const selName = [sel.s ? supName(d, sel.s) : t('allSuppliers'), selW ? wName(selW) : t('allWarehouses')].join(' · ');
  const cell = (s: string | undefined, w: string | undefined, v: number, strong = false) => {
    const on = sel.s === s && sel.w === w;
    return (
      <button type="button" className={`xp2o-cellbtn${on ? ' xp2o-on' : ''}${v ? '' : ' xp2o-zero'}`} aria-pressed={on} onClick={() => setSel(on ? {} : { s, w })}>
        {strong ? <b>{whole(v)}</b> : whole(v)}
      </button>
    );
  };

  return (
    <div className="bx-page bx-wide xp2o-page">
      <Top screen="bxpos" go={go} crumbs={[{ label: t('home'), to: '/bx' }, { label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('purchaseOrders') }]} title={t('spendTitle')}
        actions={<button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="plus" size={16} />{t('newPo')}</button>} />
      <div className="xp2o-bar" data-part="bxpos.filters">
        <div className="bx-seg" role="group" aria-label={t('period')} data-part="bxpos.views">
          {([30, 90, 0] as const).map((x) => <button key={x} type="button" aria-pressed={win === x} onClick={() => setWin(x)}>{x === 0 ? t('winAll') : t(x === 30 ? 'win30' : 'win90')}</button>)}
        </div>
        {sel.s || sel.w ? <button type="button" className="bx-chip" onClick={() => setSel({})}><span className="xp2o-ico" aria-hidden="true"><Icon name="x" size={14} /></span>{t('clearPick')}</button> : null}
      </div>
      <section className="xp2o-say" data-part="bxpos.band" aria-label={t('whatItSays')}>
        <p className="xp2o-say-main">{total ? t('spendSays', { win: winWord, total: whole(total), top: top?.s.name ?? '—', topv: whole(top?.total ?? 0), p: pct(top?.total ?? 0) }) : t('spendNone', { win: winWord })}</p>
        {win !== 0 ? <p className="bx-small bx-muted">{prevTotal ? t('spendPrev', { win: winWord, prev: whole(prevTotal) }) : t('spendPrevNone')}</p> : null}
        {total > 0 && whTot.length > 1 ? <p className="bx-small bx-muted">{t('whSays', { wh: wName(whTot[0]!.w), p: pct(whTot[0]!.v) })}</p> : null}
      </section>
      <div className="bx-panel bx-tablewrap xp2o-gridwrap" data-part="bxpos.side">
        <table className="bx-table xp2o-table xp2o-grid">
          <caption className="bx-sr">{t('spendTitle')}</caption>
          <thead><tr>
            {g.th('supplier', t('supplier'))}
            {whs.map((w) => <Fragment key={w.id}>{g.th(`w:${w.id}`, <span className="xp2o-ell" title={wName(w)}>{wName(w)}</span>, true)}</Fragment>)}
            {g.th('total', t('hTotal'), true)}
            {g.th('prev', <span title={t('hPrevFull')}>{t('hPrev')}</span>, true)}
            {g.th('orders', t('hOrders'), true)}
            {g.th('open', <span title={t('hOpenFull')}>{t('hOpen')}</span>, true)}
            <th scope="col">{t('hShare')}</th>
          </tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.s.id} className={r.total ? undefined : 'xp2o-quiet'}>
              <th scope="row"><button type="button" className={`xp2o-cellbtn xp2o-cellname${sel.s === r.s.id && !sel.w ? ' xp2o-on' : ''}`} aria-pressed={sel.s === r.s.id && !sel.w} onClick={() => setSel(sel.s === r.s.id && !sel.w ? {} : { s: r.s.id })}>{r.s.name}</button></th>
              {whs.map((w) => <td key={w.id} className="bx-num">{cell(r.s.id, w.id, r.by[w.id] ?? 0)}</td>)}
              <td className="bx-num xp2o-nw"><b>{whole(r.total)}</b></td>
              <td className="bx-num xp2o-nw bx-muted">{win === 0 ? '—' : whole(r.prev)}</td>
              <td className="bx-num">{r.orders}</td>
              <td className="bx-num">{r.open ? <b>{r.open}</b> : <span className="bx-muted">0</span>}</td>
              <td><div className="xp2o-share"><span className="xp2o-share-bar" aria-hidden="true"><i style={{ inlineSize: `${pct(r.total)}%` }} /></span><span className="bx-small">{pct(r.total)}%</span></div></td>
            </tr>
          ))}</tbody>
          <tfoot><tr>
            <th scope="row">{t('allSuppliers')}</th>
            {whs.map((w) => <td key={w.id} className="bx-num">{cell(undefined, w.id, whTot.find((x) => x.w.id === w.id)?.v ?? 0, true)}</td>)}
            <td className="bx-num xp2o-nw"><b>{whole(total)}</b></td>
            <td className="bx-num xp2o-nw bx-muted">{win === 0 ? '—' : whole(prevTotal)}</td>
            <td className="bx-num">{win1.length}</td>
            <td className="bx-num">{d.pos.filter((p) => p.status === 'ordered').length}</td>
            <td className="bx-small">100%</td>
          </tr></tfoot>
        </table>
      </div>
      <section className="bx-panel xp2o-daybox" data-part="bxpos.table" aria-labelledby="xp2o-h-list">
        <h2 className="bx-h3" id="xp2o-h-list">{t('ordersFor', { what: selName, win: winWord, n: list.length })}</h2>
        <div className="bx-tablewrap">
          <table className="bx-table xp2o-table">
            <thead><tr>{o.th('number', t('hNo'))}{o.th('date', t('hOrdered'))}{o.th('supplier', t('supplier'))}{o.th('wh', t('hWh'))}{o.th('stand', t('hStand'))}{o.th('total', t('hTotal'), true)}</tr></thead>
            <tbody>
              {list.map((p) => {
                const st = standing(p, bl);
                return (
                  <tr key={p.id} className={`xp2o-row${st.stage === 'paid' || st.stage === 'cancelled' ? ' xp2o-quiet' : ' xp2o-live'}`} onClick={() => go(`/bx/buy/orders/${p.id}`)}>
                    <td><a href={`/bx/buy/orders/${p.id}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); go(`/bx/buy/orders/${p.id}`); }}>{p.number}</a></td>
                    <td className="xp2o-nw bx-muted">{f.date(p.createdAt)}</td>
                    <td>{supName(d, p.supplierId)}</td>
                    <td className="bx-muted">{whName(d, p)}</td>
                    <td><StandWords s={st} fmt={f.short} /></td>
                    <td className="bx-num xp2o-nw">{p.status === 'cancelled' ? <s className="bx-muted">{whole(gross(p))}</s> : whole(gross(p))}</td>
                  </tr>
                );
              })}
              {list.length ? null : <tr><td colSpan={6} className="bx-muted">{t('noneMatch')}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <p className="bx-small bx-muted xp2o-foot">{t('spendFoot')}</p>
    </div>
  );
}
