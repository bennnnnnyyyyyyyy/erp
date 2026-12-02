import { useState } from 'react';
import { customerOf, onHand } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt } from '../../Shell';
import { Crumbs, StatusBadge } from '../../ui';
import type { AltProps } from '../kit';
import { Missing } from './Missing';
import { CreditVerdict, invoiceOf, NEXT, O2History, O2Lines, O2Totals, sellerOf, useO2, type W } from './o2shared';
import { CancelOrder, isActive, itemName, Lnk, Note, orderCost, useOrderAct, useSeller, warehouseOf } from './shared';

// A sales order, version H: paper first, calm (Ben's pick B pushed further). The page is the order as the customer would see it:
// seller and buyer, dates, lines, totals and the payment terms, on one sheet with no colour but the stage word. Above the sheet,
// one thin bar holds the stage, the one next step and its button. Under the sheet, the facts the customer does not see sit in
// tabs: stock for these lines, money (credit verdict, profit) and history.
type Tab = 'stock' | 'money' | 'history';
const TABS: Tab[] = ['stock', 'money', 'history'];
const TAB_WORD: Record<Tab, W> = { stock: 'tabStock', money: 'tabMoney', history: 'tabHistory' };
const DAY = 86_400_000;

export function OrderH({ d, id, go, reload }: AltProps) {
  const { t, ar } = useO2();
  const f = useFmt();
  const seller = useSeller();
  const acts = useOrderAct(go, reload);
  const [tab, setTab] = useState<Tab>('stock');
  const o = d.orders.find((x) => x.id === id);
  if (!o) return <Missing go={go} to="/bx/sales/orders" list="salesOrders" />;
  const c = customerOf(d, o.customerId);
  const a = acts.primary(o);
  const inv = invoiceOf(d, o);
  const due = inv?.due ?? new Date(new Date(o.createdAt).getTime() + 30 * DAY).toISOString();
  const cost = orderCost(o);
  const gp = o.totalMinor - cost;
  const live = isActive(o);
  const checkStock = o.status === 'open' || o.status === 'stock_requested';

  return (
    <div className="bx-page bx-wide xs-o2-page xs-o2-oh">
      <header className="xs-o2-head" data-part="bxorder.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('salesOrders'), to: '/bx/sales/orders' }, { label: o.number }]} />
        <h1 className="bx-h1 xs-o2-oh-h1">{t('salesOrderN', { n: o.number })}</h1>
      </header>

      <div className="xs-o2-oh-bar" data-part="bxorder.next">
        <p><StatusBadge s={o.status} strong={live} /> <span className="bx-muted">{t(NEXT[o.status])}</span></p>
        <div className="xs-o2-acts" role="toolbar" aria-label={t('actions')} data-part="bxorder.actions">
          {a ? <button type="button" className="bx-btn bx-btn-primary" onClick={a.doIt}><Icon name={a.icon} size={16} />{a.label}</button> : null}
          <CancelOrder o={o} onCancel={acts.cancel} compact />
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
        </div>
      </div>
      <Note msg={acts.msg} />
      {o.past ? <p className="bx-note bx-note-info">{t('pastNote')}</p> : null}

      <article className="xs-o2-paper" data-part="bxorder.lines" aria-label={t('paperLabel')}>
        <header className="xs-o2-paper-top">
          <div><p className="xs-o2-paper-seller">{seller}</p><p className="bx-muted bx-small">{warehouseOf(d, o.warehouseId)}</p></div>
          <div className="xs-o2-paper-doc"><p className="bx-kicker">{t('salesOrderWord')}</p><p className="xs-o2-paper-no">{o.number}</p></div>
        </header>
        <div className="xs-o2-paper-parties" data-part="bxorder.general">
          <div><p className="bx-kicker">{t('billTo')}</p><p><b>{c?.name ?? o.customerId}</b></p>{c?.address ? <p>{c.address}</p> : null}{c?.phone ? <p><bdi>{c.phone}</bdi></p> : null}</div>
          <div><p className="bx-kicker">{t('shipTo')}</p>{c?.address ? <p>{c.address}</p> : <p className="bx-muted">{t('noAddress')}</p>}{c?.contact ? <p className="bx-muted">{t('contactN', { name: c.contact })}</p> : null}</div>
          <dl className="xs-o2-paper-dates">
            <div><dt>{t('orderDate')}</dt><dd>{f.date(o.createdAt)}</dd></div>
            <div><dt>{t('payBy')}</dt><dd>{f.date(due)}</dd></div>
            <div><dt>{t('colSeller')}</dt><dd>{sellerOf(o, ar)}</dd></div>
          </dl>
        </div>
        <O2Lines d={d} o={o} />
        <O2Totals o={o} part="bxorder.totals" />
        <p className="xs-o2-paper-terms">{t('termsLine', { date: f.date(due) })}</p>
      </article>

      <section className="xs-o2-oh-facts" data-part="bxorder.side">
        <div className="bx-tabs" role="tablist" aria-label={t('factsLabel')} data-part="bxorder.tabs">
          {TABS.map((k) => <button key={k} id={`xs-o2-oh-tab-${k}`} type="button" role="tab" aria-selected={tab === k} aria-controls="xs-o2-oh-panel" onClick={() => setTab(k)}>{t(TAB_WORD[k])}</button>)}
        </div>
        <div id="xs-o2-oh-panel" className="bx-panel xs-o2-pad" role="tabpanel" aria-labelledby={`xs-o2-oh-tab-${tab}`}>
          {tab === 'stock' ? (
            checkStock ? (
              <ul className="xs-o2-oh-stock">
                {o.lines.map((l, i) => {
                  const have = onHand(d, l.itemId, o.warehouseId);
                  return <li key={`${l.itemId}${i}`}><span>{itemName(d, l.itemId, ar)}</span><span className="bx-num">{t('needHave', { need: l.qty, have })}</span><span className={have < l.qty ? 'bx-bad' : 'xs-o2-ok'}>{have < l.qty ? <><Icon name="alert" size={13} />{t('shortBy', { n: l.qty - have })}</> : <><Icon name="check" size={13} />{t('enoughWord')}</>}</span></li>;
                })}
              </ul>
            ) : <p className="bx-muted">{o.status === 'approved' ? t('stockSetAside', { wh: warehouseOf(d, o.warehouseId) }) : o.status === 'delivered' ? t('stockGone') : t('stockNone')}</p>
          ) : tab === 'money' ? (
            <div className="xs-o2-oh-money">
              <div><h2 className="bx-h3">{t('moneyTitle')}</h2><CreditVerdict o={o} /></div>
              <div>
                <h2 className="bx-h3">{t('profitTitle')}</h2>
                <p>{t('profitLine', { gp: money(gp), n: o.totalMinor ? Math.round((gp / o.totalMinor) * 100) : 0 })}</p>
                <p className="bx-small bx-muted">{t('profitSay', { sale: money(o.totalMinor), cost: money(cost) })}</p>
                {inv ? <p>{t('invoiceIs')}<Lnk to={`/bx/sales/invoices/${inv.id}`} go={go}>{inv.number}</Lnk>{inv.openMinor > 0 ? ` · ${t('leftN', { amount: money(inv.openMinor) })}` : ` · ${t('paidAll')}`}</p> : null}
              </div>
            </div>
          ) : <O2History d={d} o={o} />}
        </div>
      </section>
    </div>
  );
}
