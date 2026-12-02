import { type ReactNode, useState } from 'react';
import { COST, type Data, freeQty, type Item, onHand, PRICE } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { type AltProps, useW } from '../kit';
import { Head, HoldMark, ItemWalk, NoItem, signed, StateBadge, To, useWords } from './bits';
import { events, type Ev, forecast, holdQty, incoming, isHold, LEAD_DAYS, mainSupplier, marginPct, maxLevel, openPOs, outgoing, pegging, perDay, reservedQty, sellable, sold60, stockVal, whName } from './facts';
import { W, type WKey } from './words';

// One item, three new versions (Ben, 2 Dec 2026):
//   D  Business Central item card with "item availability by event": the free stock day by day as orders go out and come in.
//   E  NetSuite item record: the main facts on top (edit in place), then subtabs; Locations lists each warehouse with its reorder point.
//   F  Odoo product form: smart buttons with the key numbers, and the forecast that shows which stock or purchase covers each order.

const DAY = 86_400_000;
const base = '/bx/stock/items';
const KIND: Record<Ev['kind'], WKey> = { start: 'evStart', request: 'evRequest', order: 'evOrder', po: 'evPo' };
const MOVE: Record<string, WKey> = { receipt: 'mvIn', issue: 'mvOut', transfer_out: 'mvTransferOut', transfer_in: 'mvTransferIn' };
const nameOf = (i: Item, ar: boolean) => (ar ? i.nameAr : i.name);
const crumbs = (t: ReturnType<typeof useW<typeof W>>['t'], i: Item) => [{ label: t('stock'), to: base }, { label: t('items'), to: base }, { label: i.sku }];

/** The facts beside the item (the "FactBox"): unit, prices, rule, supplier, and where the stock is. */
function ItemFacts({ d, i }: { d: Data; i: Item }) {
  const { t, ar } = useW(W);
  const { p, u } = useWords();
  const sup = mainSupplier(d, i.id);
  const rows = d.stock.filter((s) => s.itemId === i.id);
  return (
    <>
      <section className="bx-panel xk-fact">
        <h2 className="bx-h3">{t('itemFacts')}</h2>
        <dl>
          <div><dt>{t('unit')}</dt><dd>{u(i.uom)}</dd></div>
          <div><dt>{t('price')}</dt><dd>{PRICE[i.id] ? money(PRICE[i.id]!) : '—'}</dd></div>
          <div><dt>{t('cost')}</dt><dd>{COST[i.id] ? money(COST[i.id]!) : '—'}</dd></div>
          <div><dt>{t('margin')}</dt><dd>{marginPct(i.id) === null ? '—' : `${marginPct(i.id)}%`}</dd></div>
          <div><dt>{t('reorderAt')}</dt><dd>{i.reorderLevel ?? t('noRule')}</dd></div>
          <div><dt>{t('leadTime')}</dt><dd>{p('days', LEAD_DAYS[i.id] ?? 7)}</dd></div>
          <div><dt>{t('supplier')}</dt><dd>{sup?.name ?? '—'}</dd></div>
        </dl>
      </section>
      <section className="bx-panel xk-fact">
        <h2 className="bx-h3">{t('whereItIs')}</h2>
        <ul className="xk-fact-list">{rows.map((s) => (
          <li key={s.warehouseId}><span>{whName(d, s.warehouseId, ar)}{isHold(d, s.warehouseId) ? <> <HoldMark /></> : null}</span><span className="bx-num">{s.onHand} <small className="bx-muted">({t('nFree', { n: s.available })})</small></span></li>
        ))}</ul>
      </section>
    </>
  );
}

// ---------------------------------------------------------------- D: availability by event
export function ItemD({ d, id, go }: AltProps) {
  const { t, ar } = useW(W);
  const f = useFmt();
  const [mode, setMode] = useState<'event' | 'week'>('event');
  const [withReq, setWithReq] = useState(true);
  const i = d.items.find((x) => x.id === id);
  if (!i) return <NoItem go={go} />;
  const evs = events(d, i.id, withReq);
  const level = i.reorderLevel ?? 0;
  const firstLow = evs.find((e) => e.bal < 0) ?? evs.find((e) => i.reorderLevel !== null && e.bal < level);
  const lead = LEAD_DAYS[i.id] ?? 7;
  const flag = (bal: number) => (bal < 0 ? <span className="bx-badge bx-badge-bad">✕ {t('shortBy', { n: -bal })}</span>
    : i.reorderLevel !== null && bal < level ? <span className="bx-badge bx-badge-warn">! {t('belowReorder')}</span> : <span className="bx-badge bx-badge-ok">✓ {t('stOk')}</span>);
  const day = (at: number) => f.date(new Date(at).toISOString());
  const today = evs[0]!.at;
  const weeks = Array.from(new Set(evs.map((e) => Math.floor((e.at - today) / (7 * DAY))))).map((w) => {
    const es = evs.filter((e) => Math.floor((e.at - today) / (7 * DAY)) === w);
    return { w, from: today + w * 7 * DAY, in: es.filter((e) => e.kind === 'po').reduce((s, e) => s + e.qty, 0), out: -es.filter((e) => e.qty < 0).reduce((s, e) => s + e.qty, 0), end: es[es.length - 1]!.bal };
  });
  // The chart: a step line of free stock after each event, with the reorder level as a dashed line and zero as a solid one.
  const vals = evs.map((e) => e.bal);
  const hi = Math.max(1, level, ...vals), lo = Math.min(0, ...vals);
  const W_ = 600, H = 160, pad = 8;
  const x = (k: number) => pad + (evs.length > 1 ? (k / (evs.length - 1)) * (W_ - 2 * pad) : 0);
  const y = (v: number) => pad + ((hi - v) / (hi - lo || 1)) * (H - 2 * pad);
  const path = evs.map((e, k) => (k ? `H${x(k)}V${y(e.bal)}` : `M${x(0)},${y(e.bal)}`)).join('');
  const kPo = i.reorderLevel !== null || evs.some((e) => e.bal < 0);

  return (
    <div className="bx-page bx-wide xk-d">
      <Head go={go} crumbs={crumbs(t, i)} titlePart="bxitem.title" actionsPart="bxitem.actions" kicker={t('item')} title={<>{i.sku} · {nameOf(i, ar)} <StateBadge d={d} i={i} /></>}
        actions={<>
          <ItemWalk d={d} i={i} go={go} base={base} />
          <button type="button" className={`bx-btn${firstLow && kPo ? ' bx-btn-primary' : ''}`} onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="cart" size={16} />{t('newPo')}</button>
          <button type="button" className="bx-btn" onClick={() => go('/bx/stock/requests')}><Icon name="box" size={16} />{t('askStock')}</button>
          <button type="button" className="bx-btn" onClick={() => go('/bx/soon/newTransfer')}><Icon name="truck" size={16} />{t('moveStock')}</button>
        </>} />
      <p className={`bx-note ${firstLow ? 'bx-note-bad' : 'bx-note-ok'}`} data-part="bxitem.next">
        {firstLow ? t(firstLow.bal < 0 ? 'nextShort' : 'nextLow', { date: day(firstLow.at), ref: firstLow.ref || t('evStart'), by: day(Math.max(today, firstLow.at - lead * DAY)) }) : t('nextFine')}
      </p>
      <div className="xk-d-grid">
        <div className="xk-d-main">
          <section className="bx-panel xk-pad" data-part="bxitem.general" aria-labelledby="xki-d-chart">
            <div className="xk-row-between"><h2 className="bx-h2" id="xki-d-chart">{t('availTitle')}</h2>
              <span className="xk-legend"><span><i className="xk-l-line" />{t('freeToSell')}</span>{i.reorderLevel !== null ? <span><i className="xk-l-dash" />{t('reorderAt')} {level}</span> : null}</span></div>
            <svg className="xk-d-chart" viewBox={`0 0 ${W_} ${H}`} preserveAspectRatio="none" role="img" aria-label={t('chartSays', { now: vals[0] ?? 0, end: vals[vals.length - 1] ?? 0, n: evs.length - 1 })}>
              <line x1={pad} x2={W_ - pad} y1={y(0)} y2={y(0)} className="xk-zero" />
              {i.reorderLevel !== null ? <line x1={pad} x2={W_ - pad} y1={y(level)} y2={y(level)} className="xk-level" /> : null}
              <path d={path} className="xk-step" />
              {/* Dots are zero-length round-capped lines: they stay round although the chart stretches to the card's width. */}
              {evs.map((e, k) => <line key={e.key} x1={x(k)} x2={x(k)} y1={y(e.bal)} y2={y(e.bal)} className={e.bal < 0 ? 'xk-dot xk-dot-bad' : 'xk-dot'}><title>{`${day(e.at)} · ${e.ref || t('evStart')} · ${e.bal}`}</title></line>)}
            </svg>
            <label className="xk-check"><input type="checkbox" checked={withReq} onChange={(e) => setWithReq(e.target.checked)} />{t('includeWaiting')}</label>
          </section>
          <section className="bx-panel" data-part="bxitem.lines">
            <div className="bx-panel-head"><h2 className="bx-h2">{t('whatChanges')}</h2>
              <span className="bx-seg" role="group" aria-label={t('showBy')}>
                <button type="button" aria-pressed={mode === 'event'} onClick={() => setMode('event')}>{t('byEvent')}</button>
                <button type="button" aria-pressed={mode === 'week'} onClick={() => setMode('week')}>{t('byWeek')}</button>
              </span></div>
            <div className="bx-tablewrap">{mode === 'event' ? (
              <table className="bx-table">
                <thead><tr><th scope="col">{t('date')}</th><th scope="col">{t('what')}</th><th scope="col">{t('reference')}</th><th scope="col" className="bx-num">{t('in')}</th><th scope="col" className="bx-num">{t('out')}</th><th scope="col" className="bx-num">{t('freeAfter')}</th><th scope="col">{t('check')}</th></tr></thead>
                <tbody>{evs.map((e, k) => (
                  <tr key={e.key} className={e.kind === 'start' ? 'xk-d-start' : undefined}>
                    <td>{k === 0 ? t('today') : day(e.at)}</td><td>{t(KIND[e.kind])}</td>
                    <td>{e.to ? <To go={go} to={e.to}>{e.ref}</To> : <span className="bx-muted">—</span>}</td>
                    <td className="bx-num bx-good">{e.kind === 'po' ? `+${e.qty}` : ''}</td><td className="bx-num bx-bad">{e.qty < 0 ? e.qty : ''}</td>
                    <td className="bx-num"><b>{e.bal}</b></td><td>{flag(e.bal)}</td>
                  </tr>
                ))}</tbody>
              </table>
            ) : (
              <table className="bx-table">
                <thead><tr><th scope="col">{t('week')}</th><th scope="col" className="bx-num">{t('in')}</th><th scope="col" className="bx-num">{t('out')}</th><th scope="col" className="bx-num">{t('freeAtEnd')}</th><th scope="col">{t('check')}</th></tr></thead>
                <tbody>{weeks.map((w) => (
                  <tr key={w.w}><td>{w.w === 0 ? t('thisWeek') : t('weekOf', { date: day(w.from) })}</td><td className="bx-num bx-good">{w.in ? `+${w.in}` : ''}</td><td className="bx-num bx-bad">{w.out ? `-${w.out}` : ''}</td><td className="bx-num"><b>{w.end}</b></td><td>{flag(w.end)}</td></tr>
                ))}</tbody>
              </table>
            )}</div>
            <p className="bx-small bx-muted xk-pad">{t('availHow')}{holdQty(d, i.id) ? ` ${t('holdNotCounted', { n: holdQty(d, i.id) })}` : ''}</p>
          </section>
        </div>
        <aside className="xk-side" data-part="bxitem.side"><ItemFacts d={d} i={i} /></aside>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- E: item record with subtabs
type Tab = 'loc' | 'buy' | 'sell' | 'hist';
export function ItemE({ d, id, go }: AltProps) {
  const { t, ar } = useW(W);
  const { u } = useWords();
  const f = useFmt();
  const [tab, setTab] = useState<Tab>('loc');
  const [over, setOver] = useState<{ name?: string; nameAr?: string; reorder?: number | null; price?: number }>({});
  const [draft, setDraft] = useState<{ name: string; nameAr: string; reorder: string; price: string } | null>(null);
  const [points, setPoints] = useState<Record<string, number>>({});
  const [pDraft, setPDraft] = useState<Record<string, string> | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const i0 = d.items.find((x) => x.id === id);
  if (!i0) return <NoItem go={go} />;
  const i: Item = { ...i0, name: over.name ?? i0.name, nameAr: over.nameAr ?? i0.nameAr, reorderLevel: over.reorder === undefined ? i0.reorderLevel : over.reorder };
  const price = over.price ?? PRICE[i.id] ?? 0;
  const cost = COST[i.id] ?? 0;
  const sup = mainSupplier(d, i.id);
  // A reorder point per warehouse: the first (main) warehouse holds the item's level, the others a third of it; hold areas none.
  const pointOf = (wh: string, k: number) => points[wh] ?? (isHold(d, wh) || i.reorderLevel === null ? 0 : k === 0 ? i.reorderLevel : Math.round(i.reorderLevel / 3));
  const save = () => {
    if (!draft) return;
    const p = Math.round(Number(draft.price) * 100);
    setOver({ name: draft.name.trim() || i.name, nameAr: draft.nameAr.trim() || i.nameAr, reorder: draft.reorder.trim() === '' ? null : Math.max(0, Math.round(Number(draft.reorder) || 0)), price: Number.isFinite(p) && p > 0 ? p : price });
    setDraft(null); setMsg(t('savedHere'));
  };
  const tabs: { k: Tab; label: WKey }[] = [{ k: 'loc', label: 'tabLocations' }, { k: 'buy', label: 'tabPurchasing' }, { k: 'sell', label: 'tabSales' }, { k: 'hist', label: 'tabHistory' }];
  const field = (label: WKey, view: ReactNode, input?: ReactNode) => <div className="xk-e-f"><dt>{t(label)}</dt><dd>{draft && input ? input : view}</dd></div>;
  const whs = d.warehouses.filter((w) => d.stock.some((s) => s.itemId === i.id && s.warehouseId === w.id) || incoming(d, i.id, w.id) > 0);
  const moves = d.ledger.filter((m) => m.itemId === i.id).sort((a, b) => b.postedAt.localeCompare(a.postedAt));
  let run = onHand(d, i.id);
  const hist = moves.map((m) => { const after = run; run -= m.qty; return { m, after }; });
  const buys = d.pos.filter((p) => p.status !== 'cancelled' && p.lines.some((l) => l.itemId === i.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const sups = [...new Set(buys.map((p) => p.supplierId))].map((s) => {
    const ps = buys.filter((p) => p.supplierId === s);
    const last = ps[0]!;
    return { s, name: d.suppliers.find((x) => x.id === s)?.name ?? s, n: ps.length, cost: last.lines.find((l) => l.itemId === i.id)!.unitCostMinor, at: last.createdAt, open: ps.filter((p) => !p.past && p.status !== 'received').reduce((n, p) => n + p.lines.filter((l) => l.itemId === i.id).reduce((m, l) => m + l.qty, 0), 0) };
  });
  const sales = d.orders.filter((o) => o.status !== 'cancelled' && o.lines.some((l) => l.itemId === i.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10);

  return (
    <div className="bx-page bx-wide xk-ie">
      <Head go={go} crumbs={crumbs(t, i)} titlePart="bxitem.title" actionsPart="bxitem.actions" kicker={t('inventoryItem')} title={<>{nameOf(i, ar)} <StateBadge d={d} i={i} /></>} sub={<>{i.sku} · {u(i.uom)}</>}
        actions={<>
          <ItemWalk d={d} i={i} go={go} base={base} />
          {draft ? <><button type="button" className="bx-btn bx-btn-yes" onClick={save}><Icon name="check" size={16} />{t('save')}</button><button type="button" className="bx-btn" onClick={() => setDraft(null)}>{t('cancel')}</button></>
            : <button type="button" className="bx-btn bx-btn-primary" onClick={() => { setMsg(null); setDraft({ name: i.name, nameAr: i.nameAr, reorder: i.reorderLevel === null ? '' : String(i.reorderLevel), price: String(price / 100) }); }}>{t('edit')}</button>}
          <button type="button" className="bx-btn" onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="cart" size={16} />{t('newPo')}</button>
        </>} />
      {msg ? <p className="bx-note bx-note-ok" role="status">✓ {msg}</p> : null}
      <section className="bx-panel xk-pad" data-part="bxitem.general" aria-labelledby="xki-ie-pi">
        <h2 className="bx-h3" id="xki-ie-pi">{t('primaryInfo')}</h2>
        <dl className="xk-e-grid">
          {field('code', i.sku)}
          {field('nameEn', i.name, <input value={draft?.name ?? ''} onChange={(e) => draft && setDraft({ ...draft, name: e.target.value })} aria-label={t('nameEn')} />)}
          {field('nameAr', i.nameAr, <input dir="rtl" value={draft?.nameAr ?? ''} onChange={(e) => draft && setDraft({ ...draft, nameAr: e.target.value })} aria-label={t('nameAr')} />)}
          {field('unit', u(i.uom))}
          {field('price', money(price), <span className="xk-unit"><input type="number" min={0} step="0.01" inputMode="decimal" value={draft?.price ?? ''} onChange={(e) => draft && setDraft({ ...draft, price: e.target.value })} aria-label={t('price')} /><span>EGP</span></span>)}
          {field('cost', money(cost))}
          {field('margin', price ? `${Math.round(((price - cost) / price) * 100)}%` : '—')}
          {field('reorderAt', i.reorderLevel ?? t('noRule'), <input type="number" min={0} inputMode="numeric" value={draft?.reorder ?? ''} placeholder={t('noRule')} onChange={(e) => draft && setDraft({ ...draft, reorder: e.target.value })} aria-label={t('reorderAt')} />)}
          {field('supplier', sup?.name ?? '—')}
          {field('onHand', `${onHand(d, i.id)} ${u(i.uom)}`)}
          {field('freeToSell', `${sellable(d, i.id)} ${u(i.uom)}`)}
          {field('stockValue', whole(stockVal(d, i.id)))}
        </dl>
      </section>
      <div className="xk-tabs" role="tablist" aria-label={t('itemTabs')}>
        {tabs.map((x) => <button key={x.k} type="button" role="tab" id={`xki-ie-t-${x.k}`} aria-selected={tab === x.k} aria-controls="xki-ie-panel" onClick={() => setTab(x.k)}>{t(x.label)}</button>)}
      </div>
      <section className="bx-panel" id="xki-ie-panel" role="tabpanel" aria-labelledby={`xki-ie-t-${tab}`} data-part="bxitem.lines">
        {tab === 'loc' ? (
          <>
            <div className="bx-panel-head"><h2 className="bx-h2">{t('locations')}</h2>
              {pDraft ? <span className="xk-acts"><button type="button" className="bx-btn bx-btn-yes" onClick={() => { const n: Record<string, number> = { ...points }; for (const [k, v] of Object.entries(pDraft)) n[k] = Math.max(0, Math.round(Number(v) || 0)); setPoints(n); setPDraft(null); setMsg(t('savedHere')); }}>{t('save')}</button><button type="button" className="bx-btn" onClick={() => setPDraft(null)}>{t('cancel')}</button></span>
                : <button type="button" className="bx-btn" onClick={() => setPDraft(Object.fromEntries(whs.map((w, k) => [w.id, String(pointOf(w.id, k))])))}>{t('editPoints')}</button>}
            </div>
            <div className="bx-tablewrap"><table className="bx-table">
              <thead><tr><th scope="col">{t('warehouse')}</th><th scope="col">{t('use')}</th><th scope="col" className="bx-num">{t('onHand')}</th><th scope="col" className="bx-num">{t('reserved')}</th><th scope="col" className="bx-num">{t('free')}</th><th scope="col" className="bx-num">{t('onTheWay')}</th><th scope="col" className="bx-num">{t('reorderPoint')}</th><th scope="col">{t('check')}</th><th scope="col" className="bx-num">{t('stockValue')}</th></tr></thead>
              <tbody>{whs.map((w, k) => {
                const hold = isHold(d, w.id), have = onHand(d, i.id, w.id), pt = pointOf(w.id, k);
                return (
                  <tr key={w.id}>
                    <td>{whName(d, w.id, ar)}</td><td>{hold ? <HoldMark /> : <span className="bx-badge bx-badge-info">{t('forSale')}</span>}</td>
                    <td className="bx-num">{have}</td><td className="bx-num">{reservedQty(d, i.id, w.id)}</td><td className="bx-num">{freeQty(d, i.id, w.id)}</td><td className="bx-num">{incoming(d, i.id, w.id) || ''}</td>
                    <td className="bx-num">{pDraft && !hold ? <input className="xk-qty" type="number" min={0} inputMode="numeric" aria-label={t('reorderPointAt', { wh: whName(d, w.id, ar) })} value={pDraft[w.id] ?? ''} onChange={(e) => setPDraft({ ...pDraft, [w.id]: e.target.value })} /> : hold ? '—' : pt}</td>
                    <td>{hold ? <span className="bx-muted">—</span> : pt > 0 && have <= pt ? <span className="bx-badge bx-badge-warn">! {t('belowPoint')}</span> : <span className="bx-badge bx-badge-ok">✓ {t('stOk')}</span>}</td>
                    <td className="bx-num">{whole(stockVal(d, i.id, w.id))}</td>
                  </tr>
                );
              })}</tbody>
              <tfoot><tr><td colSpan={2}>{t('total')}</td><td className="bx-num">{onHand(d, i.id)}</td><td className="bx-num">{reservedQty(d, i.id)}</td><td className="bx-num">{freeQty(d, i.id)}</td><td className="bx-num">{incoming(d, i.id) || ''}</td><td /><td /><td className="bx-num">{whole(stockVal(d, i.id))}</td></tr></tfoot>
            </table></div>
          </>
        ) : tab === 'buy' ? (
          <div className="bx-tablewrap"><table className="bx-table">
            <thead><tr><th scope="col">{t('supplier')}</th><th scope="col" className="bx-num">{t('orders')}</th><th scope="col" className="bx-num">{t('lastCost')}</th><th scope="col">{t('lastOrdered')}</th><th scope="col" className="bx-num">{t('onTheWay')}</th></tr></thead>
            <tbody>{sups.map((s) => <tr key={s.s}><td>{s.name}{sup?.id === s.s ? <> <span className="bx-badge bx-badge-info">★ {t('preferred')}</span></> : null}</td><td className="bx-num">{s.n}</td><td className="bx-num">{money(s.cost)}</td><td>{f.date(s.at)}</td><td className="bx-num">{s.open || ''}</td></tr>)}</tbody>
          </table>{!sups.length ? <p className="bx-muted xk-pad">{t('noneYet')}</p> : null}</div>
        ) : tab === 'sell' ? (
          <div className="bx-tablewrap">
            <p className="xk-pad bx-small">{t('soldSentence', { n: sold60(d, i.id), u: u(i.uom), p: perDay(d, i.id).toFixed(1) })}</p>
            <table className="bx-table">
              <thead><tr><th scope="col">{t('date')}</th><th scope="col">{t('order')}</th><th scope="col">{t('customer')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col" className="bx-num">{t('price')}</th><th scope="col" className="bx-num">{t('amount')}</th></tr></thead>
              <tbody>{sales.map((o) => { const l = o.lines.find((x) => x.itemId === i.id)!; return <tr key={o.id}><td>{f.date(o.createdAt)}</td><td><To go={go} to={`/bx/sales/orders/${o.id}`}>{o.number}</To></td><td className="xk-name">{d.customers.find((c) => c.id === o.customerId)?.name ?? '—'}</td><td className="bx-num">{l.qty}</td><td className="bx-num">{money(l.unitPriceMinor)}</td><td className="bx-num">{money(l.qty * l.unitPriceMinor)}</td></tr>; })}</tbody>
            </table>{!sales.length ? <p className="bx-muted xk-pad">{t('noneYet')}</p> : null}
          </div>
        ) : (
          <div className="bx-tablewrap"><table className="bx-table">
            <thead><tr><th scope="col">{t('date')}</th><th scope="col">{t('movement')}</th><th scope="col">{t('warehouse')}</th><th scope="col">{t('reference')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col" className="bx-num">{t('balanceAfter')}</th></tr></thead>
            <tbody>{hist.map(({ m, after }) => <tr key={m.id}><td>{f.date(m.postedAt)}</td><td>{t(MOVE[m.kind] ?? 'mvIn')}</td><td>{whName(d, m.warehouseId, ar)}</td><td className="bx-muted">{m.requestNumber ?? m.ref ?? '—'}</td><td className={`bx-num ${m.qty < 0 ? 'bx-bad' : 'bx-good'}`}>{signed(m.qty)}</td><td className="bx-num">{after}</td></tr>)}</tbody>
          </table>{!hist.length ? <p className="bx-muted xk-pad">{t('noneYet')}</p> : null}</div>
        )}
      </section>
      <p className="bx-small bx-muted xk-pad">{t('editNote')}</p>
    </div>
  );
}

// ---------------------------------------------------------------- F: smart buttons and the forecast
type Panel = 'fc' | 'onhand' | 'in' | 'out' | 'sold' | 'bought';
export function ItemF({ d, id, go }: AltProps) {
  const { t, ar } = useW(W);
  const { u } = useWords();
  const f = useFmt();
  const [panel, setPanel] = useState<Panel>('fc');
  const [rule, setRule] = useState<{ min: number; max: number } | null>(null);
  const [ruleDraft, setRuleDraft] = useState<{ min: string; max: string } | null>(null);
  const i = d.items.find((x) => x.id === id);
  if (!i) return <NoItem go={go} />;
  const r = rule ?? (i.reorderLevel === null ? null : { min: i.reorderLevel, max: maxLevel(i) ?? i.reorderLevel });
  const fc = forecast(d, i.id), inQ = incoming(d, i.id), outQ = outgoing(d, i.id), free = sellable(d, i.id), hold = holdQty(d, i.id);
  const { pegs, left } = pegging(d, i.id);
  const day = (at: number) => f.date(new Date(at).toISOString());
  const buys = d.pos.filter((p) => p.status === 'received' && p.lines.some((l) => l.itemId === i.id)).sort((a, b) => (b.receivedAt ?? b.createdAt).localeCompare(a.receivedAt ?? a.createdAt));
  const bought = buys.reduce((n, p) => n + p.lines.filter((l) => l.itemId === i.id).reduce((m, l) => m + l.qty, 0), 0);
  const smart: { k: Panel; n: number | string; label: WKey; icon: 'box' | 'chart' | 'truck' | 'send' | 'sales' | 'cart' }[] = [
    { k: 'fc', n: fc, label: 'forecast', icon: 'chart' }, { k: 'onhand', n: onHand(d, i.id), label: 'onHand', icon: 'box' },
    { k: 'in', n: `+${inQ}`, label: 'arriving', icon: 'truck' }, { k: 'out', n: outQ ? `-${outQ}` : 0, label: 'goingOut', icon: 'send' },
    { k: 'sold', n: sold60(d, i.id), label: 'sold60', icon: 'sales' }, { k: 'bought', n: bought, label: 'purchased', icon: 'cart' },
  ];
  const order = r && fc < r.min ? r.max - fc : 0;
  const pegSrc = (ref: string) => (ref ? ref : t('freeStock'));

  return (
    <div className="bx-page bx-wide xk-of">
      <Head go={go} crumbs={crumbs(t, i)} titlePart="bxitem.title" actionsPart="bxitem.actions" kicker={i.sku} title={<>{nameOf(i, ar)} <StateBadge d={d} i={i} /></>} sub={<>{t('soldIn', { u: u(i.uom) })} · {PRICE[i.id] ? money(PRICE[i.id]!) : '—'}</>}
        actions={<>
          <ItemWalk d={d} i={i} go={go} base={base} />
          <button type="button" className={`bx-btn${order > 0 ? ' bx-btn-primary' : ''}`} onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="cart" size={16} />{order > 0 ? t('orderOnceN', { n: order }) : t('orderOnce')}</button>
          <button type="button" className="bx-btn" onClick={() => go('/bx/soon/newTransfer')}><Icon name="truck" size={16} />{t('moveStock')}</button>
        </>} />
      <div className="xk-of-smart" role="group" aria-label={t('keyNumbers')} data-part="bxitem.next">
        {smart.map((s) => <button key={s.k} type="button" aria-pressed={panel === s.k} onClick={() => setPanel(s.k)}><Icon name={s.icon} size={18} /><span><b>{s.n}</b><small>{t(s.label)}</small></span></button>)}
      </div>
      <div className="xk-d-grid">
        <section className="bx-panel" data-part="bxitem.lines" aria-live="polite">
          {panel === 'fc' ? (
            <>
              <div className="xk-of-eq" data-part="bxitem.totals">
                <span><small>{t('freeToSell')}</small><b>{free}</b></span><i aria-hidden="true">+</i>
                <span><small>{t('arriving')}</small><b className="bx-good">{inQ}</b></span><i aria-hidden="true">−</i>
                <span><small>{t('goingOut')}</small><b className="bx-bad">{outQ}</b></span><i aria-hidden="true">=</i>
                <span className="xk-of-res"><small>{t('forecast')}</small><b className={fc < 0 ? 'bx-bad' : undefined}>{fc} {u(i.uom)}</b></span>
              </div>
              {hold ? <p className="bx-small bx-muted xk-pad">⛔ {t('holdNotCounted', { n: hold })}</p> : null}
              <h2 className="bx-h3 xk-pad">{t('whoCovers')}</h2>
              <div className="bx-tablewrap"><table className="bx-table">
                <thead><tr><th scope="col">{t('needed')}</th><th scope="col">{t('reference')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col">{t('coveredBy')}</th><th scope="col">{t('check')}</th></tr></thead>
                <tbody>{pegs.map((p) => (
                  <tr key={p.ev.key}>
                    <td>{day(p.ev.at)}</td><td><To go={go} to={p.ev.to ?? base}>{p.ev.ref}</To> <small className="bx-muted">{t(KIND[p.ev.kind])}</small></td><td className="bx-num">{-p.ev.qty}</td>
                    <td><span className="xk-of-from">{p.from.map((s) => <span key={s.ref || 'stock'} className="bx-chip">{pegSrc(s.ref)} · {s.qty}{s.late ? ` · ${t('arrivesLate')}` : ''}</span>)}</span></td>
                    <td>{p.short > 0 ? <span className="bx-badge bx-badge-bad">✕ {t('notCovered', { n: p.short })}</span> : p.from.some((s) => s.late) ? <span className="bx-badge bx-badge-warn">! {t('late')}</span> : <span className="bx-badge bx-badge-ok">✓ {t('covered')}</span>}</td>
                  </tr>
                ))}</tbody>
              </table>{!pegs.length ? <p className="bx-muted xk-pad">{t('noDemand')}</p> : null}</div>
              <p className="xk-pad bx-small">{t('leftAfter')}: {left.length ? left.map((s) => `${pegSrc(s.ref)} ${s.qty}`).join(' · ') : '0'}</p>
            </>
          ) : panel === 'onhand' ? (
            <div className="bx-tablewrap"><table className="bx-table">
              <thead><tr><th scope="col">{t('warehouse')}</th><th scope="col" className="bx-num">{t('onHand')}</th><th scope="col" className="bx-num">{t('reserved')}</th><th scope="col" className="bx-num">{t('free')}</th></tr></thead>
              <tbody>{d.stock.filter((s) => s.itemId === i.id).map((s) => <tr key={s.warehouseId}><td>{whName(d, s.warehouseId, ar)}{isHold(d, s.warehouseId) ? <> <HoldMark /></> : null}</td><td className="bx-num">{s.onHand}</td><td className="bx-num">{s.onHand - s.available}</td><td className="bx-num">{s.available}</td></tr>)}</tbody>
            </table></div>
          ) : panel === 'in' ? (
            <ul className="xk-of-list">{openPOs(d).filter((p) => p.lines.some((l) => l.itemId === i.id)).map((p) => (
              <li key={p.id}><To go={go} to={`/bx/buy/orders/${p.id}`}>{p.number}</To><span>{d.suppliers.find((s) => s.id === p.supplierId)?.name ?? '—'}</span><span>{t('expected', { date: day(Math.max(Date.now() + DAY, new Date(p.createdAt).getTime() + (LEAD_DAYS[i.id] ?? 7) * DAY)) })}</span><b className="bx-num">+{p.lines.filter((l) => l.itemId === i.id).reduce((n, l) => n + l.qty, 0)}</b></li>
            ))}{inQ ? null : <li className="bx-muted">{t('noneOnTheWay')}</li>}</ul>
          ) : panel === 'out' ? (
            <ul className="xk-of-list">{pegs.map((p) => <li key={p.ev.key}><To go={go} to={p.ev.to ?? base}>{p.ev.ref}</To><span>{t(KIND[p.ev.kind])}</span><span>{day(p.ev.at)}</span><b className="bx-num">{p.ev.qty}</b></li>)}{pegs.length ? null : <li className="bx-muted">{t('noDemand')}</li>}</ul>
          ) : panel === 'sold' ? (
            <ul className="xk-of-list">{d.orders.filter((o) => o.status !== 'cancelled' && Date.now() - new Date(o.createdAt).getTime() <= 60 * DAY && o.lines.some((l) => l.itemId === i.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((o) => (
              <li key={o.id}><To go={go} to={`/bx/sales/orders/${o.id}`}>{o.number}</To><span>{d.customers.find((c) => c.id === o.customerId)?.name ?? '—'}</span><span>{f.date(o.createdAt)}</span><b className="bx-num">{o.lines.filter((l) => l.itemId === i.id).reduce((n, l) => n + l.qty, 0)}</b></li>
            ))}</ul>
          ) : (
            <ul className="xk-of-list">{buys.map((p) => (
              <li key={p.id}><To go={go} to={`/bx/buy/orders/${p.id}`}>{p.number}</To><span>{d.suppliers.find((s) => s.id === p.supplierId)?.name ?? '—'}</span><span>{f.date(p.receivedAt ?? p.createdAt)}</span><b className="bx-num">{p.lines.filter((l) => l.itemId === i.id).reduce((n, l) => n + l.qty, 0)}</b></li>
            ))}{buys.length ? null : <li className="bx-muted">{t('noneYet')}</li>}</ul>
          )}
        </section>
        <aside className="xk-side" data-part="bxitem.side">
          <section className="bx-panel xk-fact" data-part="bxitem.general">
            <h2 className="bx-h3">{t('reorderRule')}</h2>
            {ruleDraft ? (
              <div className="xk-of-rule">
                <label>{t('min')}<input type="number" min={0} inputMode="numeric" value={ruleDraft.min} onChange={(e) => setRuleDraft({ ...ruleDraft, min: e.target.value })} /></label>
                <label>{t('max')}<input type="number" min={0} inputMode="numeric" value={ruleDraft.max} onChange={(e) => setRuleDraft({ ...ruleDraft, max: e.target.value })} /></label>
                <span className="xk-acts"><button type="button" className="bx-btn bx-btn-yes" onClick={() => { const min = Math.max(0, Math.round(Number(ruleDraft.min) || 0)); setRule({ min, max: Math.max(min, Math.round(Number(ruleDraft.max) || 0)) }); setRuleDraft(null); }}>{t('save')}</button><button type="button" className="bx-btn bx-btn-ghost" onClick={() => setRuleDraft(null)}>{t('cancel')}</button></span>
              </div>
            ) : (
              <>
                <p className="xk-of-rulev">{r ? t('minMax', { min: r.min, max: r.max }) : t('noRule')}</p>
                <p className="bx-small">{r ? (order > 0 ? t('ruleSaysOrder', { n: order, u: u(i.uom) }) : t('ruleSaysFine')) : t('ruleNone')}</p>
                <button type="button" className="bx-btn" onClick={() => setRuleDraft({ min: String(r?.min ?? 0), max: String(r?.max ?? 0) })}>{r ? t('editRule') : t('setRule')}</button>
              </>
            )}
          </section>
          <ItemFacts d={d} i={i} />
        </aside>
      </div>
    </div>
  );
}
