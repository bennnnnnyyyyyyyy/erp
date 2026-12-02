import { useMemo, useState } from 'react';
import type { Order, Status } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs, StatusBadge } from '../../ui';
import { type AltProps, useW } from '../kit';
import { ACTIVE, CancelOrder, custName, daysSince, facts, isActive, Lnk, Note, ORDER_FLOW, STATUS_ICON, useOrderAct, WAITS_FOR, withVat } from './shared';
import { SW } from './words';

// Sales orders, version D: a board by stage (after Odoo's kanban view of quotations and orders: behaviour only). One column per
// step; the three columns that still need someone are wide and marked with who they wait for; Delivered and Cancelled start
// folded to a narrow strip. Each card shows how long it has waited and carries its own next action.
const STAGE_HEAD: Record<Status, keyof typeof SW> = { open: 'colOpen', stock_requested: 'colWaiting', approved: 'colReady', delivered: 'colDelivered', cancelled: 'colCancelled' };

export function OrdersD({ d, go, reload }: AltProps) {
  const { t, ar } = useW(SW);
  const f = useFmt();
  const acts = useOrderAct(go, reload);
  const [q, setQ] = useState('');
  const [rep, setRep] = useState('');
  const [wh, setWh] = useState('');
  const [folded, setFolded] = useState<Status[]>(['delivered', 'cancelled']);
  const [more, setMore] = useState(false);
  const reps = [...new Set(d.customers.map((c) => facts(c.id)?.salesperson).filter((x): x is string => !!x))].sort();

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return d.orders.filter((o) => (!rep || facts(o.customerId)?.salesperson === rep) && (!wh || o.warehouseId === wh)
      && (!s || o.number.toLowerCase().includes(s) || custName(d, o.customerId).toLowerCase().includes(s)));
  }, [d, q, rep, wh]);
  const toggle = (s: Status) => setFolded(folded.includes(s) ? folded.filter((x) => x !== s) : [...folded, s]);
  const waiting = rows.filter(isActive);

  const card = (o: Order) => {
    const act = acts.primary(o);
    const age = daysSince(o.createdAt);
    const slow = isActive(o) && age >= 3;
    return (
      <li key={o.id} className={`xsl-kcard${isActive(o) ? ' xsl-kcard-act' : ''}${slow ? ' xsl-kcard-slow' : ''}`}>
        <div className="xsl-kcard-top">
          <Lnk to={`/bx/sales/orders/${o.id}`} go={go} className="xsl-kcard-no">{o.number}</Lnk>
          <b className="bx-num">{whole(withVat(o))}</b>
        </div>
        <p className="xsl-kcard-cust">{custName(d, o.customerId)}</p>
        <p className="xsl-kcard-meta">
          <span>{o.lines.length === 1 ? t('lineOne') : t('linesN', { n: o.lines.length })}</span>
          {isActive(o) ? <span className={slow ? 'xsl-slow' : undefined}><Icon name="clock" size={14} />{age === 0 ? t('today') : t('waitingDays', { n: age })}</span> : <span>{f.short(o.createdAt)}</span>}
        </p>
        {act ? (
          <div className="xsl-kcard-acts">
            <button type="button" className={o.status === 'open' ? 'bx-btn bx-btn-primary' : 'bx-btn'} onClick={act.doIt}><Icon name={act.icon} size={14} />{act.label}</button>
            {o.status === 'open' ? <CancelOrder o={o} onCancel={acts.cancel} compact /> : null}
          </div>
        ) : o.past && isActive(o) ? <p className="bx-small bx-muted">{t('pastReadOnly')}</p> : null}
      </li>
    );
  };

  return (
    <div className="bx-page bx-wide xsl-page">
      <header data-part="bxorders.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('salesOrders') }]} />
        <div className="xsl-title">
          <h1 className="bx-h1">{t('salesOrders')}</h1>
          <p className="bx-muted">{waiting.length === 1 ? t('needOne') : t('needMany', { n: waiting.length, amount: whole(waiting.reduce((s, o) => s + withVat(o), 0)) })}</p>
        </div>
      </header>
      <div className="xsl-bar" data-part="bxorders.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders/new')}><Icon name="plus" size={16} />{t('newOrder')}</button>
        <span className="xsl-gap" />
        <div className="xsl-filters" data-part="bxorders.filters">
          <label className="bx-search xsl-search"><Icon name="search" size={16} /><input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={t('searchOrders')} aria-label={t('searchOrders')} /></label>
          <label className="bx-f xsl-f-inline"><span>{t('salesperson')}</span><select value={rep} onChange={(e) => setRep(e.target.value)}><option value="">{t('everyone')}</option>{reps.map((r) => <option key={r} value={r}>{r}</option>)}</select></label>
          <label className="bx-f xsl-f-inline"><span>{t('warehouse')}</span><select value={wh} onChange={(e) => setWh(e.target.value)}><option value="">{t('allWarehouses')}</option>{d.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
        </div>
      </div>
      <Note msg={acts.msg} />
      <div className="xsl-chiprow" role="group" aria-label={t('columnsShown')} data-part="bxorders.views">
        {ORDER_FLOW.map((s) => (
          <button key={s} type="button" className="bx-chip" aria-pressed={!folded.includes(s)} onClick={() => toggle(s)}>
            <Icon name={STATUS_ICON[s]} size={14} />{t(STAGE_HEAD[s])}<b>{rows.filter((o) => o.status === s).length}</b>
          </button>
        ))}
      </div>
      <div className="xsl-board" data-part="bxorders.table">
        {ORDER_FLOW.map((s) => {
          const list = rows.filter((o) => o.status === s);
          const sum = list.reduce((n, o) => n + withVat(o), 0);
          const act = ACTIVE.includes(s);
          if (folded.includes(s)) {
            return (
              <section key={s} className="xsl-col xsl-col-folded">
                <button type="button" className="xsl-col-fold" aria-expanded={false} onClick={() => toggle(s)} title={t('unfold')}>
                  <Icon name={ar ? 'chevStart' : 'chevEnd'} size={14} /><span>{t(STAGE_HEAD[s])}</span><b>{list.length}</b>
                </button>
              </section>
            );
          }
          const shown = s === 'delivered' && !more ? list.slice(0, 6) : list;
          return (
            <section key={s} className={`xsl-col${act ? ` xsl-col-act xsl-col-${s}` : ''}`} aria-label={t(STAGE_HEAD[s])}>
              <header className="xsl-col-head">
                <div>
                  <h2 className="bx-h2"><Icon name={STATUS_ICON[s]} size={16} />{t(STAGE_HEAD[s])} <span className="bx-count">{list.length}</span></h2>
                  {act ? <p className="xsl-col-who">{t(WAITS_FOR[s])}</p> : null}
                </div>
                <div className="xsl-col-end">
                  <b className="bx-num">{whole(sum)}</b>
                  <button type="button" className="bx-icon-btn" aria-expanded onClick={() => toggle(s)} aria-label={t('fold')} title={t('fold')}><Icon name={ar ? 'chevEnd' : 'chevStart'} size={14} /></button>
                </div>
              </header>
              {list.length ? <ul className="xsl-kcards">{shown.map(card)}</ul> : <p className="bx-empty">{t('emptyCol')}</p>}
              {shown.length < list.length ? <button type="button" className="bx-btn bx-btn-ghost xsl-more" onClick={() => setMore(true)}>{t('showAllN', { n: list.length })}</button> : null}
            </section>
          );
        })}
      </div>
      <p className="bx-small bx-muted xsl-foot">{t('boardFoot', { total: money(rows.reduce((n, o) => n + withVat(o), 0)), n: rows.length })}</p>
      <StatusLegend />
    </div>
  );
}

/** The badges, in words, so colour is never the only sign. */
function StatusLegend() {
  const { t } = useW(SW);
  return <p className="bx-legend xsl-legend" aria-label={t('legend')}>{ORDER_FLOW.map((s) => <span key={s}><StatusBadge s={s} strong={ACTIVE.includes(s)} /></span>)}</p>;
}
