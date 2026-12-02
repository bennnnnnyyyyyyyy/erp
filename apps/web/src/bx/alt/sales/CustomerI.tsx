import { useState } from 'react';
import { PRICE } from '../../data';
import { Icon } from '../../icons';
import { ShareBars, Spark } from '../../kit/viz';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { C2Th, cmoney, CreditExplain, CreditLine, DAY, daysFromNow, StatusPill, tel, useC2 } from './c2shared';
import { cityName, itemName, personName, useSort } from './shared';
import { Missing } from './Missing';

// A customer, version I (round 2, from Ben's pick B): what they buy, for the salesperson. From the customer's orders: each item with
// how often they order it, how much, the last price they paid against today's list price, when they last bought it, how many days
// usually pass between two orders, and when the next order is likely. Items "due again" come first in words ("Gloves: they usually
// order every 12 days; the last was 15 days ago"), and the items they have never bought are listed as something to offer.
type Col = 'item' | 'times' | 'qty' | 'value' | 'price' | 'last' | 'gap' | 'next';
const MONTHS = 6;

export function CustomerI({ d, id, go }: AltProps) {
  const { t, tn, ar } = useC2();
  const f = useFmt();
  const [hl, setHl] = useState<string | null>(null);
  const { s, by, press } = useSort<Col>('last');
  const c = d.customers.find((x) => x.id === id);
  if (!c) return <Missing go={go} to="/bx/sales/customers" list="customers" />;
  const m = cmoney(c.id);
  const orders = d.orders.filter((o) => o.customerId === c.id && o.status !== 'cancelled').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const months = Array.from({ length: MONTHS }, (_, k) => { const x = new Date(); x.setDate(1); x.setMonth(x.getMonth() - (MONTHS - 1 - k)); return x.toISOString().slice(0, 7); });
  const ids = [...new Set(orders.flatMap((o) => o.lines.map((l) => l.itemId)))];
  const items = ids.map((itemId) => {
    const hits = orders.filter((o) => o.lines.some((l) => l.itemId === itemId));
    const lines = hits.flatMap((o) => o.lines.filter((l) => l.itemId === itemId).map((l) => ({ ...l, at: o.createdAt })));
    const last = lines[lines.length - 1]!;
    const gaps = hits.slice(1).map((o, k) => (new Date(o.createdAt).getTime() - new Date(hits[k]!.createdAt).getTime()) / DAY);
    const gap = gaps.length ? Math.round(gaps.reduce((n, g) => n + g, 0) / gaps.length) : 0;
    const since = Math.max(0, -daysFromNow(last.at));
    const nextIn = gap ? gap - since : null;
    return {
      itemId, name: itemName(d, itemId, ar), times: hits.length, qty: lines.reduce((n, l) => n + l.qty, 0), value: lines.reduce((n, l) => n + l.qty * l.unitPriceMinor, 0),
      price: last.unitPriceMinor, list: PRICE[itemId] ?? last.unitPriceMinor, lastAt: last.at, since, gap, nextIn,
      spark: months.map((mo) => lines.filter((l) => l.at.startsWith(mo)).reduce((n, l) => n + l.qty, 0)),
      uom: d.items.find((x) => x.id === itemId)?.uom ?? '',
    };
  });
  type Row = (typeof items)[number];
  const rows = by(items, (r: Row, k) => (k === 'item' ? r.name : k === 'times' ? r.times : k === 'qty' ? r.qty : k === 'value' ? r.value : k === 'price' ? r.price : k === 'last' ? r.lastAt : k === 'gap' ? r.gap : r.nextIn ?? 9999));
  const due = items.filter((r) => r.nextIn !== null && r.nextIn <= 3).sort((a, b) => (a.nextIn ?? 0) - (b.nextIn ?? 0));
  const never = d.items.filter((i) => !ids.includes(i.id));
  const total = items.reduce((n, r) => n + r.value, 0);
  const top = [...items].sort((a, b) => b.value - a.value)[0];
  const orderGaps = orders.slice(1).map((o, k) => (new Date(o.createdAt).getTime() - new Date(orders[k]!.createdAt).getTime()) / DAY);
  const every = orderGaps.length ? Math.round(orderGaps.reduce((n, g) => n + g, 0) / orderGaps.length) : 0;
  const lastOrder = orders[orders.length - 1];
  const nextWords = (r: Row) => (r.nextIn === null ? t('onceOnly') : r.nextIn < 0 ? t('dueAgainLate', { n: -r.nextIn }) : r.nextIn === 0 ? t('dueAgainToday') : t('dueAgainIn', { n: r.nextIn }));

  return (
    <div className="bx-page bx-wide xs-c2-page">
      <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('customers'), to: '/bx/sales/customers' }, { label: c.name }]} />
      <header className="xs-c2-sthead" data-part="bxcustomer.title">
        <div>
          <p className="bx-kicker">{t('whatTheyBuy')}</p>
          <h1 className="bx-h1">{c.name}</h1>
          <p className="bx-muted bx-small">{c.contact} · {cityName(c.city, ar)} · {t('spShort', { who: personName(m.sp, ar) })}</p>
        </div>
        <StatusPill id={c.id} />
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxcustomer.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders/new')}><Icon name="plus" size={16} />{t('newOrder')}</button>
        <a className="bx-btn" href={tel(c.phone)}><Icon name="phone" size={16} />{t('callWho', { who: c.contact.split(' ')[0] ?? c.contact })}</a>
        <span className="bx-cmd-gap" />
        <span className="bx-small bx-muted">{orders.length ? t('buySummary', { n: items.length, o: orders.length, every }) : t('noOrdersYet')}</span>
      </div>
      <section className={`xs-c2-due${due.length ? '' : ' calm'}`} data-part="bxcustomer.next" aria-label={t('dueTitle')}>
        <h2 className="bx-h3"><Icon name={due.length ? 'bell' : 'check'} size={16} />{due.length ? t('dueTitle') : t('dueNone')}</h2>
        {due.length ? (
          <ul>{due.map((r) => (
            <li key={r.itemId}><b>{r.name}</b>: {t('dueLine', { every: r.gap, since: r.since })} <span className="xs-c2-duetag">{nextWords(r)}</span></li>
          ))}</ul>
        ) : <p className="bx-small bx-muted">{lastOrder ? t('dueNoneSays', { date: f.date(lastOrder.createdAt) }) : t('noOrdersYet')}</p>}
      </section>
      <div className="xs-c2-buygrid">
        <section className="bx-panel xs-c2-tablebox" data-part="bxcustomer.lines">
          <div className="bx-tablewrap">
            <table className="bx-table xs-c2-table xs-c2-buytable">
              <thead><tr>
                <C2Th col="item" s={s} press={press} label={t('hItem')} text />
                <C2Th col="times" s={s} press={press} label={t('hTimes')} full={t('hTimesFull')} num />
                <C2Th col="qty" s={s} press={press} label={t('hQty')} full={t('hQtyFull')} num />
                <C2Th col="value" s={s} press={press} label={t('hValue')} full={t('hValueFull')} num />
                <C2Th col="price" s={s} press={press} label={t('hPrice')} full={t('hPriceFull')} num />
                <C2Th col="last" s={s} press={press} label={t('hLastBuy')} full={t('hLastBuyFull')} />
                <C2Th col="gap" s={s} press={press} label={t('hGap')} full={t('hGapFull')} num />
                <C2Th col="next" s={s} press={press} label={t('hNext')} full={t('hNextFull')} />
              </tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.itemId} className={hl === r.itemId ? 'xs-c2-hl' : undefined} onMouseEnter={() => setHl(r.itemId)} onMouseLeave={() => setHl(null)}>
                  <th scope="row" className="xs-c2-itemcell"><span>{r.name}</span><span className="xs-c2-spark" title={months.map((mo, k) => `${f.month(mo)}: ${r.spark[k] ?? 0}`).join(' · ')}><Spark values={r.spark} /></span></th>
                  <td className="bx-num">{r.times}</td>
                  <td className="bx-num">{f.num(r.qty)} <span className="bx-muted">{r.uom}</span></td>
                  <td className="bx-num">{whole(r.value)}</td>
                  <td className="bx-num">{money(r.price)}{r.price !== r.list ? <span className="xs-c2-sub">{t('listNow', { p: money(r.list) })}</span> : <span className="xs-c2-sub">{t('sameAsList')}</span>}</td>
                  <td className="xs-c2-nowrap">{f.date(r.lastAt)}<span className="xs-c2-sub">{r.since === 0 ? t('todayWord') : tn('daysAgo', r.since)}</span></td>
                  <td className="bx-num">{r.gap ? t('everyN', { n: r.gap }) : '—'}</td>
                  <td>{r.nextIn !== null && r.nextIn <= 3 ? <span className="bx-badge bx-badge-warn"><Icon name="bell" size={12} />{nextWords(r)}</span> : <span className="bx-muted">{nextWords(r)}</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {!rows.length ? <p className="bx-empty">{t('noOrdersYet')}</p> : null}
          <p className="bx-small bx-muted xs-c2-pad">{t('sparkNote')}</p>
        </section>
        <aside className="xs-c2-side" data-part="bxcustomer.side">
          <section className="bx-panel xs-c2-pad" data-part="bxcustomer.totals">
            <h2 className="bx-h3">{t('shareTitle')}</h2>
            {top ? <p className="xs-c2-says">{t('shareSays', { item: top.name, pct: total ? Math.round((top.value / total) * 100) : 0 })}</p> : null}
            <ShareBars fmt={whole} rows={[...items].sort((a, b) => b.value - a.value).map((r) => ({ k: r.itemId, label: r.name, value: r.value }))} />
          </section>
          <section className="bx-panel xs-c2-pad" data-part="bxcustomer.general">
            <h2 className="bx-h3">{t('toOffer')}</h2>
            {never.length ? <ul className="xs-c2-minilist">{never.map((i) => <li key={i.id}><span>{ar ? i.nameAr : i.name}</span><span className="bx-num bx-muted">{money(PRICE[i.id] ?? 0)}</span></li>)}</ul> : <p className="bx-small bx-muted">{t('boughtAll')}</p>}
          </section>
          <section className="bx-panel xs-c2-pad">
            <h2 className="bx-h3">{t('beforeYouSell')}</h2>
            <p className="bx-small">{m.late > 0 ? <b className="bx-bad">{t('lateWords', { amount: whole(m.late), n: m.days })}. {t('askFirst')}</b> : t('nothingLate')}</p>
            <CreditLine id={c.id} />
            <CreditExplain />
          </section>
        </aside>
      </div>
    </div>
  );
}
