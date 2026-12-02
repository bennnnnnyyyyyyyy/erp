import { customerOf } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { Missing } from './Missing';
import { CreditVerdict, invoiceOf, NEXT, O2History, O2Lines, O2Totals, orderSteps, Pager, sellerOf, shortLines, STAGE, STAGE_ICON, STEP_WORD, useO2, waitDays, WHO } from './o2shared';
import { CancelOrder, isActive, Lnk, Note, orderCost, useOrderAct, warehouseOf, withVat } from './shared';

// A sales order, version G: Ben's pick B with the critique's fixes. One status (in the title, never twice) and one primary action
// (in the top bar only); the steps run across the top, from making the order to being paid, with who does the current one; the
// customer's money is one verdict ("owes 82,000 of a 250,000 limit, 33%; this order fits", limit marked sample); the order's profit
// and its delivery facts sit beside the lines; the history is complete, with dates only where we hold them.

export function OrderG({ d, id, go, reload }: AltProps) {
  const { t, ar } = useO2();
  const f = useFmt();
  const acts = useOrderAct(go, reload);
  const o = d.orders.find((x) => x.id === id);
  if (!o) return <Missing go={go} to="/bx/sales/orders" list="salesOrders" />;
  const c = customerOf(d, o.customerId);
  const a = acts.primary(o);
  const inv = invoiceOf(d, o);
  const steps = orderSteps(o, inv);
  const cost = orderCost(o);
  const gp = o.totalMinor - cost;
  const margin = o.totalMinor ? Math.round((gp / o.totalMinor) * 100) : 0;
  const short = shortLines(d, o);
  const live = isActive(o);

  return (
    <div className="bx-page bx-wide xs-o2-page xs-o2-og">
      <header className="xs-o2-head" data-part="bxorder.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('salesOrders'), to: '/bx/sales/orders' }, { label: o.number }]} />
        <div className="xs-o2-titlerow">
          <div>
            <h1 className="bx-h1">{o.number} · <Lnk to={`/bx/sales/customers/${o.customerId}`} go={go}>{c?.name ?? o.customerId}</Lnk></h1>
            <p className="xs-o2-og-status">
              <span className={`xs-o2-stage xs-o2-stage-big xs-o2-st-${o.status}`}><Icon name={STAGE_ICON[o.status]} size={15} />{t(STAGE[o.status])}</span>
              {live ? <span>{t(WHO[o.status])} · {t('waitedN', { n: waitDays(o) })}</span> : null}
            </p>
          </div>
          <div className="xs-o2-acts" role="toolbar" aria-label={t('actions')} data-part="bxorder.actions">
            {a ? <button type="button" className="bx-btn bx-btn-primary" onClick={a.doIt}><Icon name={a.icon} size={16} />{a.label}</button> : null}
            <CancelOrder o={o} onCancel={acts.cancel} />
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
            <Pager d={d} o={o} go={go} />
          </div>
        </div>
      </header>

      <section className="bx-panel xs-o2-og-steps" data-part="bxorder.next" aria-label={t('stepsLabel')}>
        <ol className={`xs-o2-hsteps${o.status === 'cancelled' ? ' off' : ''}`}>
          {steps.map((s, i) => (
            <li key={s.k} className={`xs-o2-hstep ${s.state}`} aria-current={s.state === 'now' ? 'step' : undefined}>
              <span className="xs-o2-hstep-dot" aria-hidden="true">{s.state === 'done' ? <Icon name="check" size={13} /> : s.state === 'off' ? <Icon name="x" size={13} /> : i + 1}</span>
              <span className="xs-o2-hstep-name">{t(STEP_WORD[s.k])}</span>
              <span className="xs-o2-hstep-sub">{t(s.state === 'done' ? 'stDone' : s.state === 'now' ? 'stNow' : s.state === 'off' ? 'stOff' : 'stLater')}</span>
            </li>
          ))}
        </ol>
        <p className="xs-o2-og-next"><b>{t('nextWord')}:</b> {t(NEXT[o.status])}</p>
      </section>

      <Note msg={acts.msg} />
      {o.past ? <p className="bx-note bx-note-info">{t('pastNote')}</p> : null}

      <div className="xs-o2-og-grid">
        <section className="bx-panel xs-o2-pad" data-part="bxorder.lines">
          <h2 className="bx-h3">{t('linesTitle')}: {o.lines.length}</h2>
          <O2Lines d={d} o={o} stock />
          {short.length ? <p className="bx-bad bx-small"><Icon name="alert" size={13} />{t('shortSay', { n: short.length, wh: warehouseOf(d, o.warehouseId) })}</p> : null}
          <O2Totals o={o} part="bxorder.totals" />
        </section>
        <aside className="xs-o2-og-side" data-part="bxorder.side">
          <section className="bx-panel xs-o2-pad">
            <h2 className="bx-h3">{t('moneyTitle')}</h2>
            <CreditVerdict o={o} />
          </section>
          <section className="bx-panel xs-o2-pad">
            <h2 className="bx-h3">{t('profitTitle')}</h2>
            <p className="xs-o2-og-big"><b className="bx-num">{money(gp)}</b> <span className="bx-muted">{t('marginN', { n: margin })}</span></p>
            <span className="xs-o2-bar" role="img" aria-label={t('marginN', { n: margin })}><span style={{ inlineSize: `${Math.max(0, Math.min(100, margin))}%` }} /></span>
            <p className="bx-small bx-muted">{t('profitSay', { sale: money(o.totalMinor), cost: money(cost) })}</p>
          </section>
          <section className="bx-panel xs-o2-pad" data-part="bxorder.general">
            <h2 className="bx-h3">{t('deliveryTitle')}</h2>
            <dl className="xs-o2-dl">
              <div><dt>{t('shipFrom')}</dt><dd>{warehouseOf(d, o.warehouseId)}</dd></div>
              <div><dt>{t('shipTo')}</dt><dd>{c?.address || '—'}</dd></div>
              <div><dt>{t('stockReq')}</dt><dd>{o.requestNumber ? <Lnk to={o.requestId ? `/bx/stock/requests/${o.requestId}` : '/bx/stock/requests'} go={go}>{o.requestNumber}</Lnk> : t('notYet')}</dd></div>
              <div><dt>{t('invoiceWord')}</dt><dd>{inv ? <Lnk to={`/bx/sales/invoices/${inv.id}`} go={go}>{inv.number}</Lnk> : t('afterDelivery')}</dd></div>
              <div><dt>{t('colSeller')}</dt><dd>{sellerOf(o, ar)}</dd></div>
              <div><dt>{t('orderDate')}</dt><dd>{f.date(o.createdAt)}</dd></div>
              <div><dt>{t('totalVat')}</dt><dd className="bx-num">{money(withVat(o))}</dd></div>
            </dl>
          </section>
          <section className="bx-panel xs-o2-pad">
            <h2 className="bx-h3">{t('historyTitle')}</h2>
            <O2History d={d} o={o} />
          </section>
        </aside>
      </div>
    </div>
  );
}
