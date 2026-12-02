import { useState } from 'react';
import { COST, onHand, PRICE } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { cmp, ItemWalk, NoItem, SortTh, To, useSort, useWords } from './bits';
import { DAY, homeCrumbs, usedIn, useS } from './s2ishared';

// Item I: pricing and margin, for the person who sets prices. Price against cost as one bar (cost, then what stays), said in words;
// the last 30 days against the 30 before (sales, cost, gross profit); the cost of each purchase and the price of each sale, both
// sortable, newest first; a "try a price" box that shows the margin and the profit at the last 30 days' volume (sample, nothing saved).

type PK = 'date' | 'doc' | 'who' | 'qty' | 'unit';
type SK = 'date' | 'doc' | 'who' | 'qty' | 'unit' | 'gp';

export function ItemI({ d, id, go }: AltProps) {
  const { t, ar } = useS();
  const { u } = useWords();
  const f = useFmt();
  const [ps, pby] = useSort<PK>('date', false);
  const [ss, sby] = useSort<SK>('date', false);
  const [tryPrice, setTryPrice] = useState('');
  const [goal, setGoal] = useState('35');
  const i = d.items.find((x) => x.id === id);
  if (!i) return <NoItem go={go} />;
  const base = '/bx/stock/items';
  const name = ar ? i.nameAr : i.name;
  const unit = u(i.uom);
  const price = PRICE[i.id] ?? 0, cost = COST[i.id] ?? 0, gp = price - cost;
  const pct = price ? Math.round((gp / price) * 100) : null;
  const buys = d.pos.filter((p) => p.status !== 'cancelled').flatMap((p) => p.lines.filter((l) => l.itemId === i.id).map((l, k) => ({ key: `${p.id}-${k}`, at: p.createdAt, doc: p.number, to: `/bx/buy/orders/${p.id}`, who: d.suppliers.find((s) => s.id === p.supplierId)?.name ?? '—', qty: l.qty, unit: l.unitCostMinor })));
  const sells = d.orders.filter((o) => o.status !== 'cancelled').flatMap((o) => o.lines.filter((l) => l.itemId === i.id).map((l, k) => ({ key: `${o.id}-${k}`, at: o.createdAt, doc: o.number, to: `/bx/sales/orders/${o.id}`, who: d.customers.find((c) => c.id === o.customerId)?.name ?? '—', qty: l.qty, unit: l.unitPriceMinor, gp: l.qty * (l.unitPriceMinor - cost) })));
  type B = (typeof buys)[number]; type S = (typeof sells)[number];
  const pv = (r: B): number | string => (ps.k === 'date' ? r.at : ps.k === 'doc' ? r.doc : ps.k === 'who' ? r.who : ps.k === 'qty' ? r.qty : r.unit);
  const sv = (r: S): number | string => (ss.k === 'date' ? r.at : ss.k === 'doc' ? r.doc : ss.k === 'who' ? r.who : ss.k === 'qty' ? r.qty : ss.k === 'unit' ? r.unit : r.gp);
  const brows = [...buys].sort((a, b) => cmp(pv(a), pv(b), ps.up));
  const srows = [...sells].sort((a, b) => cmp(sv(a), sv(b), ss.up));
  const costs = [...new Set(buys.map((b) => b.unit))];
  const costSays = !buys.length ? t('costNoBuys') : costs.length === 1 ? t('costSame', { c: money(costs[0]!), n: buys.length }) : t('costRange', { a: money(Math.min(...costs)), b: money(Math.max(...costs)), n: buys.length });

  // The last 30 days against the 30 before, at the prices the orders were made at.
  const win = (from: number, to: number) => {
    const a = Date.now() - from * DAY, b = Date.now() - to * DAY;
    const ls = sells.filter((s) => { const x = new Date(s.at).getTime(); return x >= a && x < b; });
    const sales = ls.reduce((n, s) => n + s.qty * s.unit, 0), c = ls.reduce((n, s) => n + s.qty * cost, 0);
    return { sales, cost: c, gp: sales - c, qty: ls.reduce((n, s) => n + s.qty, 0) };
  };
  const now30 = win(30, 0), prev30 = win(60, 30);
  const gpSays = now30.gp === prev30.gp ? t('gpSame', { v: whole(now30.gp) }) : now30.gp > prev30.gp ? t('gpUp', { v: whole(now30.gp), w: whole(prev30.gp) }) : t('gpDown', { v: whole(now30.gp), w: whole(prev30.gp) });

  // Try a price (sample, nothing saved).
  const typed = Math.round(Number(tryPrice.replace(',', '.')) * 100);
  const tp = tryPrice.trim() && Number.isFinite(typed) && typed > 0 ? typed : null;
  const tpPct = tp ? Math.round(((tp - cost) / tp) * 100) : null;
  const vol = usedIn(d, i.id, 30, 0);
  const g = Math.min(95, Math.max(0, Number(goal) || 0));
  const minPrice = Math.ceil(cost / (1 - g / 100));
  const have = onHand(d, i.id);

  return (
    <div className="bx-page bx-wide xs2i-page">
      <Crumbs go={go} items={[...homeCrumbs(t), { label: t('items'), to: base }, { label: `${i.sku} · ${name}` }]} />
      <header className="xs2i-story-head">
        <div data-part="bxitem.title">
          <p className="bx-kicker">{t('pricingKicker')}</p>
          <h1 className="bx-h1">{name}</h1>
          <p className="xs2i-sub">{i.sku} · {t('perUnit', { u: unit })}</p>
        </div>
        <div className="xs2i-acts" data-part="bxitem.actions">
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/priceList')}><Icon name="coin" size={16} />{t('changePrice')}</button>
          <button type="button" className="bx-btn" onClick={() => go('/bx/buy/orders')}><Icon name="cart" size={16} />{t('makePo')}</button>
          <ItemWalk d={d} i={i} go={go} base={base} />
        </div>
      </header>

      <section className="bx-panel xs2i-price" data-part="bxitem.general" aria-labelledby="xs2i-i-price">
        <h2 className="bx-h3" id="xs2i-i-price">{t('priceAndCost')}</h2>
        <p className="xs2i-says">{price ? t('priceSays', { p: money(price), c: money(cost), g: money(gp), n: pct ?? 0 }) : t('noPrice')}</p>
        {price ? (
          <div className="xs2i-pc" role="img" aria-label={t('priceSays', { p: money(price), c: money(cost), g: money(gp), n: pct ?? 0 })}>
            <span className="xs2i-pc-cost" style={{ inlineSize: `${Math.min(100, (cost / price) * 100)}%` }}><small>{t('cost')} {money(cost)}</small></span>
            <span className="xs2i-pc-gp"><small>{t('stays')} {money(gp)}</small></span>
          </div>
        ) : null}
        <dl className="xs2i-fields xs2i-fields-4">
          <div><dt>{t('price')}</dt><dd>{price ? money(price) : '—'}</dd></div>
          <div><dt>{t('lastCost')}</dt><dd>{cost ? money(cost) : '—'}</dd></div>
          <div><dt>{t('margin')}</dt><dd>{pct === null ? '—' : `${pct}%`}</dd></div>
          <div><dt>{t('stockAtCostPrice')}</dt><dd>{whole(have * cost)} <small className="bx-muted">/ {whole(have * price)}</small></dd></div>
        </dl>
        <p className="bx-small bx-muted">{costSays}</p>
      </section>

      <section className="xs2i-figs" data-part="bxitem.totals" aria-label={t('last30')}>
        <div className="xs2i-fig"><span className="xs2i-fig-l">{t('sales30')}</span><b className="xs2i-fig-v">{whole(now30.sales)}</b><small>{t('before30', { v: whole(prev30.sales) })}</small></div>
        <div className="xs2i-fig"><span className="xs2i-fig-l">{t('cost30')}</span><b className="xs2i-fig-v">{whole(now30.cost)}</b><small>{t('before30', { v: whole(prev30.cost) })}</small></div>
        <div className="xs2i-fig"><span className="xs2i-fig-l">{t('gp30')}</span><b className="xs2i-fig-v">{whole(now30.gp)}</b><small>{gpSays}</small></div>
        <div className="xs2i-fig"><span className="xs2i-fig-l">{t('units30')}</span><b className="xs2i-fig-v">{now30.qty}</b><small>{t('before30', { v: prev30.qty })}</small></div>
      </section>

      <div className="xs2i-split">
        <div className="xs2i-main" data-part="bxitem.lines">
          <section className="bx-panel xs2i-tablebox">
            <h2 className="bx-h3 xs2i-pad">{t('whatWePaid')}</h2>
            <div className="xs2i-scroll">
              <table className="bx-table xs2i-table">
                <thead><tr>
                  <SortTh s={ps} k="date" by={pby} firstUp={false}>{t('date')}</SortTh>
                  <SortTh s={ps} k="doc" by={pby}>{t('poShort')}</SortTh>
                  <SortTh s={ps} k="who" by={pby}>{t('supplier')}</SortTh>
                  <SortTh s={ps} k="qty" by={pby} num firstUp={false}>{t('qty')}</SortTh>
                  <SortTh s={ps} k="unit" by={pby} num firstUp={false}>{t('unitCost')}</SortTh>
                </tr></thead>
                <tbody>
                  {brows.slice(0, 8).map((r) => <tr key={r.key}><td className="xs2i-nowrap">{f.date(r.at)}</td><td><To go={go} to={r.to}>{r.doc}</To></td><td>{r.who}</td><td className="bx-num">{r.qty}</td><td className="bx-num">{money(r.unit)}</td></tr>)}
                  {brows.length ? null : <tr><td colSpan={5} className="bx-muted">{t('costNoBuys')}</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
          <section className="bx-panel xs2i-tablebox">
            <h2 className="bx-h3 xs2i-pad">{t('whatWeSold')}</h2>
            <div className="xs2i-scroll">
              <table className="bx-table xs2i-table">
                <thead><tr>
                  <SortTh s={ss} k="date" by={sby} firstUp={false}>{t('date')}</SortTh>
                  <SortTh s={ss} k="doc" by={sby}>{t('soShort')}</SortTh>
                  <SortTh s={ss} k="who" by={sby}>{t('customer')}</SortTh>
                  <SortTh s={ss} k="qty" by={sby} num firstUp={false}>{t('qty')}</SortTh>
                  <SortTh s={ss} k="unit" by={sby} num firstUp={false}>{t('unitPrice')}</SortTh>
                  <SortTh s={ss} k="gp" by={sby} num firstUp={false} title={t('gpLong')}>{t('gpShort')}</SortTh>
                </tr></thead>
                <tbody>
                  {srows.slice(0, 8).map((r) => <tr key={r.key}><td className="xs2i-nowrap">{f.date(r.at)}</td><td><To go={go} to={r.to}>{r.doc}</To></td><td>{r.who}</td><td className="bx-num">{r.qty}</td><td className="bx-num">{money(r.unit)}</td><td className={`bx-num${r.gp < 0 ? ' xs2i-out' : ''}`}>{whole(r.gp)}</td></tr>)}
                  {srows.length ? null : <tr><td colSpan={6} className="bx-muted">{t('noSalesYet')}</td></tr>}
                </tbody>
              </table>
            </div>
            <p className="bx-small bx-muted xs2i-pad">{t('latest8')}</p>
          </section>
        </div>

        <aside className="bx-panel xs2i-side" data-part="bxitem.side" aria-labelledby="xs2i-i-try">
          <h2 className="bx-h3" id="xs2i-i-try">{t('tryPrice')}</h2>
          <label className="xs2i-field">{t('newPrice')}
            <input type="text" inputMode="decimal" maxLength={10} value={tryPrice} placeholder={(price / 100).toFixed(2)} onChange={(e) => setTryPrice(e.target.value.replace(/[^0-9.,]/g, ''))} />
          </label>
          {tp ? (
            <p className="xs2i-says" aria-live="polite">{tp <= cost ? t('tryLoss', { p: money(tp), c: money(cost) }) : t('trySays', { p: money(tp), n: tpPct ?? 0, v: whole((tp - cost) * vol), q: vol })}</p>
          ) : <p className="bx-small bx-muted">{t('tryHint')}</p>}
          <label className="xs2i-field">{t('goalMargin')}
            <input type="text" inputMode="numeric" maxLength={2} value={goal} onChange={(e) => setGoal(e.target.value.replace(/[^0-9]/g, ''))} />
          </label>
          <p className="xs2i-says">{t('minPrice', { n: g, p: money(minPrice) })}{price ? ` ${price >= minPrice ? t('nowAbove') : t('nowBelow')}` : ''}</p>
          <p className="bx-note bx-note-info bx-small">{t('sampleNothingSaved')}</p>
        </aside>
      </div>
    </div>
  );
}
