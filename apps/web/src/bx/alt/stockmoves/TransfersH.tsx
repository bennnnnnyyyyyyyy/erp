import { useState } from 'react';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { SortTh, useSort } from '../sales/shared';
import { Badge, Route, TR, wh } from './common';
import { allTransfers, reasonOf, type XTransfer } from './facts';
import { SCrumbs, SLink, SNote, TrActs, TR_RANK, trNeeds, unitsOf, useAct, useS, valueOf } from './s2rshared';

// Transfers H (2 Dec 2026, round 2): by branch pair. A from -> to grid: each cell says how many transfers and units went that way and
// whether any is still open; row and column totals say what each branch sent and got. With more than six branches the grid becomes a
// sortable list of routes (only the pairs that moved stock). A cell or route picks the transfers in the table below. That table fits
// about 1060 px: the route sits under the number, and the status column holds the step's button when a transfer needs someone.

type K = 'number' | 'units' | 'value' | 'date' | 'status';
type RK = 'route' | 'n' | 'units' | 'open';
const GRID_MAX = 6;
const pairKey = (x: XTransfer) => `${x.fromWarehouseId}>${x.toWarehouseId}`;
const moved = (x: XTransfer) => x.status !== 'rejected' && x.status !== 'cancelled';

export function TransfersH({ d, go, reload }: AltProps) {
  const { t, ar } = useS();
  const f = useFmt();
  const { msg, run, busy } = useAct(reload);
  const [pair, setPair] = useState('');
  const ts = useSort<K>('date');
  const rsort = useSort<RK>('units');
  const all = allTransfers(d);
  const ws = d.warehouses;
  const cell = (from: string, to: string) => {
    const xs = all.filter((x) => x.fromWarehouseId === from && x.toWarehouseId === to);
    const ok = xs.filter(moved);
    return { n: ok.length, units: ok.reduce((s, x) => s + unitsOf(x.lines), 0), open: xs.filter(trNeeds).length };
  };
  const pairs = [...new Set(all.map(pairKey))].map((k) => { const [from, to] = k.split('>') as [string, string]; return { k, from, to, ...cell(from, to) }; });
  const busiest = [...pairs].sort((a, b) => b.units - a.units)[0];
  const totalUnits = pairs.reduce((s, p) => s + p.units, 0);
  const sent = (w: string) => pairs.filter((p) => p.from === w).reduce((s, p) => s + p.units, 0);
  const got = (w: string) => pairs.filter((p) => p.to === w).reduce((s, p) => s + p.units, 0);
  const chosen = pairs.find((p) => p.k === pair);
  const list = all.filter((x) => !pair || pairKey(x) === pair);
  const rows = ts.by(list, (x, k) => (k === 'number' ? x.number : k === 'units' ? unitsOf(x.lines) : k === 'value' ? valueOf(x.lines) : k === 'status' ? TR_RANK[x.status] ?? 9 : x.createdAt));
  const routeRows = rsort.by(pairs, (p, k) => (k === 'route' ? `${wh(d, p.from)} ${wh(d, p.to)}` : p[k]));
  const pick = (k: string) => setPair(pair === k ? '' : k);

  return (
    <div className="bx-page bx-wide xs2r-page">
      <SCrumbs go={go} items={[{ label: t('trsTitle') }]} />
      <header className="xs2r-head" data-part="bxtransfers.title">
        <div>
          <p className="bx-kicker">{t('byPair')}</p>
          <h1 className="bx-h1">{t('trsTitle')}</h1>
          <p className="xs2r-sub">{busiest && totalUnits ? t('busiestWords', { route: `${wh(d, busiest.from)} → ${wh(d, busiest.to)}`, n: busiest.n, units: busiest.units, pct: Math.round((busiest.units / totalUnits) * 100) }) : t('noTransfersYet')}</p>
        </div>
        <div className="xs2r-acts" data-part="bxtransfers.actions">
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/transfers')}><Icon name="plus" size={16} />{t('newTransfer')}</button>
        </div>
      </header>
      <SNote msg={msg} />

      <section className="bx-panel xs2r-tablewrap" data-part="bxtransfers.band">
        <h2 className="bx-h3 xs2r-pad">{ws.length <= GRID_MAX ? t('gridTitle') : t('routesTitle')}</h2>
        {ws.length <= GRID_MAX ? (
          <table className="xs2r-grid">
            <thead><tr><th scope="col" className="xs2r-corner">{t('fromDown')} <span aria-hidden="true">{ar ? '←' : '→'}</span> {t('toAcross')}</th>{ws.map((w) => <th key={w.id} scope="col">{wh(d, w.id)}</th>)}<th scope="col" className="xs2r-gtot">{t('sentTotal')}</th></tr></thead>
            <tbody>{ws.map((from) => (
              <tr key={from.id}>
                <th scope="row">{wh(d, from.id)}</th>
                {ws.map((to) => {
                  if (from.id === to.id) return <td key={to.id} className="xs2r-gself" aria-label={t('sameBranch')}>—</td>;
                  const c = cell(from.id, to.id);
                  const k = `${from.id}>${to.id}`;
                  return (
                    <td key={to.id} className={c.open ? 'xs2r-gopen' : undefined}>
                      {c.n || c.open ? (
                        <button type="button" className="xs2r-gbtn" aria-pressed={pair === k} onClick={() => pick(k)} aria-label={t('cellAria', { from: wh(d, from.id), to: wh(d, to.id), n: c.n, units: c.units })}>
                          <b>{t('trN', { n: c.n })}</b>
                          <span className="xs2r-small">{t('unitsN', { n: c.units })}</span>
                          {c.open ? <span className="xs2r-small xs2r-warnword">{t('openN', { n: c.open })}</span> : null}
                        </button>
                      ) : <span className="bx-muted xs2r-small">{t('none')}</span>}
                    </td>
                  );
                })}
                <td className="bx-num xs2r-gtot">{sent(from.id)}</td>
              </tr>
            ))}</tbody>
            <tfoot><tr><th scope="row">{t('gotTotal')}</th>{ws.map((w) => <td key={w.id} className="bx-num xs2r-gtot">{got(w.id)}</td>)}<td className="bx-num xs2r-gtot"><b>{totalUnits}</b></td></tr></tfoot>
          </table>
        ) : (
          <table className="bx-table xs2r-table">
            <thead><tr>
              <SortTh col="route" s={rsort.s} press={rsort.press} label={t('fromTo')} text />
              <SortTh col="n" s={rsort.s} press={rsort.press} label={t('colTr')} num />
              <SortTh col="units" s={rsort.s} press={rsort.press} label={t('units')} num />
              <SortTh col="open" s={rsort.s} press={rsort.press} label={t('colOpen')} num />
            </tr></thead>
            <tbody>{routeRows.map((p) => (
              <tr key={p.k} className={pair === p.k ? 'xs2r-sel' : p.open ? 'xs2r-needs' : undefined}>
                <td><button type="button" className="xs2r-linkbtn" aria-pressed={pair === p.k} onClick={() => pick(p.k)}><Route from={wh(d, p.from)} to={wh(d, p.to)} /></button></td>
                <td className="bx-num">{p.n}</td><td className="bx-num">{p.units}</td><td className="bx-num">{p.open ? <b className="xs2r-warnword">{p.open}</b> : 0}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
        <p className="bx-small bx-muted xs2r-pad">{t('gridNote')}</p>
      </section>

      <section className="bx-panel xs2r-tablewrap" data-part="bxtransfers.table">
        <div className="xs2r-tablehead xs2r-pad">
          <h2 className="bx-h3">{chosen ? <Route from={wh(d, chosen.from)} to={wh(d, chosen.to)} /> : t('allRoutes')}: {rows.length}</h2>
          {pair ? <button type="button" className="bx-link" onClick={() => setPair('')}>{t('allRoutes')}</button> : null}
        </div>
        <table className="bx-table xs2r-table">
          <thead><tr>
            <SortTh col="number" s={ts.s} press={ts.press} label={t('colNo')} text />
            <th scope="col">{t('reason')}</th>
            <SortTh col="units" s={ts.s} press={ts.press} label={t('units')} num />
            <SortTh col="value" s={ts.s} press={ts.press} label={t('colValue')} num />
            <SortTh col="date" s={ts.s} press={ts.press} label={t('date')} />
            <SortTh col="status" s={ts.s} press={ts.press} label={t('statusAction')} text />
          </tr></thead>
          <tbody>{rows.map((x) => (
            <tr key={x.id} className={trNeeds(x) ? 'xs2r-needs' : x.past ? 'xs2r-past' : undefined}>
              <td><SLink to={`/bx/stock/transfers/${x.id}`} go={go} className="xs2r-strong">{x.number}</SLink>{pair ? null : <div className="xs2r-small bx-muted xs2r-nowrap"><Route from={wh(d, x.fromWarehouseId)} to={wh(d, x.toWarehouseId)} /></div>}</td>
              <td><div className="xs2r-clip xs2r-clip-s" title={reasonOf(x, ar)}>{reasonOf(x, ar)}</div></td>
              <td className="bx-num">{unitsOf(x.lines)}</td>
              <td className="bx-num xs2r-nowrap">{whole(valueOf(x.lines))}</td>
              <td className="xs2r-nowrap">{f.short(x.createdAt)}</td>
              <td className="xs2r-nowrap">{trNeeds(x) ? <TrActs x={x} run={run} busy={busy} compact /> : <Badge map={TR} s={x.status} />}</td>
            </tr>
          ))}</tbody>
        </table>
      </section>
      <p className="bx-small bx-muted">{t('historyNote')}</p>
    </div>
  );
}
