import { Fragment, useState } from 'react';
import { itemOf, onHand } from '../../data';
import { Icon } from '../../icons';
import { Spark } from '../../kit/viz';
import { money, useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { chev, costHistory, DAY, itemName, Missing, Top, useSort } from './lib';
import { DuePill, Hd, Lk, priceMove, PriceWord, supFacts, supNameOf, useP2S } from './p2sshared';

// bxsupplier J: what we buy from this supplier. Each item with the stock we hold, what we bought in 60 days, the last price and how it
// moved, and the best last price another supplier gave for the same item (cheaper elsewhere is said in words). A row opens to show
// every purchase of the item from this supplier, oldest to newest. The page leads with what changed in words.

type K = 'item' | 'stock' | 'qty' | 'last' | 'pct' | 'other' | 'when';

export function SupJ({ d, id, go }: AltProps) {
  const { t, ar } = useP2S();
  const f = useFmt();
  const [open, setOpen] = useState<string | null>(null);
  const so = useSort<K>('when');
  const s = d.suppliers.find((x) => x.id === id);
  if (!s) return <Missing go={go} back="/bx/buy/suppliers" label={t('backToSuppliers')} />;
  const x = supFacts(d, s);
  const at = d.suppliers.indexOf(s);
  const prev = d.suppliers[at - 1];
  const next = d.suppliers[at + 1];
  const since = Date.now() - 60 * DAY;
  const rows = x.items.map((iid) => {
    const m = priceMove(d, s.id, iid);
    const h = costHistory(d, s.id, iid);
    const qty60 = h.filter((p) => new Date(p.at).getTime() >= since).reduce((n, p) => n + p.qty, 0);
    const others = d.suppliers.filter((o) => o.id !== s.id).map((o) => ({ o, c: costHistory(d, o.id, iid).pop() })).filter((r) => r.c).sort((a, b) => (a.c?.cost ?? 0) - (b.c?.cost ?? 0));
    const best = others[0];
    return { iid, it: itemOf(d, iid), m, h, qty60, stock: onHand(d, iid), best: best?.c ? { name: best.o.name, cost: best.c.cost } : null };
  });
  type R = (typeof rows)[number];
  const shown = so.sort(rows, {
    item: (r) => itemName(d, r.iid, ar), stock: (r) => r.stock, qty: (r) => r.qty60, last: (r) => r.m?.last.cost ?? 0, pct: (r) => r.m?.pct ?? -9999,
    other: (r) => (r.best && r.m ? r.m.last.cost - r.best.cost : -9999), when: (r) => r.m?.last.at ?? '',
  });
  const dearer = rows.filter((r) => (r.m?.pct ?? 0) > 0);
  const cheaperElsewhere = rows.filter((r) => r.best && r.m && r.best.cost < r.m.last.cost);
  const sep = t('listSep');
  const elsewhere = (r: R) => {
    if (!r.best || !r.m) return <span className="bx-muted">{t('onlyHere')}</span>;
    const diff = r.m.last.cost - r.best.cost;
    if (diff > 0) return <span className="xp2s-pw-up">{t('cheaperAt', { who: r.best.name, cost: money(r.best.cost) })}</span>;
    if (diff < 0) return <span>{t('dearerAt', { who: r.best.name, cost: money(r.best.cost) })}</span>;
    return <span>{t('sameAt', { who: r.best.name })}</span>;
  };

  return (
    <div className="bx-page bx-wide xp2s-page">
      <Top screen="bxsupplier" go={go} crumbs={[{ label: t('home'), to: '/bx' }, { label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('suppliers'), to: '/bx/buy/suppliers' }, { label: s.name }]} kicker={t('whatWeBuyKicker')}
        title={s.name} badges={<DuePill f={x} />}
        sub={`${s.city} · ${s.contact} · ${t('daysN', { n: x.terms })}`}
        actions={<>
          <button type="button" className="bx-icon-btn" disabled={!prev} onClick={() => prev && go(`/bx/buy/suppliers/${prev.id}`)} aria-label={t('prev')} title={t('prev')}><Icon name={chev(ar, 'back')} /></button>
          <button type="button" className="bx-icon-btn" disabled={!next} onClick={() => next && go(`/bx/buy/suppliers/${next.id}`)} aria-label={t('next')} title={t('next')}><Icon name={chev(ar, 'fwd')} /></button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="plus" size={16} />{t('orderAgain')}</button>
        </>} />

      <section className="xp2s-buysays" data-part="bxsupplier.next" aria-label={t('whatChanged')}>
        <p className="xp2s-money-big">{t('buyN', { n: rows.length, who: s.name })}</p>
        <ul>
          <li className={dearer.length ? 'xp2s-says-up' : undefined}>
            <span className="xp2s-ic"><Icon name={dearer.length ? 'alert' : 'check'} size={14} /></span>
            {dearer.length ? t('gotDearer', { list: dearer.map((r) => `${itemName(d, r.iid, ar)} (+${r.m?.pct ?? 0}%)`).join(sep) }) : t('noneDearerHere')}
          </li>
          <li className={cheaperElsewhere.length ? 'xp2s-says-up' : undefined}>
            <span className="xp2s-ic"><Icon name={cheaperElsewhere.length ? 'alert' : 'check'} size={14} /></span>
            {cheaperElsewhere.length ? t('cheaperElsewhere', { list: cheaperElsewhere.map((r) => `${itemName(d, r.iid, ar)} (${r.best?.name})`).join(sep) }) : t('bestHere')}
          </li>
          <li><span className="xp2s-ic"><Icon name="wallet" size={14} /></span>{x.owed > 0 && x.dueAt ? t('owedLine', { amount: whole(x.owed), date: f.short(x.dueAt) }) : t('nothingDue')}</li>
        </ul>
      </section>

      <section className="bx-panel xp2s-tablebox" data-part="bxsupplier.lines" aria-labelledby="xp2s-j-h">
        <h2 className="bx-h3 xp2s-boxh" id="xp2s-j-h">{t('itemsWeBuy')}</h2>
        <div className="bx-tablewrap">
          <table className="bx-table xp2s-table">
            <thead><tr>
              {so.th('item', <Hd short={t('hItem')} full={t('hItem')} />)}
              {so.th('stock', <Hd short={t('hStock')} full={t('hStockFull')} />, true)}
              {so.th('qty', <Hd short={t('hQty60')} full={t('hQty60Full')} />, true)}
              {so.th('last', <Hd short={t('hPriceLast')} full={t('hPriceLastFull')} />, true)}
              {so.th('pct', <Hd short={t('hChange')} full={t('hPriceChangeFull')} />)}
              {so.th('other', <Hd short={t('hOther')} full={t('hOtherFull')} />)}
              {so.th('when', <Hd short={t('hLastBought')} full={t('hLastBoughtFull')} />)}
            </tr></thead>
            <tbody>
              {shown.map((r) => {
                const isOpen = open === r.iid;
                const low = r.it?.reorderLevel != null && r.stock <= r.it.reorderLevel;
                return (
                  <Fragment key={r.iid}>
                    <tr className={(r.m?.pct ?? 0) > 0 ? 'xp2s-row-up' : undefined}>
                      <td>
                        <button type="button" className="xp2s-openbtn" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.iid)}>
                          <span className="xp2s-ic"><Icon name={isOpen ? 'chevDown' : chev(ar, 'fwd')} size={14} /></span>{itemName(d, r.iid, ar)}
                        </button>
                        <span className="xp2s-sub">{r.it?.sku} · {t('boughtTimes', { n: r.h.length })}</span>
                      </td>
                      <td className="bx-num xp2s-nowrap">{r.stock} {r.it?.uom}{low ? <span className="xp2s-sub xp2s-pw-up">{t('lowStock')}</span> : null}</td>
                      <td className="bx-num xp2s-nowrap">{r.qty60 || <span className="bx-muted">0</span>}</td>
                      <td className="bx-num xp2s-nowrap"><b>{r.m ? money(r.m.last.cost) : '—'}</b>{r.m?.before ? <span className="xp2s-sub">{t('wasCost', { cost: money(r.m.before.cost) })}</span> : null}</td>
                      <td className="xp2s-nowrap"><PriceWord pct={r.m?.pct ?? null} /></td>
                      <td>{elsewhere(r)}</td>
                      <td className="xp2s-nowrap">{r.m ? <>{f.date(r.m.last.at)}<span className="xp2s-sub"><Lk go={go} to={`/bx/buy/orders/${r.m.last.po.id}`}>{r.m.last.po.number}</Lk></span></> : '—'}</td>
                    </tr>
                    {isOpen ? (
                      <tr className="xp2s-detail">
                        <td colSpan={7}>
                          <div className="xp2s-detail-in">
                            <div className="xp2s-spark"><Spark values={r.h.map((p) => p.cost)} /><span className="bx-small bx-muted">{r.h.length > 1 ? t('sparkSays', { from: money(r.h[0]?.cost ?? 0), to: money(r.h[r.h.length - 1]?.cost ?? 0), n: r.h.length }) : t('boughtOnce')}</span></div>
                            <table className="bx-table xp2s-mini">
                              <thead><tr><th scope="col">{t('date')}</th><th scope="col">{t('hOrder')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col" className="bx-num">{t('hPriceLast')}</th></tr></thead>
                              <tbody>{[...r.h].reverse().map((p, i) => (
                                <tr key={`${p.po.id}${i}`}><td>{f.date(p.at)}</td><td><Lk go={go} to={`/bx/buy/orders/${p.po.id}`}>{p.po.number}</Lk></td><td className="bx-num">{p.qty}</td><td className="bx-num">{money(p.cost)}</td></tr>
                              ))}</tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
              {shown.length ? null : <tr><td colSpan={7} className="bx-muted">{t('nothingBought', { who: supNameOf(d, s.id) })}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <p className="bx-small bx-muted xp2s-foot">{t('buyNote')}</p>
    </div>
  );
}
