import { Fragment, useState } from 'react';
import { COST, itemOf } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { SortTh, useSort } from '../sales/shared';
import { Badge, hoursBetween, itemName, person, Route, TR, wh } from './common';
import { allTransfers, reasonOf, type XTransfer } from './facts';
import { SCrumbs, SLink, SNote, TrActs, TR_RANK, trNeeds, unitsOf, useAct, useS, useSpan, valueOf } from './s2rshared';

// Transfers I (2 Dec 2026, round 2): a calm table. One sortable table, newest first; the rows that need someone carry a thick edge
// and a word; a row opens in place to show its lines, the steps with how long each took, and the one action it needs now.

type K = 'number' | 'route' | 'units' | 'by' | 'date' | 'status';
type F = 'all' | 'needs' | 'dispatched' | 'received' | 'closed';
const TEST: Record<F, (x: XTransfer) => boolean> = {
  all: () => true, needs: (x) => trNeeds(x) && x.status !== 'dispatched', dispatched: (x) => x.status === 'dispatched', received: (x) => x.status === 'received', closed: (x) => x.status === 'rejected' || x.status === 'cancelled',
};
const FL: F[] = ['all', 'needs', 'dispatched', 'received', 'closed'];

export function TransfersI({ d, go, reload }: AltProps) {
  const { t, ar } = useS();
  const f = useFmt();
  const span = useSpan();
  const { msg, run, busy } = useAct(reload);
  const [flt, setFlt] = useState<F>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const { s, by, press } = useSort<K>('date');
  const all = allTransfers(d);
  const qq = q.trim().toLowerCase();
  const list = all.filter(TEST[flt]).filter((x) => !qq || `${x.number} ${reasonOf(x, ar)} ${wh(d, x.fromWarehouseId)} ${wh(d, x.toWarehouseId)} ${x.lines.map((l) => itemName(d, l.itemId, ar)).join(' ')}`.toLowerCase().includes(qq));
  const rows = by(list, (x, k) => (k === 'number' ? x.number : k === 'route' ? `${wh(d, x.fromWarehouseId)} ${wh(d, x.toWarehouseId)}` : k === 'units' ? unitsOf(x.lines) : k === 'by' ? person(x.requesterId, ar) : k === 'status' ? TR_RANK[x.status] ?? 9 : x.createdAt));
  const fLabel: Record<F, string> = { all: t('fAll'), needs: t('fNeeds'), dispatched: t('fOnRoad'), received: t('fReceived'), closed: t('fClosed') };
  const COLS = 7;

  return (
    <div className="bx-page bx-wide xs2r-page">
      <SCrumbs go={go} items={[{ label: t('trsTitle') }]} />
      <header className="xs2r-head" data-part="bxtransfers.title">
        <div>
          <h1 className="bx-h1">{t('trsTitle')}</h1>
          <p className="xs2r-sub">{t('calmSub')}</p>
        </div>
        <div className="xs2r-acts" data-part="bxtransfers.actions">
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/transfers')}><Icon name="plus" size={16} />{t('newTransfer')}</button>
        </div>
      </header>
      <SNote msg={msg} />
      <div className="xs2r-bar" data-part="bxtransfers.filters">
        <div className="xs2r-chips" role="group" aria-label={t('show')}>
          {FL.map((k) => <button key={k} type="button" className="xs2r-chip" aria-pressed={flt === k} onClick={() => setFlt(k)}>{fLabel[k]}: {all.filter(TEST[k]).length}</button>)}
        </div>
        <label className="bx-search bx-search-in"><Icon name="search" size={16} /><input type="search" value={q} maxLength={40} onChange={(e) => setQ(e.target.value)} placeholder={t('findTr')} aria-label={t('findTr')} /></label>
      </div>
      <section className="bx-panel xs2r-tablewrap" data-part="bxtransfers.table">
        <table className="bx-table xs2r-table">
          <thead><tr>
            <th scope="col"><span className="bx-sr">{t('openRow')}</span></th>
            <SortTh col="number" s={s} press={press} label={t('colNo')} text />
            <SortTh col="route" s={s} press={press} label={t('fromTo')} text />
            <SortTh col="units" s={s} press={press} label={t('units')} num />
            <SortTh col="by" s={s} press={press} label={t('askedBy')} text />
            <SortTh col="date" s={s} press={press} label={t('date')} />
            <SortTh col="status" s={s} press={press} label={t('status')} text />
          </tr></thead>
          <tbody>{rows.map((x) => {
            const isOpen = open === x.id;
            const needs = trNeeds(x);
            const steps = [
              { k: 'stepAsked' as const, at: x.createdAt, from: null as string | null },
              { k: x.status === 'rejected' ? ('stepRejected' as const) : x.decidedAt ? ('stepDecided' as const) : ('stepDecide' as const), at: x.decidedAt, from: x.createdAt },
              { k: x.dispatchedAt ? ('stepSent' as const) : ('stepSend' as const), at: x.dispatchedAt, from: x.decidedAt },
              { k: x.receivedAt ? ('stepGot' as const) : ('stepReceive' as const), at: x.receivedAt, from: x.dispatchedAt },
            ];
            return (
              <Fragment key={x.id}>
                <tr className={`${needs ? 'xs2r-needs' : x.past ? 'xs2r-past' : ''}${isOpen ? ' xs2r-opened' : ''}`.trim() || undefined}>
                  <td><button type="button" className="xs2r-twist" aria-expanded={isOpen} aria-controls={`xs2r-tr-${x.id}`} aria-label={t('lookCloser', { n: x.number })} onClick={() => setOpen(isOpen ? null : x.id)}><span aria-hidden="true">{isOpen ? '−' : '+'}</span></button></td>
                  <td><SLink to={`/bx/stock/transfers/${x.id}`} go={go} className="xs2r-strong">{x.number}</SLink>{needs ? <div className="xs2r-needword">{t(x.status === 'submitted' ? 'needsDecision' : x.status === 'approved' ? 'needsSending' : 'needsReceiving')}</div> : null}</td>
                  <td className="xs2r-nowrap"><Route from={wh(d, x.fromWarehouseId)} to={wh(d, x.toWarehouseId)} /></td>
                  <td className="bx-num">{unitsOf(x.lines)}</td>
                  <td className="xs2r-nowrap">{person(x.requesterId, ar)}</td>
                  <td className="xs2r-nowrap">{f.date(x.createdAt)}</td>
                  <td className="xs2r-nowrap"><Badge map={TR} s={x.status} /></td>
                </tr>
                {isOpen ? (
                  <tr className="xs2r-detailrow" id={`xs2r-tr-${x.id}`}>
                    <td colSpan={COLS}>
                      <div className="xs2r-detail">
                        <div>
                          <p className="xs2r-small bx-muted">{reasonOf(x, ar)}</p>
                          <table className="bx-table xs2r-inner">
                            <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col" className="bx-num">{t('colValue')}</th></tr></thead>
                            <tbody>{x.lines.map((l, i) => <tr key={`${l.itemId}${i}`}><td>{itemName(d, l.itemId, ar)}</td><td className="bx-num xs2r-nowrap">{l.qty} {itemOf(d, l.itemId)?.uom}</td><td className="bx-num xs2r-nowrap">{whole(l.qty * (COST[l.itemId] ?? 0))}</td></tr>)}</tbody>
                            <tfoot><tr><th scope="row">{t('total')}</th><td className="bx-num">{unitsOf(x.lines)}</td><td className="bx-num xs2r-nowrap">{whole(valueOf(x.lines))}</td></tr></tfoot>
                          </table>
                        </div>
                        <div>
                          <ol className="xs2r-steps xs2r-steps-small" aria-label={t('steps')}>{steps.map((st) => (
                            <li key={st.k} className={st.at ? (st.k === 'stepRejected' ? 'xs2r-st-bad' : 'xs2r-st-done') : undefined}>
                              <span className="xs2r-st-dot" aria-hidden="true">{st.at ? (st.k === 'stepRejected' ? '✕' : '✓') : '·'}</span>
                              <span><b>{t(st.k)}</b><span className="xs2r-small bx-muted">{st.at ? ` · ${f.date(st.at)}` : ` · ${t('notYet')}`}{st.at && st.from ? ` · ${t('tookSpan', { span: span(hoursBetween(st.from, st.at)) })}` : ''}</span></span>
                            </li>
                          ))}</ol>
                          <div className="xs2r-detailacts">
                            <TrActs x={x} run={run} busy={busy} />
                            <SLink to={`/bx/stock/transfers/${x.id}`} go={go}>{t('openFull')}</SLink>
                          </div>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            );
          })}</tbody>
        </table>
        {rows.length ? null : <p className="bx-muted xs2r-pad">{t('nothingHere')}</p>}
      </section>
      <p className="bx-small bx-muted">{t('showingN', { n: rows.length, all: all.length })} {t('historyNote')}</p>
    </div>
  );
}
