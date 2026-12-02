import { useState } from 'react';
import { itemOf, onHand, vatOf } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { costHistory, Missing, supExtra, supStats, termsOf, tn, Top, usePW, useSort } from './lib';

// bxsupplier F: Odoo-style supplier price list (vendor pricelist). What we buy from this supplier: their code for it, the last price and
// how it moved, the lead time and the stock we hold now. Quantities typed in the order column build a draft order with its total;
// items at or below their reorder level get a suggested quantity.

export function SupF({ d, id, go }: AltProps) {
  const { t, ar } = usePW();
  const f = useFmt();
  const [qty, setQty] = useState<Record<string, number>>({});
  const so = useSort<'item' | 'code' | 'min' | 'cost' | 'move' | 'lead' | 'stock' | 'qty'>('item', 'asc');
  const s = d.suppliers.find((x) => x.id === id);
  if (!s) return <Missing go={go} back="/bx/buy/suppliers" label={t('backToSuppliers')} />;
  const st = supStats(d, s);
  const itemIds = [...new Set(st.pos.filter((p) => p.status !== 'cancelled').flatMap((p) => p.lines.map((l) => l.itemId)))];
  const rows = itemIds.map((iid) => {
    const it = itemOf(d, iid);
    const h = costHistory(d, s.id, iid);
    const first = h[0]?.cost ?? 0;
    const last = h[h.length - 1]?.cost ?? 0;
    const have = onHand(d, iid);
    const low = it?.reorderLevel != null && have <= it.reorderLevel;
    const suggest = low ? Math.max(10, Math.ceil(((it?.reorderLevel ?? 0) * 2 - have) / 10) * 10) : 0;
    const minQty = Math.max(10, Math.min(...h.map((x) => x.qty)));
    return { iid, it, h, first, last, have, low, suggest, minQty, change: first ? Math.round(((last - first) / first) * 1000) / 10 : 0 };
  });
  const lead = st.lead || 3;
  const shown = so.sort(rows, { item: (r) => (ar ? r.it?.nameAr : r.it?.name) ?? r.iid, code: (r) => r.it?.sku ?? r.iid, min: (r) => r.minQty, cost: (r) => r.last, move: (r) => r.change, lead: () => lead, stock: (r) => r.have, qty: (r) => qty[r.iid] ?? 0 });
  const lines = rows.filter((r) => (qty[r.iid] ?? 0) > 0);
  const sub = lines.reduce((n, r) => n + (qty[r.iid] ?? 0) * r.last, 0);
  const suggestAll = () => setQty(Object.fromEntries(rows.filter((r) => r.suggest).map((r) => [r.iid, r.suggest])));

  return (
    <div className="bx-page bx-wide">
      <Top screen="bxsupplier" go={go} crumbs={[{ label: t('suppliers'), to: '/bx/buy/suppliers' }, { label: s.name }]} kicker={t('supplier')} title={s.name}
        sub={<>{s.contact} · <bdi>{s.phone}</bdi> · {t('paymentTerms')}: {tn(t, 'daysN', termsOf(s.id))}</>}
        actions={<>
          <button type="button" className="bx-btn" disabled={!rows.some((r) => r.suggest)} onClick={suggestAll}><Icon name="alert" size={16} />{t('fillLow')}</button>
          <button type="button" className="bx-btn" onClick={() => go(`/bx/buy/orders`)}><Icon name="cart" size={16} />{t('purchaseOrders')}</button>
        </>} />
      <div className="xp-pl">
        <section className="bx-panel" data-part="bxsupplier.lines" aria-labelledby="xpi-pl-h">
          <h2 className="bx-h3 xp-pad-h" id="xpi-pl-h">{t('priceList')}</h2>
          <div className="bx-tablewrap">
            <table className="bx-table xp-table">
              <thead><tr>{so.th('item', t('item'))}{so.th('code', t('theirCode'))}{so.th('min', t('minQty'), true)}{so.th('cost', t('lastCost'), true)}{so.th('move', t('priceMove'))}{so.th('lead', t('leadTime'), true)}{so.th('stock', t('inStock'), true)}{so.th('qty', t('orderQty'), true)}</tr></thead>
              <tbody>{shown.map((r) => (
                <tr key={r.iid} className={(qty[r.iid] ?? 0) > 0 ? 'xp-picked' : undefined}>
                  <td>{(ar ? r.it?.nameAr : r.it?.name) ?? r.iid}<div className="bx-small bx-muted">{t('lastBoughtOn', { date: r.h.length ? f.date(r.h[r.h.length - 1]!.at) : '—' })}</div></td>
                  <td><bdi>{`${s.id.toUpperCase()}-${r.it?.sku ?? r.iid}`}</bdi></td>
                  <td className="bx-num">{r.minQty}</td>
                  <td className="bx-num">{money(r.last)}</td>
                  <td>{r.change === 0 ? <span className="bx-muted">{t('noChange')}</span> : <span className={r.change > 0 ? 'bx-bad' : 'bx-good'}>{r.change > 0 ? '▲' : '▼'} {Math.abs(r.change)}%</span>}<div className="bx-small bx-muted">{tn(t, 'nTimes', r.h.length)}</div></td>
                  <td className="bx-num">{tn(t, 'daysN', lead)}</td>
                  <td className="bx-num">{r.have} {r.it?.uom}{r.low ? <div className="xp-flag warn bx-small"><Icon name="alert" size={12} />{t('lowStock')}</div> : null}</td>
                  <td className="bx-num"><input className="xp-qty" type="number" min={0} step={10} value={qty[r.iid] ?? ''} placeholder={r.suggest ? String(r.suggest) : '0'} aria-label={t('orderQtyFor', { item: (ar ? r.it?.nameAr : r.it?.name) ?? r.iid })}
                    onChange={(e) => setQty({ ...qty, [r.iid]: Math.max(0, Number(e.target.value) || 0) })} /></td>
                </tr>
              ))}
              {rows.length ? null : <tr><td colSpan={8} className="bx-muted">{t('noItemsYet')}</td></tr>}</tbody>
            </table>
          </div>
        </section>
        <aside className="bx-panel xp-pad xp-draft" data-part="bxsupplier.side" aria-labelledby="xpi-dr-h">
          <h2 className="bx-h3" id="xpi-dr-h">{t('draftOrder')}</h2>
          {lines.length ? <>
            <ul className="xp-plain">{lines.map((r) => <li key={r.iid}><span>{qty[r.iid]} × {(ar ? r.it?.nameAr : r.it?.name) ?? r.iid}</span><b className="bx-num">{money((qty[r.iid] ?? 0) * r.last)}</b></li>)}</ul>
            <dl className="xp-totals" data-part="bxsupplier.totals">
              <div><dt>{t('beforeVat')}</dt><dd>{money(sub)}</dd></div>
              <div><dt>{t('vat14')}</dt><dd>{money(vatOf(sub))}</dd></div>
              <div className="xp-grand"><dt>{t('total')}</dt><dd>{money(sub + vatOf(sub))}</dd></div>
            </dl>
            {lines.some((r) => (qty[r.iid] ?? 0) < r.minQty) ? <p className="xp-flag warn bx-small"><Icon name="alert" size={12} />{t('belowMin')}</p> : null}
            <div className="xp-btnrow">
              <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setQty({})}>{t('clear')}</button>
              <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="cart" size={16} />{t('makePo')}</button>
            </div>
          </> : <p className="bx-muted">{t('draftEmpty')}</p>}
          <dl className="xp-dl xp-dl-tight" data-part="bxsupplier.general">
            <div><dt>{t('taxNo')}</dt><dd><bdi>{supExtra(s.id).tax}</bdi></dd></div>
            <div><dt>{t('openBills')}</dt><dd>{whole(st.open)}</dd></div>
            <div><dt>{t('onTheWay')}</dt><dd>{st.toReceive ? tn(t, 'nOrders', st.toReceive) : t('none')}</dd></div>
          </dl>
          <p className="bx-small bx-muted">{t('codesSample')}</p>
        </aside>
      </div>
    </div>
  );
}
