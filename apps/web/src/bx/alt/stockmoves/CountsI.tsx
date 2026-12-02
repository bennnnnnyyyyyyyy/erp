import { Fragment, useState } from 'react';
import { Icon } from '../../icons';
import { money } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { chev, SortTh, useSort } from '../sales/shared';
import { call, gateOf, itemName, Note, person, To, uom, useRun, wh } from './common';
import { allCounts, reasonOf } from './facts';
import { CountBars, countValue, DeltaWords, useC } from './s2cshared';

// Stock counts, version I: calm and dense. One sentence, a period switch, one compact table where the state is a word (no badges).
// Every column sorts, newest first. A row opens in place: the book and counted bars on one scale, the reason, who counted, the value,
// and for a waiting count the decision buttons (the pick's real calls).
type Range = 30 | 90 | 0;
type Col = 'date' | 'number' | 'item' | 'wh' | 'delta' | 'state';
const STATE = { submitted: 'sWait', applied: 'sApplied', rejected: 'sRejected', cancelled: 'sCancelled' } as const;

export function CountsI({ d, go, reload }: AltProps) {
  const { t, ar, f } = useC();
  const r = useRun(reload);
  const [range, setRange] = useState<Range>(90);
  const [openId, setOpenId] = useState<string | null>(null);
  const s = useSort<Col>('date');
  const all = allCounts(d);
  const base = all.filter((c) => !range || Date.now() - new Date(c.createdAt).getTime() <= range * 86_400_000);
  const rows = s.by(base, (c, k) => (k === 'date' ? c.createdAt : k === 'number' ? c.number : k === 'item' ? itemName(d, c.itemId, ar) : k === 'wh' ? wh(d, c.warehouseId) : k === 'delta' ? c.delta : c.status));
  const waiting = all.filter((c) => c.status === 'submitted' && !c.past).length;
  const net = base.filter((c) => c.status === 'applied').reduce((x, c) => x + countValue(c), 0);
  const th = (c: Col, label: Parameters<typeof t>[0], num = false) => <SortTh col={c} s={s.s} press={s.press} label={t(label)} num={num} text={c === 'item' || c === 'wh' || c === 'number'} />;
  const rw = (x: Range) => (x === 30 ? t('d30') : x === 90 ? t('d90') : t('allTime'));

  return (
    <div className="bx-page bx-wide xs2c-page">
      <header data-part="bxcounts.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('stock') }, { label: t('counts') }]} />
        <h1 className="bx-h1">{t('counts')}</h1>
        <p className="xs2c-say" data-part="bxcounts.band">{t('calmSay', { n: base.length, net: money(Math.abs(net)), way: t(net < 0 ? 'wayLost' : 'wayFound') })} {waiting ? <b>{t('waitingN', { n: waiting })}</b> : t('noneWaiting')}</p>
      </header>
      <div className="xs2c-toolrow" data-part="bxcounts.filters">
        <div className="bx-seg" role="group" aria-label={t('period')}>{([30, 90, 0] as Range[]).map((x) => <button key={x} type="button" aria-pressed={range === x} onClick={() => setRange(x)}>{rw(x)}</button>)}</div>
        <button type="button" className="bx-btn" onClick={() => go('/bx/stock/onhand')}><Icon name="plus" size={16} />{t('countStock')}</button>
      </div>
      <Note msg={r.msg} />
      <section className="xs2c-calm" data-part="bxcounts.table">
        <div className="bx-tablewrap">
          <table className="bx-table xs2c-table xs2c-dense">
            <thead><tr><th scope="col"><span className="bx-sr">{t('openRow')}</span></th>{th('date', 'date')}{th('number', 'number')}{th('item', 'item')}{th('wh', 'warehouse')}{th('delta', 'difference', true)}{th('state', 'status')}</tr></thead>
            <tbody>{rows.map((c) => {
              const on = openId === c.id;
              const g = gateOf(c);
              return (
                <Fragment key={c.id}>
                  <tr className={`${c.status === 'submitted' && !c.past ? 'xs2c-r-wait' : ''}${on ? ' xs2c-r-on' : ''}`}>
                    <td><button type="button" className="xs2c-open" aria-expanded={on} aria-controls={`xs2c-x-${c.id}`} onClick={() => setOpenId(on ? null : c.id)}><Icon name={on ? 'chevDown' : chev(ar).end} size={14} /><span className="bx-sr">{t('openRowN', { no: c.number })}</span></button></td>
                    <td className="xs2c-nowrap">{f.date(c.createdAt)}</td>
                    <td className="xs2c-nowrap"><To go={go} to={`/bx/stock/counts/${c.id}`}>{c.number}</To></td>
                    <td>{itemName(d, c.itemId, ar)}</td>
                    <td>{wh(d, c.warehouseId)}</td>
                    <td className="bx-num"><DeltaWords c={c} unit={uom(d, c.itemId)} /></td>
                    <td className="bx-small">{t(STATE[c.status as keyof typeof STATE] ?? 'sCancelled')}</td>
                  </tr>
                  {on ? (
                    <tr className="xs2c-x" id={`xs2c-x-${c.id}`}><td /><td colSpan={6}>
                      <div className="xs2c-x-grid">
                        <CountBars c={c} />
                        <dl className="xs2c-kvs">
                          <div className="xs2c-kv"><dt>{t('reason')}</dt><dd>{reasonOf(c, ar)}</dd></div>
                          <div className="xs2c-kv"><dt>{t('countedBy')}</dt><dd>{person(c.requesterId, ar)}</dd></div>
                          <div className="xs2c-kv"><dt>{t('valueAtCost')}</dt><dd className={countValue(c) < 0 ? 'bx-bad' : undefined}>{money(countValue(c))}</dd></div>
                        </dl>
                        <div>{g === 'decide' ? <div className="xs2c-row-btns">
                          <button type="button" className="bx-btn bx-btn-yes" disabled={r.busy} onClick={() => void r.run(() => call.decideCount(c.id, 'approve'), t('doneApproved', { n: c.number }))}><Icon name="check" size={14} />{t('approve')}</button>
                          <button type="button" className="bx-btn bx-btn-no" disabled={r.busy} onClick={() => void r.run(() => call.decideCount(c.id, 'reject'), t('doneRejected', { n: c.number }))}><Icon name="x" size={14} />{t('reject')}</button>
                        </div> : g === 'own' ? <p className="bx-small bx-muted">{t('ownWait')}</p> : null}
                          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(`/bx/stock/counts/${c.id}`)}>{t('openCount')}<Icon name={chev(ar).end} size={14} /></button></div>
                      </div>
                    </td></tr>
                  ) : null}
                </Fragment>
              );
            })}</tbody>
          </table>
        </div>
        {!rows.length ? <p className="bx-empty">{t('noCounts')}</p> : null}
      </section>
      <p className="bx-small bx-muted">{t('costNote')}</p>
    </div>
  );
}
