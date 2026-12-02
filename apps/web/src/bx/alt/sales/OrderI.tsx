import type { ReactNode } from 'react';
import { CUSTOMER_FACTS, customerOf, PEOPLE } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { Missing } from './Missing';
import { CreditVerdict, invoiceOf, orderSteps, sellerOf, shortLines, STAGE, type StepK, type StepState, STEP_WORD, useO2 } from './o2shared';
import { CancelOrder, isActive, itemName, Lnk, Note, useOrderAct, warehouseOf, withVat } from './shared';

// A sales order, version I: guided (Ben's pick B pushed further). The order is a checklist from making it to being paid. Each step
// says who does it, whether it is done, what it needs or what blocks it (short stock at the branch, late money, a sample credit
// limit, the rule that the person who asked cannot approve); only the step that is due now carries the button, and that button is
// the real action. A short summary of the order and the customer's money sit beside it.

export function OrderI({ d, id, go, reload }: AltProps) {
  const { t, ar } = useO2();
  const f = useFmt();
  const acts = useOrderAct(go, reload);
  const o = d.orders.find((x) => x.id === id);
  if (!o) return <Missing go={go} to="/bx/sales/orders" list="salesOrders" />;
  const c = customerOf(d, o.customerId);
  const x = CUSTOMER_FACTS[o.customerId];
  const a = acts.primary(o);
  const inv = invoiceOf(d, o);
  const steps = orderSteps(o, inv);
  const done = steps.filter((s) => s.state === 'done').length;
  const now = steps.find((s) => s.state === 'now');
  const short = shortLines(d, o);
  const wh = warehouseOf(d, o.warehouseId);
  const maker = PEOPLE[o.createdBy];
  const overLimit = x && isActive(o) ? x.balanceMinor + withVat(o) > x.limitMinor : false;

  const who: Record<StepK, string> = {
    made: maker ? (ar ? maker.nameAr : maker.name) : '—', ask: t('whoSeller', { name: sellerOf(o, ar) }), approve: t('whoAnyManager'),
    ship: t('whoTeam', { wh }), invoice: t('whoAccounts'), paid: t('whoCustomer', { name: c?.name ?? '—' }),
  };
  const notes = (k: StepK, state: StepState): { text: string; bad?: boolean }[] => {
    if (state === 'off') return [{ text: t('stepStopped') }];
    if (k === 'made') return [{ text: t('madeOn', { date: f.date(o.createdAt) }) }];
    if (k === 'ask') {
      if (state === 'done') return o.requestNumber ? [{ text: t('askedAs', { n: o.requestNumber }) }] : [];
      if (state === 'later') return [];
      return [
        ...short.map((s) => ({ text: t('blockShort', { item: itemName(d, s.l.itemId, ar), need: s.l.qty, have: s.have, wh }), bad: true })),
        ...(x?.overdueMinor ? [{ text: t('blockLate', { amount: whole(x.overdueMinor), n: x.daysLate }), bad: true }] : []),
        ...(overLimit ? [{ text: t('blockLimit'), bad: true }] : []),
        ...(!short.length && !x?.overdueMinor && !overLimit ? [{ text: t('clearToAsk') }] : []),
      ];
    }
    if (k === 'approve') {
      if (state === 'done') return [{ text: t('approvedNote') }];
      if (state === 'later') return [{ text: t('afterAsk') }];
      return [{ text: t('ruleTwoPeople') }, ...short.map((s) => ({ text: t('blockShort', { item: itemName(d, s.l.itemId, ar), need: s.l.qty, have: s.have, wh }), bad: true }))];
    }
    if (k === 'ship') {
      if (state === 'done') return [{ text: t('shippedFrom', { wh }) }];
      if (state === 'later') return [{ text: t('afterApprove') }];
      return [{ text: t('setAside', { wh }) }, { text: t('shipToAddr', { addr: c?.address || '—' }) }];
    }
    if (k === 'invoice') {
      if (state === 'done' && inv) return [{ text: t('invoicedAs', { n: inv.number, date: f.date(inv.date) }) }];
      if (state === 'later') return [{ text: t('afterShip') }];
      return [{ text: t('invoiceNow') }];
    }
    if (state === 'done' && inv) return [{ text: inv.paidAt ? t('paidOn', { date: f.date(inv.paidAt) }) : t('paidAll') }];
    if (state === 'later') return [{ text: t('afterInvoice') }];
    if (!inv) return [];
    return [{ text: inv.status === 'overdue' ? t('payLate', { amount: money(inv.openMinor), date: f.date(inv.due) }) : t('payLeft', { amount: money(inv.openMinor), date: f.date(inv.due) }), bad: inv.status === 'overdue' }];
  };
  const button = (k: StepK): ReactNode => {
    if (o.past && (k === 'ask' || k === 'approve' || k === 'ship')) return <p className="bx-muted bx-small">{t('readOnly')}</p>;
    if ((k === 'ask' || k === 'approve' || k === 'ship' || k === 'invoice') && a) return <button type="button" className="bx-btn bx-btn-primary" onClick={a.doIt}><Icon name={a.icon} size={16} />{a.label}</button>;
    if (k === 'paid' && inv) return <button type="button" className="bx-btn bx-btn-primary" onClick={() => go(`/bx/sales/invoices/${inv.id}`)}><Icon name="wallet" size={16} />{t('goCollect')}</button>;
    return null;
  };

  return (
    <div className="bx-page bx-wide xs-o2-page xs-o2-oi">
      <header className="xs-o2-head" data-part="bxorder.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('salesOrders'), to: '/bx/sales/orders' }, { label: o.number }]} />
        <div className="xs-o2-titlerow">
          <h1 className="bx-h1">{o.number} · {c?.name ?? o.customerId}</h1>
          <div className="xs-o2-acts" role="toolbar" aria-label={t('actions')} data-part="bxorder.actions">
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
          </div>
        </div>
        <div className="xs-o2-oi-progress">
          <p className="xs-o2-lead">{o.status === 'cancelled' ? t('leadCancelled') : now ? t('leadStep', { a: done + 1, b: steps.length, step: t(STEP_WORD[now.k]) }) : t('leadAllDone')}</p>
          <span className="xs-o2-bar" role="img" aria-label={t('doneOfN', { a: done, b: steps.length })}><span style={{ inlineSize: `${Math.round((done / steps.length) * 100)}%` }} /></span>
          <span className="bx-muted bx-small">{t('doneOfN', { a: done, b: steps.length })}</span>
        </div>
      </header>
      <Note msg={acts.msg} />
      {o.past ? <p className="bx-note bx-note-info">{t('pastNote')}</p> : null}

      <div className="xs-o2-oi-grid">
        <ol className="xs-o2-check" data-part="bxorder.next" aria-label={t('checklistLabel')}>
          {steps.map((s, i) => (
            <li key={s.k} className={`xs-o2-check-step ${s.state}`} aria-current={s.state === 'now' ? 'step' : undefined}>
              <span className="xs-o2-check-mark" aria-hidden="true">{s.state === 'done' ? <Icon name="check" size={16} /> : s.state === 'off' ? <Icon name="x" size={16} /> : s.state === 'now' ? <Icon name="arrowEnd" size={16} className={ar ? 'xs-o2-flip' : undefined} /> : i + 1}</span>
              <div className="xs-o2-check-body">
                <p className="xs-o2-check-title"><b>{t(STEP_WORD[s.k])}</b><span className={`xs-o2-check-state ${s.state}`}>{t(s.state === 'done' ? 'stDone' : s.state === 'now' ? 'stNow' : s.state === 'off' ? 'stOff' : 'stLater')}</span></p>
                <p className="bx-small"><span className="bx-muted">{t('whoWord')}:</span> {who[s.k]}</p>
                <ul className="xs-o2-check-notes">
                  {notes(s.k, s.state).map((n, j) => <li key={j} className={n.bad ? 'bx-bad' : undefined}>{n.bad ? <Icon name="alert" size={13} /> : null}{n.text}</li>)}
                </ul>
                {s.state === 'now' ? <div className="xs-o2-check-act">{button(s.k)}</div> : null}
              </div>
            </li>
          ))}
        </ol>

        <aside className="xs-o2-oi-side" data-part="bxorder.side">
          <section className="bx-panel xs-o2-pad" data-part="bxorder.lines">
            <h2 className="bx-h3">{t('summaryTitle')}</h2>
            <dl className="xs-o2-dl" data-part="bxorder.general">
              <div><dt>{t('customerWord')}</dt><dd><Lnk to={`/bx/sales/customers/${o.customerId}`} go={go}>{c?.name ?? o.customerId}</Lnk></dd></div>
              <div><dt>{t('stageWord')}</dt><dd>{t(STAGE[o.status])}</dd></div>
              <div><dt>{t('shipFrom')}</dt><dd>{wh}</dd></div>
              <div><dt>{t('orderDate')}</dt><dd>{f.date(o.createdAt)}</dd></div>
            </dl>
            <ul className="xs-o2-oi-lines">
              {o.lines.map((l, i) => <li key={`${l.itemId}${i}`}><span>{itemName(d, l.itemId, ar)}</span><span className="bx-num">{l.qty} × {money(l.unitPriceMinor)}</span></li>)}
            </ul>
            <p className="xs-o2-oi-total" data-part="bxorder.totals"><span>{t('totalVat')}</span><b className="bx-num">{money(withVat(o))}</b></p>
          </section>
          <section className="bx-panel xs-o2-pad">
            <h2 className="bx-h3">{t('moneyTitle')}</h2>
            <CreditVerdict o={o} />
          </section>
          {isActive(o) && !o.past && o.status === 'open' ? (
            <section className="bx-panel xs-o2-pad">
              <h2 className="bx-h3">{t('stopTitle')}</h2>
              <p className="bx-small bx-muted">{t('stopSay')}</p>
              <CancelOrder o={o} onCancel={acts.cancel} />
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
