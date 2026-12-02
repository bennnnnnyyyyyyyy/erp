import { customerOf, itemOf, onHand, PEOPLE, vatOf } from '../../data';
import { Icon, type IconName } from '../../icons';
import { Meter } from '../../kit/viz';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { type AltProps, useW } from '../kit';
import { allInvoices, CancelOrder, daysSince, facts, Lnk, Note, partPaid, useOrderAct, warehouseOf } from './shared';
import { Missing } from './Missing';
import { paidOn } from './facts';
import { SW } from './words';
import { notAfterToday } from './wordsOrders';

// A sales order, version F: fulfilment and payment cards (after Shopify's order page: behaviour only). Two plain states in the title
// (is it shipped? is it paid?); one card for the goods, with a stock check per line and the one button that moves them on; one card
// for the money, from subtotal to what is still to collect; a timeline under them; the customer on the side.
type Ship = { key: keyof typeof SW; tone: string; icon: IconName };

export function OrderF({ d, id, go, reload }: AltProps) {
  const { t, ar } = useW(SW);
  const f = useFmt();
  const acts = useOrderAct(go, reload);
  const o = d.orders.find((x) => x.id === id);
  if (!o) return <Missing go={go} to="/bx/sales/orders" list="salesOrders" />;
  const c = customerOf(d, o.customerId);
  const x = facts(o.customerId);
  const act = acts.primary(o);
  const vat = vatOf(o.totalMinor);
  const inv = allInvoices(d).find((i) => i.order?.id === o.id);
  const ship: Ship = o.status === 'delivered' ? { key: 'fShipped', tone: 'ok', icon: 'check' } : o.status === 'cancelled' ? { key: 'st_cancelled', tone: 'off', icon: 'x' }
    : o.status === 'approved' ? { key: 'fReady', tone: 'warn', icon: 'truck' } : o.status === 'stock_requested' ? { key: 'fWaitApproval', tone: 'warn', icon: 'clock' } : { key: 'fNotShipped', tone: 'warn', icon: 'box' };
  const pay = !inv ? { key: 'pNotInvoiced' as const, tone: 'off' } : inv.status === 'paid' ? { key: 'pPaid' as const, tone: 'ok' } : inv.status === 'overdue' ? { key: 'pOverdue' as const, tone: 'bad' } : partPaid(inv) ? { key: 'partPaid' as const, tone: 'warn' } : { key: 'pUnpaid' as const, tone: 'info' };
  const paid = inv?.paidMinor ?? 0;
  const orders = d.orders.filter((y) => y.customerId === o.customerId && y.status !== 'cancelled');
  const who = PEOPLE[o.createdBy];
  const timeline: { at: string; text: string; icon: IconName }[] = [
    { at: o.createdAt, text: t('tlCreated', { who: (ar ? who?.nameAr : who?.name) ?? '—' }), icon: 'file' },
    ...(o.requestNumber && o.status !== 'cancelled' ? [{ at: o.createdAt, text: t('tlAsked', { n: o.requestNumber }), icon: 'box' as IconName }] : []),
    ...(o.status === 'approved' || o.status === 'delivered' ? [{ at: o.createdAt, text: t('tlApproved'), icon: 'check' as IconName }] : []),
    ...(o.status === 'delivered' ? [{ at: o.createdAt, text: t('tlShipped', { wh: warehouseOf(d, o.warehouseId) }), icon: 'truck' as IconName }] : []),
    ...(inv ? [{ at: notAfterToday(inv.date), text: t('tlInvoiced', { n: inv.number }), icon: 'file' as IconName }] : []),
    ...(inv && inv.paidMinor > 0 ? [{ at: notAfterToday(paidOn(inv)), text: t('tlPaid', { amount: money(inv.paidMinor) }), icon: 'wallet' as IconName }] : []),
    ...(o.status === 'cancelled' ? [{ at: o.createdAt, text: t('tlCancelled'), icon: 'x' as IconName }] : []),
  ].reverse();

  return (
    <div className="bx-page xsl-o-page xsl-o-shop">
      <header data-part="bxorder.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('salesOrders'), to: '/bx/sales/orders' }, { label: o.number }]} />
        <div className="xsl-o-shop-title">
          <button type="button" className="bx-icon-btn" onClick={() => go('/bx/sales/orders')} aria-label={t('backTo', { list: t('salesOrders') })}><Icon name={ar ? 'chevEnd' : 'chevStart'} /></button>
          <h1 className="bx-h1">{o.number}</h1>
          <span className={`bx-badge bx-badge-${pay.tone}`}>{t(pay.key)}</span>
          <span className={`bx-badge bx-badge-${ship.tone}${ship.tone === 'warn' ? ' bx-badge-strong' : ''}`}>{t(ship.key)}</span>
        </div>
        <p className="bx-muted xsl-o-shop-sub">{f.date(o.createdAt)} · {t('fromWh', { wh: warehouseOf(d, o.warehouseId) })}</p>
      </header>
      <div className="xsl-o-shop-cmd" data-part="bxorder.actions">
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/sendEmail')}><Icon name="send" size={16} />{t('sendByEmail')}</button>
        <CancelOrder o={o} onCancel={acts.cancel} />
      </div>
      <Note msg={acts.msg} />
      {o.past ? <p className="bx-note bx-note-info">{t('pastReadOnly')}</p> : null}
      <div className="xsl-o-shop-grid">
        <div className="xsl-o-shop-main">
          <section className={`bx-panel xsl-o-card xsl-o-card-${ship.tone}`} data-part="bxorder.lines">
            <header className="xsl-o-card-head"><h2 className="bx-h2"><Icon name={ship.icon} size={16} />{t(ship.key)} ({o.lines.reduce((s, l) => s + l.qty, 0)})</h2><span className="bx-muted bx-small">{warehouseOf(d, o.warehouseId)}</span></header>
            <ul className="xsl-o-shop-lines">
              {o.lines.map((l, i) => {
                const it = itemOf(d, l.itemId); const have = onHand(d, l.itemId, o.warehouseId); const check = o.status === 'open' || o.status === 'stock_requested';
                return (
                  <li key={`${l.itemId}${i}`}>
                    <span className="xsl-o-thumb" aria-hidden="true">{(ar ? it?.nameAr : it?.name)?.slice(0, 1)}</span>
                    <div><b>{ar ? it?.nameAr : it?.name}</b><span className="xsl-o-sub">{it?.sku}{check ? <> · {have >= l.qty ? <span className="bx-good">{t('inStockN', { n: have })}</span> : <span className="bx-bad">{t('shortOfN', { n: l.qty - have })}</span>}</> : null}</span></div>
                    <span className="bx-num bx-muted">{money(l.unitPriceMinor)} × {l.qty}</span>
                    <b className="bx-num">{money(l.qty * l.unitPriceMinor)}</b>
                  </li>
                );
              })}
            </ul>
            <footer className="xsl-o-card-foot" data-part="bxorder.next">
              <p className="bx-small">{t(o.status === 'open' ? 'fNextOpen' : o.status === 'stock_requested' ? 'fNextWaiting' : o.status === 'approved' ? 'fNextReady' : o.status === 'delivered' ? 'fNextDone' : 'fNextCancelled')}</p>
              {act && o.status !== 'delivered' ? <button type="button" className="bx-btn bx-btn-primary" onClick={act.doIt}><Icon name={act.icon} size={16} />{act.label}</button> : null}
            </footer>
          </section>
          <section className={`bx-panel xsl-o-card xsl-o-card-${pay.tone}`} data-part="bxorder.totals">
            <header className="xsl-o-card-head"><h2 className="bx-h2"><Icon name="wallet" size={16} />{t(pay.key)}</h2>{inv ? <span className="bx-muted bx-small">{inv.number}</span> : null}</header>
            <dl className="xsl-o-paylist">
              <div><dt>{t('subtotal')}</dt><dd className="bx-muted">{t('itemsN', { n: o.lines.length })}</dd><dd className="bx-num">{money(o.totalMinor)}</dd></div>
              <div><dt>{t('vat14')}</dt><dd /><dd className="bx-num">{money(vat)}</dd></div>
              <div className="xsl-o-paylist-big"><dt>{t('total')}</dt><dd /><dd className="bx-num">{money(o.totalMinor + vat)}</dd></div>
              <div><dt>{t('paidByCustomer')}</dt><dd className="bx-muted">{inv && inv.paidMinor > 0 ? f.date(notAfterToday(paidOn(inv))) : ''}</dd><dd className="bx-num">{money(paid)}</dd></div>
              <div className="xsl-o-paylist-big"><dt>{t('toCollect')}</dt><dd className="bx-muted">{inv && inv.status !== 'paid' ? t('dueDate', { date: f.date(inv.due) }) : ''}</dd><dd className={`bx-num${inv?.status === 'overdue' ? ' bx-bad' : ''}`}>{money(o.status === 'cancelled' ? 0 : o.totalMinor + vat - paid)}</dd></div>
            </dl>
            <footer className="xsl-o-card-foot">
              <p className="bx-small">{inv ? (inv.status === 'paid' ? t('payDone') : t('payWait')) : t('payAfterShip')}</p>
              {inv ? <button type="button" className={inv.status === 'paid' ? 'bx-btn' : 'bx-btn bx-btn-primary'} onClick={() => go(`/bx/sales/invoices/${inv.id}`)}><Icon name="file" size={16} />{t('openInvoice')}</button> : null}
            </footer>
          </section>
          <section className="xsl-o-timeline" aria-label={t('timeline')}>
            <h2 className="bx-h3">{t('timeline')}</h2>
            <ol>{timeline.map((e, i) => <li key={i}><span className="xsl-o-tl-dot"><Icon name={e.icon} size={14} /></span><span>{e.text}</span><span className="bx-muted bx-small">{f.date(e.at)}</span></li>)}</ol>
          </section>
        </div>
        <aside className="xsl-o-shop-side" data-part="bxorder.side">
          <section className="bx-panel xsl-o-pad" data-part="bxorder.general">
            <h2 className="bx-h3">{t('customer')}</h2>
            <p><Lnk to={`/bx/sales/customers/${o.customerId}`} go={go}><b>{c?.name}</b></Lnk></p>
            <p className="bx-muted bx-small">{orders.length === 1 ? t('firstOrder') : t('ordersN', { n: orders.length })}</p>
            <h3 className="bx-h3 xsl-o-mt">{t('contact')}</h3>
            <p>{c?.contact}</p>
            <p><a href={`tel:${(c?.phone ?? '').replace(/\s/g, '')}`}><bdi>{c?.phone}</bdi></a></p>
            <h3 className="bx-h3 xsl-o-mt">{t('shipTo')}</h3>
            <p>{c?.address || '—'}</p>
          </section>
          <section className="bx-panel xsl-o-pad">
            <h2 className="bx-h3">{t('theirMoney')}</h2>
            <dl className="xsl-o-dl">
              <div><dt>{t('balance')}</dt><dd className="bx-num">{whole(x?.balanceMinor ?? 0)}</dd></div>
              <div><dt>{t('creditUsed')}</dt><dd><Meter used={x?.balanceMinor ?? 0} of={x?.limitMinor ?? 0} label={t('creditUsed')} /></dd></div>
              <div><dt>{t('overdueWord')}</dt><dd className={x?.overdueMinor ? 'bx-bad' : undefined}>{x?.overdueMinor ? t('lateBy', { amount: whole(x.overdueMinor), n: x.daysLate }) : t('nothingLate')}</dd></div>
            </dl>
          </section>
          <p className="bx-small bx-muted">{t('ageOfOrder', { n: daysSince(o.createdAt) })}</p>
        </aside>
      </div>
    </div>
  );
}
