import { useState } from 'react';
import type { Order, Status } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { ALL_STAGES, NEED, STAGE, STAGE_ICON, stageIndex, useO2, type W, waitDays, WHO, O2Th } from './o2shared';
import { CancelOrder, custName, isActive, Lnk, Note, useOrderAct, useSort, warehouseOf, withVat } from './shared';

// Sales orders, version G: stages that pop (Ben's pick B pushed further; critique P1 "stages that need someone are not counted
// anywhere"). Across the top, one big counter per stage that needs someone (Open, Waiting, Ready), each a button that filters the
// list, with who it waits for, how long the oldest has waited and the money in it; the done stages sit after them, small and quiet.
// The list is compact, every column sorts (newest first to start), rows that need someone carry a stage-coloured edge, bold words
// and their own next action, and a total row adds up what is shown.
type Pick = 'all' | 'need' | Status;
type Col = 'number' | 'customer' | 'date' | 'stage' | 'wait' | 'total';

export function OrdersG({ d, go, reload }: AltProps) {
  const { t } = useO2();
  const f = useFmt();
  const acts = useOrderAct(go, reload);
  const [pick, setPick] = useState<Pick>('all');
  const [q, setQ] = useState('');
  const srt = useSort<Col>('date');
  const s = q.trim().toLowerCase();
  const found = d.orders.filter((o) => !s || o.number.toLowerCase().includes(s) || custName(d, o.customerId).toLowerCase().includes(s));
  const of = (st: Status) => found.filter((o) => o.status === st);
  const need = found.filter(isActive);
  const rows = srt.by(found.filter((o) => pick === 'all' || (pick === 'need' ? isActive(o) : o.status === pick)), (o: Order, k) => (
    k === 'number' ? o.number : k === 'customer' ? custName(d, o.customerId) : k === 'stage' ? stageIndex(o.status) : k === 'wait' ? (isActive(o) ? waitDays(o) : -1) : k === 'total' ? withVat(o) : o.createdAt));
  const total = rows.reduce((n, o) => n + withVat(o), 0);
  const oldest = need.length ? Math.max(...need.map(waitDays)) : 0;
  const toggle = (p: Pick) => setPick(pick === p ? 'all' : p);
  const th = (col: Col, label: W, opts: { num?: boolean; text?: boolean } = {}) => <O2Th col={col} s={srt.s} press={srt.press} label={t(label)} num={opts.num} text={opts.text} />;

  return (
    <div className="bx-page bx-wide xs-o2-page xs-o2-g">
      <header className="xs-o2-head" data-part="bxorders.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('salesOrders') }]} />
        <div className="xs-o2-titlerow">
          <h1 className="bx-h1">{t('salesOrders')}</h1>
          <div className="xs-o2-acts" role="toolbar" aria-label={t('actions')} data-part="bxorders.actions">
            <label className="bx-search bx-search-in">
              <Icon name="search" size={16} />
              <input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={t('searchOrders')} aria-label={t('searchOrders')} />
            </label>
            <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders/new')}><Icon name="plus" size={16} />{t('newOrder')}</button>
          </div>
        </div>
        <p className="xs-o2-lead">{need.length ? t('leadNeed', { n: need.length, days: oldest }) : t('leadNone')}</p>
      </header>

      <section className="xs-o2-g-stages" aria-label={t('stagesLabel')} data-part="bxorders.views">
        <div className="xs-o2-g-pop">
          {NEED.map((st) => {
            const list = of(st);
            const old = list.length ? Math.max(...list.map(waitDays)) : 0;
            const on = pick === st;
            return (
              <button key={st} type="button" className={`xs-o2-g-stage xs-o2-st-${st}${list.length ? ' has' : ' none'}`} aria-pressed={on} onClick={() => toggle(st)}>
                <span className="xs-o2-g-stage-top"><Icon name={STAGE_ICON[st]} size={18} /><span>{t(STAGE[st])}</span></span>
                <b className="xs-o2-g-n">{list.length}</b>
                <span className="xs-o2-g-who">{list.length ? t(WHO[st]) : t('nothingHere')}</span>
                {list.length ? <span className="xs-o2-g-meta">{t('oldestAmt', { n: old, amount: whole(list.reduce((n, o) => n + withVat(o), 0)) })}</span> : null}
                <span className="xs-o2-g-press">{on ? t('showingThese') : t('pressToShow')}</span>
              </button>
            );
          })}
        </div>
        <div className="xs-o2-g-quiet" role="group" aria-label={t('otherStages')}>
          <button type="button" className="xs-o2-chip xs-o2-chip-need" aria-pressed={pick === 'need'} onClick={() => toggle('need')}><Icon name="alert" size={14} />{t('needAll', { n: need.length })}</button>
          {ALL_STAGES.filter((st) => !NEED.includes(st)).map((st) => (
            <button key={st} type="button" className="xs-o2-chip" aria-pressed={pick === st} onClick={() => toggle(st)}><Icon name={STAGE_ICON[st]} size={14} />{t(STAGE[st])}: {of(st).length}</button>
          ))}
          <button type="button" className="xs-o2-chip" aria-pressed={pick === 'all'} onClick={() => setPick('all')}>{t('allOrders', { n: found.length })}</button>
        </div>
      </section>

      <Note msg={acts.msg} />

      <section className="bx-panel" data-part="bxorders.table" aria-label={t('salesOrders')}>
        <div className="bx-tablewrap">
          <table className="bx-table xs-o2-g-table">
            <thead>
              <tr>
                {th('number', 'colNumber', { text: true })}{th('customer', 'colCustomer', { text: true })}{th('date', 'colDate')}{th('stage', 'colStage')}
                {th('wait', 'colWait', { num: true })}{th('total', 'colTotal', { num: true })}<th scope="col">{t('colNext')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => {
                const live = isActive(o);
                const a = acts.primary(o);
                const wd = waitDays(o);
                return (
                  <tr key={o.id} className={live ? `xs-o2-need xs-o2-st-${o.status}` : 'xs-o2-done'}>
                    <td className="xs-o2-nowrap"><Lnk to={`/bx/sales/orders/${o.id}`} go={go}>{o.number}</Lnk></td>
                    <td>{custName(d, o.customerId)}<span className="xs-o2-sub">{warehouseOf(d, o.warehouseId)}</span></td>
                    <td className="xs-o2-nowrap">{f.short(o.createdAt)}</td>
                    <td><span className={`xs-o2-stage xs-o2-st-${o.status}`}><Icon name={STAGE_ICON[o.status]} size={13} />{t(STAGE[o.status])}</span>{live ? <span className="xs-o2-sub">{t(WHO[o.status])}</span> : null}</td>
                    <td className="bx-num">{live ? <span className={wd >= 3 ? 'xs-o2-slow' : undefined}>{wd >= 3 ? <Icon name="clock" size={13} /> : null}{t('daysShort', { n: wd })}</span> : <span className="bx-muted">—</span>}</td>
                    <td className="bx-num">{money(withVat(o))}</td>
                    <td><div className="xs-o2-nextcell">
                      {live && a ? <button type="button" className="bx-btn xs-o2-rowbtn" onClick={a.doIt}><Icon name={a.icon} size={14} />{a.label}</button> : null}
                      {live ? <CancelOrder o={o} onCancel={acts.cancel} compact /> : null}
                      {live && o.past ? <span className="bx-muted bx-small">{t('readOnly')}</span> : null}
                    </div></td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot><tr><td colSpan={5}>{t('shownN', { n: rows.length })}</td><td className="bx-num">{money(total)}</td><td /></tr></tfoot>
          </table>
        </div>
        {!rows.length ? <p className="bx-empty">{t('noOrders')}</p> : null}
        <p className="bx-muted bx-small xs-o2-foot">{t('sortTip')}</p>
      </section>
    </div>
  );
}
