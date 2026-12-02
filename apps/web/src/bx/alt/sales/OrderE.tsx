import { useState } from 'react';
import { COST, customerOf, itemOf, onHand, vatOf } from '../../data';
import { Icon } from '../../icons';
import { Meter } from '../../kit/viz';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs, StatusBadge, StepBar } from '../../ui';
import { type AltProps, useW } from '../kit';
import { allInvoices, CancelOrder, facts, isActive, Lnk, Note, orderCost, useOrderAct, WAITS_FOR, warehouseOf } from './shared';
import { Missing } from './Missing';
import { SW } from './words';
import { personName } from './wordsOrders';

// A sales order, version E: an object page (after SAP Fiori's object page and SAP Business One's gross-profit view: behaviour only).
// The header carries the key facts as small "facets" (total, gross profit and margin, the customer's credit used, whether the stock
// covers the lines); an anchor bar jumps to the sections (Items, Profit, Delivery, Billing, Customer); the Profit section shows
// cost, price and margin per line, which the other versions do not.
type Sec = 'items' | 'profit' | 'delivery' | 'billing' | 'customer';
const SECS: Sec[] = ['items', 'profit', 'delivery', 'billing', 'customer'];
const SEC_KEY: Record<Sec, keyof typeof SW> = { items: 'secItems', profit: 'secProfit', delivery: 'secDelivery', billing: 'secBilling', customer: 'secCustomer' };

export function OrderE({ d, id, go, reload }: AltProps) {
  const { t, ar } = useW(SW);
  const f = useFmt();
  const acts = useOrderAct(go, reload);
  const [at, setAt] = useState<Sec>('items');
  const o = d.orders.find((x) => x.id === id);
  if (!o) return <Missing go={go} to="/bx/sales/orders" list="salesOrders" />;
  const c = customerOf(d, o.customerId);
  const x = facts(o.customerId);
  const act = acts.primary(o);
  const vat = vatOf(o.totalMinor);
  const cost = orderCost(o);
  const gp = o.totalMinor - cost;
  const margin = o.totalMinor ? Math.round((gp / o.totalMinor) * 100) : 0;
  const lines = o.lines.map((l) => { const have = onHand(d, l.itemId, o.warehouseId); return { ...l, it: itemOf(d, l.itemId), have, short: Math.max(0, l.qty - have) }; });
  const shortLines = isActive(o) && o.status !== 'approved' ? lines.filter((l) => l.short > 0).length : 0;
  const inv = allInvoices(d).find((i) => i.order?.id === o.id);
  const jump = (s: Sec) => { setAt(s); document.getElementById(`xsl-o-oe-${s}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  return (
    <div className="bx-page bx-wide xsl-o-page xsl-o-obj">
      <header className="xsl-o-obj-head" data-part="bxorder.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('salesOrders'), to: '/bx/sales/orders' }, { label: o.number }]} />
        <div className="xsl-o-obj-titlerow">
          <div>
            <h1 className="bx-h1">{o.number}</h1>
            <p className="bx-muted"><Lnk to={`/bx/sales/customers/${o.customerId}`} go={go}>{c?.name}</Lnk> · <span className="xsl-o-nowrap">{f.date(o.createdAt)}</span> · {warehouseOf(d, o.warehouseId)}</p>
          </div>
          <div className="xsl-o-obj-acts" data-part="bxorder.actions">
            {act ? <button type="button" className="bx-btn bx-btn-primary" onClick={act.doIt}><Icon name={act.icon} size={16} />{act.label}</button> : null}
            <CancelOrder o={o} onCancel={acts.cancel} />
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
          </div>
        </div>
        <div className="xsl-o-facets">
          <div className="xsl-o-facet"><span className="bx-kpi-label">{t('status')}</span><StatusBadge s={o.status} strong={isActive(o)} />{isActive(o) ? <small>{t(WAITS_FOR[o.status])}</small> : null}</div>
          <div className="xsl-o-facet"><span className="bx-kpi-label">{t('totalWithVat')}</span><b className="bx-num">{money(o.totalMinor + vat)}</b><small>{t('vatIncl', { amount: money(vat) })}</small></div>
          <div className="xsl-o-facet"><span className="bx-kpi-label">{t('grossProfit')}</span><b className="bx-num">{money(gp)}</b><small>{t('marginPct', { n: margin })}</small></div>
          <div className="xsl-o-facet"><span className="bx-kpi-label">{t('creditUsed')}</span><Meter used={x?.balanceMinor ?? 0} of={x?.limitMinor ?? 0} label={t('creditUsed')} /><small>{t('ofLimit', { amount: whole(x?.limitMinor ?? 0) })}</small></div>
          <div className="xsl-o-facet"><span className="bx-kpi-label">{t('stockCover')}</span>{shortLines ? <b className="bx-bad"><Icon name="alert" size={14} />{t('shortLinesN', { n: shortLines })}</b> : <b className="bx-good"><Icon name="check" size={14} />{isActive(o) ? t('allInStock') : t('notNeeded')}</b>}</div>
        </div>
      </header>
      <nav className="xsl-o-anchors" aria-label={t('sections')} data-part="bxorder.tabs">
        {SECS.map((s) => <button key={s} type="button" aria-current={at === s ? 'true' : undefined} onClick={() => jump(s)}>{t(SEC_KEY[s])}</button>)}
      </nav>
      <Note msg={acts.msg} />
      {o.past ? <p className="bx-note bx-note-info">{t('pastReadOnly')}</p> : null}
      <section id="xsl-o-oe-items" className="xsl-o-obj-sec" data-part="bxorder.lines">
        <h2 className="bx-h2">{t('secItems')} <span className="bx-count">{o.lines.length}</span></h2>
        <div className="bx-panel bx-tablewrap">
          <table className="bx-table">
            <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col" className="bx-num">{t('inWarehouse')}</th><th scope="col">{t('availability')}</th><th scope="col" className="bx-num">{t('unitPrice')}</th><th scope="col" className="bx-num">{t('lineTotal')}</th></tr></thead>
            <tbody>{lines.map((l, i) => (
              <tr key={`${l.itemId}${i}`}>
                <td><b>{ar ? l.it?.nameAr : l.it?.name}</b><span className="xsl-o-sub">{l.it?.sku}</span></td>
                <td className="bx-num">{l.qty} <span className="bx-muted">{l.it?.uom}</span></td>
                <td className="bx-num">{l.have}</td>
                <td>{!isActive(o) || o.status === 'approved' ? <span className="bx-muted">{t('notNeeded')}</span> : l.short ? <span className="bx-badge bx-badge-bad">{t('shortN', { n: l.short })}</span> : <span className="bx-badge bx-badge-ok">{t('enough')}</span>}</td>
                <td className="bx-num">{money(l.unitPriceMinor)}</td>
                <td className="bx-num">{money(l.qty * l.unitPriceMinor)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>
      <section id="xsl-o-oe-profit" className="xsl-o-obj-sec" data-part="bxorder.totals">
        <h2 className="bx-h2">{t('secProfit')}</h2>
        <div className="bx-panel bx-tablewrap">
          <table className="bx-table">
            <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('sales')}</th><th scope="col" className="bx-num">{t('costWord')}</th><th scope="col" className="bx-num">{t('grossProfit')}</th><th scope="col">{t('margin')}</th></tr></thead>
            <tbody>{lines.map((l, i) => {
              const s = l.qty * l.unitPriceMinor; const k = l.qty * (COST[l.itemId] ?? 0); const m = s ? Math.round(((s - k) / s) * 100) : 0;
              return <tr key={`${l.itemId}${i}`}><td>{ar ? l.it?.nameAr : l.it?.name}</td><td className="bx-num">{money(s)}</td><td className="bx-num">{money(k)}</td><td className="bx-num">{money(s - k)}</td><td><span className="xsl-o-mbar"><span style={{ inlineSize: `${Math.max(0, m)}%` }} /></span> <span className="bx-num">{m}%</span></td></tr>;
            })}</tbody>
            <tfoot><tr><td>{t('wholeOrder')}</td><td className="bx-num">{money(o.totalMinor)}</td><td className="bx-num">{money(cost)}</td><td className="bx-num">{money(gp)}</td><td className="bx-num">{margin}%</td></tr></tfoot>
          </table>
        </div>
        <p className="bx-small bx-muted">{t('profitNote')}</p>
      </section>
      <div className="xsl-o-obj-two">
        <section id="xsl-o-oe-delivery" className="xsl-o-obj-sec" data-part="bxorder.next">
          <h2 className="bx-h2">{t('secDelivery')}</h2>
          <div className="bx-panel xsl-o-pad">
            <StepBar s={o.status} />
            <dl className="xsl-o-dl">
              <div><dt>{t('shipFrom')}</dt><dd>{warehouseOf(d, o.warehouseId)}</dd></div>
              <div><dt>{t('shipTo')}</dt><dd>{c?.address || '—'}</dd></div>
              <div><dt>{t('stockRequest')}</dt><dd>{o.requestNumber ? <Lnk to={o.requestId ? `/bx/stock/requests/${o.requestId}` : '/bx/stock/requests'} go={go}>{o.requestNumber}</Lnk> : t('notYet')}</dd></div>
            </dl>
          </div>
        </section>
        <section id="xsl-o-oe-billing" className="xsl-o-obj-sec" data-part="bxorder.general">
          <h2 className="bx-h2">{t('secBilling')}</h2>
          <div className="bx-panel xsl-o-pad">
            <dl className="xsl-o-dl">
              <div><dt>{t('billTo')}</dt><dd>{c?.name}</dd></div>
              <div><dt>{t('paymentTerms')}</dt><dd>{t('days30')}</dd></div>
              <div><dt>{t('invoiceWord')}</dt><dd>{inv ? <Lnk to={`/bx/sales/invoices/${inv.id}`} go={go}>{inv.number}</Lnk> : t('afterDelivery')}</dd></div>
              <div><dt>{t('salesperson')}</dt><dd>{personName(x?.salesperson, ar)}</dd></div>
            </dl>
          </div>
        </section>
      </div>
      <section id="xsl-o-oe-customer" className="xsl-o-obj-sec" data-part="bxorder.side">
        <h2 className="bx-h2">{t('secCustomer')}</h2>
        <div className="bx-panel xsl-o-pad xsl-o-obj-cust">
          <dl className="xsl-o-dl">
            <div><dt>{t('customer')}</dt><dd><Lnk to={`/bx/sales/customers/${o.customerId}`} go={go}>{c?.name}</Lnk></dd></div>
            <div><dt>{t('contact')}</dt><dd>{c?.contact} · <bdi>{c?.phone}</bdi></dd></div>
            <div><dt>{t('balance')}</dt><dd className="bx-num">{whole(x?.balanceMinor ?? 0)}</dd></div>
            <div><dt>{t('overdueWord')}</dt><dd className={x?.overdueMinor ? 'bx-bad' : undefined}>{x?.overdueMinor ? t('lateBy', { amount: whole(x.overdueMinor), n: x.daysLate }) : t('nothingLate')}</dd></div>
          </dl>
        </div>
      </section>
    </div>
  );
}
