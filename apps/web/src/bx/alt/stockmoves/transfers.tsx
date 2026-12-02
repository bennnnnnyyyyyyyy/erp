import { useState } from 'react';
import { COST } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { allTransfers, reasonOf, type XTransfer } from './facts';
import { Badge, call, daysAgo, gateOf, hoursBetween, itemName, Note, person, Route, sumQty, TR, useRun, useX, wh, type WKey } from './common';

// Transfers list, three new versions (2 Dec 2026). D: transfer orders by step, approve, ship, in transit, receive (after Dynamics 365
// transfer orders, which ship into a transit warehouse and receive out of it). E: one card per warehouse with what to send and what to
// receive, opening a filtered list (after Odoo's inventory overview and its two-step transfers). F: an in-transit and lead-time report
// (after NetSuite's in-transit inventory and SAP's transfer monitoring). Behaviour only; nothing copied.

const valueOf = (t: XTransfer) => t.lines.reduce((s, l) => s + l.qty * (COST[l.itemId] ?? 0), 0);
const LATE_H = 48;
const isLate = (t: XTransfer) => t.status === 'dispatched' && (hoursBetween(t.dispatchedAt, new Date().toISOString()) ?? 0) > LATE_H;
const open = (go: AltProps['go'], t: XTransfer) => go(`/bx/stock/transfers/${t.id}`);

/** The one action a transfer needs now, or the reason there is none. */
function StepAction({ tr, run, busy }: { tr: XTransfer; run: ReturnType<typeof useRun>['run']; busy: boolean }) {
  const { t } = useX();
  const g = gateOf(tr);
  if (tr.past) return null;
  if (g === 'own') return <span className="bx-small bx-muted">{t('ownTransfer')}</span>;
  if (g === 'decide') return (
    <span className="xm-acts">
      <button type="button" className="bx-btn bx-btn-yes" disabled={busy} onClick={() => void run(() => call.decideTransfer(tr.id, 'approve'), t('trApprovedMsg', { n: tr.number }))}><Icon name="check" size={16} />{t('approve')}</button>
      <button type="button" className="bx-btn bx-btn-no" disabled={busy} onClick={() => void run(() => call.decideTransfer(tr.id, 'reject'), t('rejectedMsg', { n: tr.number }))}><Icon name="x" size={16} />{t('reject')}</button>
    </span>
  );
  if (tr.status === 'approved') return <button type="button" className="bx-btn bx-btn-primary" disabled={busy} onClick={() => void run(() => call.stepTransfer(tr.id, 'dispatch'), t('sentMsg', { n: tr.number }))}><Icon name="truck" size={16} />{t('ship')}</button>;
  if (tr.status === 'dispatched') return <button type="button" className="bx-btn bx-btn-primary" disabled={busy} onClick={() => void run(() => call.stepTransfer(tr.id, 'receive'), t('receivedMsg', { n: tr.number }))}><Icon name="box" size={16} />{t('receive')}</button>;
  return null;
}

function Head({ kicker, go }: { kicker: WKey; go: AltProps['go'] }) {
  const { t } = useX();
  return (
    <header className="xm-head" data-part="bxtransfers.title">
      <div><p className="bx-kicker">{t(kicker)}</p><h1 className="bx-h1">{t('trsTitle')}</h1></div>
      <div className="xm-acts" data-part="bxtransfers.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/transfers')}><Icon name="plus" size={16} />{t('newTransfer')}</button>
      </div>
    </header>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// D: transfer orders by step

export function TransfersLanes({ d, go, reload }: AltProps) {
  const { t, ar } = useX();
  const f = useFmt();
  const all = allTransfers(d);
  const { msg, run, busy } = useRun(reload);
  const [pair, setPair] = useState('');
  const keyOf = (x: XTransfer) => `${x.fromWarehouseId}>${x.toWarehouseId}`;
  const rows = all.filter((x) => !pair || keyOf(x) === pair);
  const lanes: { k: string; label: WKey; test: (x: XTransfer) => boolean; since: (x: XTransfer) => string | null }[] = [
    { k: 'submitted', label: 'laneApprove', test: (x) => x.status === 'submitted', since: (x) => x.createdAt },
    { k: 'approved', label: 'laneShip', test: (x) => x.status === 'approved', since: (x) => x.decidedAt },
    { k: 'dispatched', label: 'laneTransit', test: (x) => x.status === 'dispatched', since: (x) => x.dispatchedAt },
    { k: 'received', label: 'laneReceived', test: (x) => x.status === 'received' && daysAgo(x.receivedAt ?? x.createdAt) <= 30, since: (x) => x.receivedAt },
  ];
  const pairs = [...new Set(all.map(keyOf))].map((k) => { const [a, b] = k.split('>') as [string, string]; const xs = all.filter((x) => keyOf(x) === k); return { k, a, b, transit: xs.filter((x) => x.status === 'dispatched').reduce((s, x) => s + sumQty(x.lines), 0), open: xs.filter((x) => ['submitted', 'approved', 'dispatched'].includes(x.status)).length }; });
  return (
    <div className="bx-page bx-wide xm-page">
      <Head kicker="byStep" go={go} />
      <Note msg={msg} />
      <div className="xm-pairs" role="group" aria-label={t('routes')} data-part="bxtransfers.filters">
        <button type="button" className="bx-chip" aria-pressed={!pair} onClick={() => setPair('')}>{t('allRoutes')}</button>
        {pairs.map((p) => (
          <button key={p.k} type="button" className="bx-chip" aria-pressed={pair === p.k} onClick={() => setPair(pair === p.k ? '' : p.k)}>
            <Route from={wh(d, p.a)} to={wh(d, p.b)} /><span className="bx-muted">{t('openN', { n: p.open })} · {t('inTransitUnits', { n: p.transit })}</span>
          </button>
        ))}
      </div>
      <div className="xm-lanes" data-part="bxtransfers.table">
        {lanes.map((l) => {
          const xs = rows.filter(l.test);
          return (
            <section key={l.k} className="xm-lane" aria-label={t(l.label)}>
              <h2 className="xm-lane-h"><span>{t(l.label)}</span><span className="xm-n">{xs.length}</span></h2>
              {xs.length ? xs.map((x) => {
                const since = l.since(x);
                return (
                  <article key={x.id} className={`xm-tcard${isLate(x) ? ' late' : ''}`}>
                    <header><a href={`/bx/stock/transfers/${x.id}`} onClick={(e) => { e.preventDefault(); open(go, x); }}><b>{x.number}</b></a>{isLate(x) ? <span className="bx-badge bx-badge-bad">{t('late')}</span> : null}</header>
                    <Route from={wh(d, x.fromWarehouseId)} to={wh(d, x.toWarehouseId)} />
                    <p className="bx-small">{x.lines.map((li) => `${li.qty} × ${itemName(d, li.itemId, ar)}`).join(ar ? '، ' : ', ')}</p>
                    <p className="bx-muted bx-small">{person(x.requesterId, ar)} · {since ? t('sinceDate', { date: f.short(since) }) : ''}</p>
                    <StepAction tr={x} run={run} busy={busy} />
                  </article>
                );
              }) : <p className="xm-empty bx-small">{t('laneEmpty')}</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// E: one card per warehouse, opening a filtered list

type Dir = 'out' | 'in' | 'any';
type Chip = 'ready' | 'waiting' | 'late' | 'done';
export function TransfersOverview({ d, go, reload }: AltProps) {
  const { t, ar } = useX();
  const f = useFmt();
  const all = allTransfers(d);
  const { msg, run, busy } = useRun(reload);
  const [where, setWhere] = useState<{ w: string; dir: Dir }>({ w: '', dir: 'any' });
  const [chips, setChips] = useState<Chip[]>([]);
  const chipTest: Record<Chip, (x: XTransfer) => boolean> = {
    ready: (x) => x.status === 'approved' || x.status === 'dispatched', waiting: (x) => x.status === 'submitted', late: isLate, done: (x) => ['received', 'rejected', 'cancelled'].includes(x.status),
  };
  const rows = all.filter((x) => !where.w || (where.dir === 'out' ? x.fromWarehouseId === where.w : where.dir === 'in' ? x.toWarehouseId === where.w : x.fromWarehouseId === where.w || x.toWarehouseId === where.w))
    .filter((x) => !chips.length || chips.some((c) => chipTest[c](x)));
  const toggle = (c: Chip) => setChips(chips.includes(c) ? chips.filter((x) => x !== c) : [...chips, c]);
  return (
    <div className="bx-page bx-wide xm-page">
      <Head kicker="overview" go={go} />
      <Note msg={msg} />
      <div className="xm-whgrid" data-part="bxtransfers.band">
        {d.warehouses.map((w) => {
          const send = all.filter((x) => x.fromWarehouseId === w.id && x.status === 'approved');
          const come = all.filter((x) => x.toWarehouseId === w.id && x.status === 'dispatched');
          const wait = all.filter((x) => x.fromWarehouseId === w.id && x.status === 'submitted');
          const late = come.filter(isLate);
          return (
            <section key={w.id} className="bx-panel xm-whc">
              <h2 className="bx-h2">{w.name}</h2>
              <div className="xm-whc-btns">
                <button type="button" className="bx-btn bx-btn-primary" aria-pressed={where.w === w.id && where.dir === 'out'} onClick={() => setWhere({ w: w.id, dir: 'out' })}><Icon name="truck" size={16} />{t('toSendN', { n: send.length })}</button>
                <button type="button" className="bx-btn" aria-pressed={where.w === w.id && where.dir === 'in'} onClick={() => setWhere({ w: w.id, dir: 'in' })}><Icon name="box" size={16} />{t('toReceiveN', { n: come.length })}</button>
              </div>
              <p className="bx-small">
                <span>{t('waitingN', { n: wait.length })}</span>
                {late.length ? <span className="bx-bad"> · ✕ {t('lateN', { n: late.length })}</span> : null}
              </p>
            </section>
          );
        })}
      </div>
      <div className="xm-filterrow" data-part="bxtransfers.views">
        {where.w ? <button type="button" className="bx-chip" onClick={() => setWhere({ w: '', dir: 'any' })}><Icon name="x" size={14} />{t(where.dir === 'out' ? 'fromWh' : 'toWh')}: {wh(d, where.w)}</button> : null}
        {(['ready', 'waiting', 'late', 'done'] as Chip[]).map((c) => <button key={c} type="button" className="bx-chip" aria-pressed={chips.includes(c)} onClick={() => toggle(c)}>{t(c === 'ready' ? 'chipReady' : c === 'waiting' ? 'chipWaiting' : c === 'late' ? 'late' : 'chipDone')} ({all.filter(chipTest[c]).length})</button>)}
      </div>
      <div className="bx-panel bx-tablewrap" data-part="bxtransfers.table">
        <table className="bx-table bx-table-rows">
          <thead><tr><th scope="col">{t('number')}</th><th scope="col">{t('fromTo')}</th><th scope="col">{t('reason')}</th><th scope="col">{t('date')}</th><th scope="col" className="bx-num">{t('units')}</th><th scope="col">{t('status')}</th><th scope="col"><span className="bx-sr">{t('action')}</span></th></tr></thead>
          <tbody>{rows.map((x) => (
            <tr key={x.id} onClick={() => open(go, x)}>
              <td><a href={`/bx/stock/transfers/${x.id}`} onClick={(e) => { e.preventDefault(); open(go, x); }}>{x.number}</a></td>
              <td><Route from={wh(d, x.fromWarehouseId)} to={wh(d, x.toWarehouseId)} /></td>
              <td className="xm-clip">{reasonOf(x, ar)}</td><td className="bx-muted xm-date">{f.date(x.createdAt)}</td><td className="bx-num">{sumQty(x.lines)}</td>
              <td><Badge map={TR} s={x.status} />{isLate(x) ? <span className="bx-badge bx-badge-bad xm-ms">{t('late')}</span> : null}</td>
              <td onClick={(e) => e.stopPropagation()}><StepAction tr={x} run={run} busy={busy} /></td>
            </tr>
          ))}</tbody>
        </table>
        {rows.length ? null : <p className="xm-empty">{t('nothingHere')}</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// F: in-transit and lead-time report

export function TransfersTransit({ d, go }: AltProps) {
  const { t, ar } = useX();
  const f = useFmt();
  const all = allTransfers(d);
  const [days, setDays] = useState(90);
  const moving = all.filter((x) => x.status === 'dispatched');
  const byItem = new Map<string, { qty: number; refs: string[] }>();
  for (const x of moving) for (const l of x.lines) { const v = byItem.get(l.itemId) ?? { qty: 0, refs: [] }; v.qty += l.qty; v.refs.push(x.number); byItem.set(l.itemId, v); }
  const recent = all.filter((x) => daysAgo(x.createdAt) <= days);
  const avg = (xs: (number | null)[]) => { const v = xs.filter((n): n is number => n !== null); return v.length ? Math.round(v.reduce((s, n) => s + n, 0) / v.length) : null; };
  const toDecide = avg(recent.map((x) => hoursBetween(x.createdAt, x.decidedAt)));
  const toShip = avg(recent.map((x) => hoursBetween(x.decidedAt, x.dispatchedAt)));
  const onRoad = avg(recent.map((x) => hoursBetween(x.dispatchedAt, x.receivedAt)));
  const hrs = (n: number | null) => (n === null ? '—' : n >= 48 ? t('daysN', { n: Math.round(n / 24) }) : t('hoursN', { n }));
  // One bar per transfer: how long each step took, on one time scale.
  const spans = recent.map((x) => ({ x, a: hoursBetween(x.createdAt, x.decidedAt) ?? 0, b: hoursBetween(x.decidedAt, x.dispatchedAt) ?? 0, c: x.dispatchedAt ? hoursBetween(x.dispatchedAt, x.receivedAt ?? new Date().toISOString()) ?? 0 : 0 }));
  const max = Math.max(1, ...spans.map((s) => s.a + s.b + s.c));
  return (
    <div className="bx-page bx-wide xm-page">
      <Head kicker="transitReport" go={go} />
      <div className="xm-kpis" data-part="bxtransfers.band">
        <div className="xm-kpi"><span>{t('unitsInTransit')}</span><b>{moving.reduce((s, x) => s + sumQty(x.lines), 0)}</b><small>{t('transfersN', { n: moving.length })}</small></div>
        <div className="xm-kpi"><span>{t('valueInTransit')}</span><b>{whole(moving.reduce((s, x) => s + valueOf(x), 0))}</b><small>{t('atCost')}</small></div>
        <div className="xm-kpi"><span>{t('avgDecide')}</span><b>{hrs(toDecide)}</b><small>{t('fromAsked')}</small></div>
        <div className="xm-kpi"><span>{t('avgShip')}</span><b>{hrs(toShip)}</b><small>{t('fromApproved')}</small></div>
        <div className="xm-kpi"><span>{t('avgRoad')}</span><b>{hrs(onRoad)}</b><small>{t('fromShipped')}</small></div>
      </div>
      <div className="xm-split">
        <section className="bx-panel xm-main" data-part="bxtransfers.table">
          <div className="xm-summary-head xm-pad"><h2 className="bx-h2">{t('leadTimes')}</h2>
            <div className="bx-seg" role="group" aria-label={t('period')} data-part="bxtransfers.filters">{[30, 90, 365].map((n) => <button key={n} type="button" aria-pressed={days === n} onClick={() => setDays(n)}>{t('lastNDays', { n })}</button>)}</div>
          </div>
          <p className="xm-legend xm-pad"><span><i className="xm-k-a" />{t('stepDecide')}</span><span><i className="xm-k-b" />{t('stepWaitShip')}</span><span><i className="xm-k-c" />{t('stepRoad')}</span></p>
          <ul className="xm-gantt">{spans.map(({ x, a, b, c }) => (
            <li key={x.id}>
              <a href={`/bx/stock/transfers/${x.id}`} onClick={(e) => { e.preventDefault(); open(go, x); }}><b>{x.number}</b></a>
              <span className="xm-gantt-track" title={`${t('stepDecide')}: ${hrs(a)} · ${t('stepWaitShip')}: ${hrs(b)} · ${t('stepRoad')}: ${hrs(c)}`}>
                <span className="xm-k-a" style={{ inlineSize: `${(a / max) * 100}%` }} /><span className="xm-k-b" style={{ inlineSize: `${(b / max) * 100}%` }} /><span className="xm-k-c" style={{ inlineSize: `${(c / max) * 100}%` }} />
              </span>
              <span className="bx-small">{x.status === 'received' ? hrs(a + b + c) : <Badge map={TR} s={x.status} />}</span>
            </li>
          ))}</ul>
          {spans.length ? null : <p className="xm-empty">{t('nothingHere')}</p>}
        </section>
        <aside className="bx-panel xm-side" data-part="bxtransfers.side" aria-label={t('onTheRoad')}>
          <h2 className="bx-h2 xm-pad">{t('onTheRoad')}</h2>
          {byItem.size ? (
            <div className="bx-tablewrap"><table className="bx-table xm-dense">
              <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('units')}</th><th scope="col" className="bx-num">{t('valueAtCost')}</th></tr></thead>
              <tbody>{[...byItem].map(([id, v]) => <tr key={id}><td>{itemName(d, id, ar)}<br /><span className="bx-muted bx-small">{v.refs.join(', ')}</span></td><td className="bx-num">{v.qty}</td><td className="bx-num">{whole(v.qty * (COST[id] ?? 0))}</td></tr>)}</tbody>
            </table></div>
          ) : <p className="xm-empty">{t('noneOnRoad')}</p>}
          <p className="bx-muted bx-small xm-pad">{t('transitNote', { date: f.date(new Date().toISOString()) })}</p>
        </aside>
      </div>
    </div>
  );
}

