import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { SortTh, useSort } from '../sales/shared';
import { Badge, gateOf, hoursBetween, person, Route, TR, wh } from './common';
import { allTransfers, reasonOf, type XTransfer } from './facts';
import { avgHours, Ic, SCrumbs, SLink, SNote, TrActs, TR_RANK, trNeeds, unitsOf, useAct, useS, useSpan, valueOf } from './s2rshared';

// Transfers G (2 Dec 2026, round 2; Ben hated A-F, so this starts from his patterns): on the road now. What is between two branches
// comes first, each with how long it has been on the road against the usual time, and Receive in the row. Then what needs someone
// (approve, send), compact. Then the calm history, sortable, newest first.

type K = 'number' | 'route' | 'units' | 'date' | 'road' | 'status';
const nowIso = () => new Date().toISOString();

export function TransfersG({ d, go, reload }: AltProps) {
  const { t, ar } = useS();
  const f = useFmt();
  const span = useSpan();
  const { msg, run, busy } = useAct(reload);
  const { s, by, press } = useSort<K>('date');
  const all = allTransfers(d);
  const usual = avgHours(all.filter((x) => x.status === 'received'), (x) => x.dispatchedAt, (x) => x.receivedAt);
  const road = all.filter((x) => x.status === 'dispatched').sort((a, b) => (a.dispatchedAt ?? '').localeCompare(b.dispatchedAt ?? ''));
  const needs = all.filter((x) => trNeeds(x) && x.status !== 'dispatched');
  const lastIn = all.filter((x) => x.status === 'received' && x.receivedAt).sort((a, b) => b.receivedAt!.localeCompare(a.receivedAt!))[0];
  const roadH = (x: XTransfer) => (x.status === 'dispatched' ? hoursBetween(x.dispatchedAt, nowIso()) : hoursBetween(x.dispatchedAt, x.receivedAt));
  const rows = by(all, (x, k) => (k === 'number' ? x.number : k === 'route' ? `${wh(d, x.fromWarehouseId)} ${wh(d, x.toWarehouseId)}` : k === 'units' ? unitsOf(x.lines) : k === 'road' ? roadH(x) ?? -1 : k === 'status' ? TR_RANK[x.status] ?? 9 : x.createdAt));
  const roadUnits = road.reduce((n, x) => n + unitsOf(x.lines), 0);
  const roadValue = road.reduce((n, x) => n + valueOf(x.lines), 0);

  return (
    <div className="bx-page bx-wide xs2r-page">
      <SCrumbs go={go} items={[{ label: t('trsTitle') }]} />
      <header className="xs2r-head" data-part="bxtransfers.title">
        <div>
          <p className="bx-kicker">{t('onRoadKicker')}</p>
          <h1 className="bx-h1">{t('trsTitle')}</h1>
          <p className="xs2r-sub">{usual !== null ? t('usualWords', { span: span(usual) }) : t('noUsual')}</p>
        </div>
        <div className="xs2r-acts" data-part="bxtransfers.actions">
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/transfers')}><Icon name="plus" size={16} />{t('newTransfer')}</button>
        </div>
      </header>
      <SNote msg={msg} />

      <section className={`xs2r-road${road.length ? ' xs2r-hot' : ''}`} data-part="bxtransfers.band" aria-label={t('onRoadNow')}>
        <h2 className="bx-h3 xs2r-qh"><Ic name="truck" />{t('onRoadNow')}: {road.length}{road.length ? <span className="bx-muted xs2r-small"> · {t('roadTotals', { units: roadUnits, value: whole(roadValue) })}</span> : null}</h2>
        {road.length ? (
          <ol className="xs2r-roadlist">{road.map((x) => {
            const h = roadH(x) ?? 0;
            const late = usual !== null && h > usual * 1.5 + 12;
            const pct = usual ? Math.min(100, Math.round((h / Math.max(usual * 1.5, 1)) * 100)) : 50;
            return (
              <li key={x.id} className={late ? 'xs2r-late' : undefined}>
                <div className="xs2r-roadtop">
                  <SLink to={`/bx/stock/transfers/${x.id}`} go={go} className="xs2r-strong">{x.number}</SLink>
                  <span className="xs2r-small bx-muted">{t('unitsN', { n: unitsOf(x.lines) })} · {reasonOf(x, ar)}</span>
                </div>
                <div className="xs2r-lane">
                  <bdi className="xs2r-end">{wh(d, x.fromWarehouseId)}</bdi>
                  <span className="xs2r-lanetrack" aria-hidden="true"><span className="xs2r-truck" style={{ insetInlineStart: `${pct}%` }}><Icon name="truck" size={16} /></span></span>
                  <bdi className="xs2r-end">{wh(d, x.toWarehouseId)}</bdi>
                </div>
                <div className="xs2r-roadfoot">
                  <span className={late ? 'bx-bad' : 'bx-muted'}>{late ? `! ${t('lateWords', { span: span(h) })}` : t('onRoadFor', { span: span(h) })}</span>
                  <TrActs x={x} run={run} busy={busy} compact />
                </div>
              </li>
            );
          })}</ol>
        ) : <p className="bx-muted">{t('noneOnRoad')}{lastIn ? ` ${t('lastArrival', { n: lastIn.number, when: f.date(lastIn.receivedAt!) })}` : ''}</p>}
      </section>

      <section className="bx-panel xs2r-queue" data-part="bxtransfers.side">
        <h2 className="bx-h3 xs2r-qh"><Ic name="alert" />{t('needSomeone')}: {needs.length}</h2>
        {needs.length ? (
          <ol className="xs2r-qlist">{needs.map((x) => (
            <li key={x.id} className={`xs2r-qrow${gateOf(x) === 'decide' || x.status === 'approved' ? ' xs2r-q-decide' : ' xs2r-q-own'}`}>
              <div className="xs2r-qline">
                <div className="xs2r-qtext">
                  <p><SLink to={`/bx/stock/transfers/${x.id}`} go={go} className="xs2r-strong">{x.number}</SLink> <Route from={wh(d, x.fromWarehouseId)} to={wh(d, x.toWarehouseId)} /></p>
                  <p className="xs2r-small bx-muted">{t('unitsN', { n: unitsOf(x.lines) })} · {person(x.requesterId, ar)} · {f.date(x.createdAt)} · {reasonOf(x, ar)}</p>
                </div>
                <Badge map={TR} s={x.status} />
                <TrActs x={x} run={run} busy={busy} compact />
              </div>
            </li>
          ))}</ol>
        ) : <p className="bx-muted xs2r-pad">{t('nobodyNeeded')}</p>}
      </section>

      <section className="bx-panel xs2r-tablewrap" data-part="bxtransfers.table">
        <h2 className="bx-h3 xs2r-pad">{t('allTransfers')}: {all.length}</h2>
        <table className="bx-table xs2r-table">
          <thead><tr>
            <SortTh col="number" s={s} press={press} label={t('colNo')} text />
            <SortTh col="route" s={s} press={press} label={t('fromTo')} text />
            <SortTh col="units" s={s} press={press} label={t('units')} num />
            <SortTh col="date" s={s} press={press} label={t('date')} />
            <SortTh col="road" s={s} press={press} label={t('colRoad')} num />
            <SortTh col="status" s={s} press={press} label={t('status')} text />
          </tr></thead>
          <tbody>{rows.map((x) => (
            <tr key={x.id} className={x.past ? 'xs2r-past' : trNeeds(x) ? 'xs2r-needs' : undefined}>
              <td><SLink to={`/bx/stock/transfers/${x.id}`} go={go} className="xs2r-strong">{x.number}</SLink></td>
              <td className="xs2r-nowrap"><Route from={wh(d, x.fromWarehouseId)} to={wh(d, x.toWarehouseId)} /></td>
              <td className="bx-num">{unitsOf(x.lines)}</td>
              <td className="xs2r-nowrap">{f.date(x.createdAt)}</td>
              <td className="bx-num xs2r-nowrap" title={t('colRoadLong')}>{span(roadH(x))}</td>
              <td className="xs2r-nowrap"><Badge map={TR} s={x.status} /></td>
            </tr>
          ))}</tbody>
        </table>
      </section>
      <p className="bx-small bx-muted">{t('historyNote')}</p>
    </div>
  );
}
