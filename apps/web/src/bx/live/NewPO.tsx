import { type ReactNode, useContext, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { tr } from '../../lib/i18n';
import { toBaseLine } from '../../lib/lineUnits';
import { parseAmount, toMinor } from '../../lib/numbers';
import { readOrderLink } from '../../lib/orderLink';
import { useItemUnits } from '../../lib/useItemUnits';
import { SessionContext } from '../../session';
import { useW } from '../alt/kit';
import { type Data, errText, useData, warehouseName } from '../data';
import { Icon } from '../icons';
import { type Go, money } from '../Shell';
import { Crumbs } from '../ui';
import { NPO } from './newPOWords';

// A new purchase order in the new screens (real data only; /bx/buy/orders/new). The same call and body as the old form
// (modules/purchasing/PurchasingDemo.tsx NewPurchaseOrder -> trade/common.tsx useOrderForm): POST /v1/purchasing/orders with
// { supplierId, warehouseId, lines: [{ itemId, qty, unitCostMinor, unit? }] }, quantities and costs in the item's base unit. The last
// cost from the chosen supplier is suggested (GET /v1/purchasing/supplier-prices, as the old form) and never replaces a typed cost.
// After saving it opens the new order's page, where "Receive goods" continues the workflow.

type Line = { itemId: string; qty: string; cost: string; unit: string; suggested: boolean; suggestedBase?: number };
const emptyLine = (): Line => ({ itemId: '', qty: '1', cost: '', unit: '', suggested: false });
const goodQty = (n: number) => Number.isFinite(n) && n > 0 && Math.abs(Math.round(n * 1000) - n * 1000) < 1e-6;

export function NewPO({ go }: { go: Go }) {
  const w = useW(NPO);
  const { d, err } = useData();
  if (!d) return <div className="bx-page"><p className="bx-muted">{err ? w.t('failed', { why: err }) : w.t('loading')}</p></div>;
  return <Form d={d} go={go} />;
}

function Section({ title, part, children }: { title: string; part: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className="bx-fasttab" data-part={part}>
      <button type="button" className="bx-fasttab-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="chevDown" size={14} className={open ? undefined : 'bx-rot-start'} /><span>{title}</span>
      </button>
      {open ? <div className="bx-fasttab-body">{children}</div> : null}
    </section>
  );
}

/** The success words, shown for a few seconds over the order's page (the page itself is another file's). */
function savedToast(text: string) {
  const host = document.querySelector('.bx') ?? document.body;
  const el = document.createElement('p');
  el.className = 'bx-note bx-note-ok';
  el.setAttribute('role', 'status');
  el.textContent = text;
  Object.assign(el.style, { position: 'fixed', insetBlockEnd: '24px', insetInlineEnd: '24px', zIndex: '60', margin: '0', maxInlineSize: 'min(440px, calc(100vw - 48px))', boxShadow: '0 6px 20px rgb(0 0 0 / 0.18)' });
  host.appendChild(el);
  window.setTimeout(() => el.remove(), 9000);
}

function Form({ d, go }: { d: Data; go: Go }) {
  const { t, ar } = useW(NPO);
  const currency = useContext(SessionContext)?.session.org?.defaultCurrency ?? 'EGP';
  // Filled from a link (?item=&qty=&supplier=, as the old form); nothing is saved until the order is placed.
  const [link] = useState(() => readOrderLink(window.location.search));
  const [sup, setSup] = useState(() => (d.suppliers.some((s) => s.id === link.partyId) ? link.partyId : ''));
  // Hold areas (quarantine, returns, damaged; sql/124) are left out here, as on the new sales order.
  const whs = d.warehouses.filter((x) => !x.holdArea);
  const [wh, setWh] = useState(whs[0]?.id ?? '');
  const [lines, setLines] = useState<Line[]>(() => [link.itemId && d.items.some((i) => i.id === link.itemId) ? { ...emptyLine(), itemId: link.itemId, qty: link.qty || '1' } : emptyLine()]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const setLine = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)));

  // Units (slice D): the item's base unit plus its buying units; a new line starts in the item's default buying unit.
  const iu = useItemUnits();
  const baseOf = (itemId: string) => d.items.find((i) => i.id === itemId)?.uom ?? '';
  const unitsOf = (itemId: string) => (iu.data?.units ?? []).filter((u) => u.itemId === itemId && u.forPurchase);
  const factorOf = (itemId: string, unit: string) => (unit ? unitsOf(itemId).find((u) => u.unit === unit)?.factor ?? 1 : 1);
  const defaultUnitOf = (itemId: string) => {
    const u = (iu.data?.defaults ?? []).find((x) => x.itemId === itemId)?.purchaseUnit ?? '';
    return u && unitsOf(itemId).some((x) => x.unit === u) ? u : '';
  };
  const saved = (l: Line) => toBaseLine(parseAmount(l.qty), toMinor(l.cost), factorOf(l.itemId, l.unit), baseOf(l.itemId));

  // The supplier's last cost per item (as the old form): fills an empty or still-suggested cost; a typed cost stays.
  const itemKey = [...new Set(lines.map((l) => l.itemId).filter(Boolean))].join(',');
  useEffect(() => {
    if (!sup || !itemKey) return;
    let on = true;
    api<{ itemId: string; lastCostMinor: number }[]>(`/v1/purchasing/supplier-prices?supplierId=${sup}`).then((rows) => {
      if (!on || !Array.isArray(rows)) return;
      const m = new Map(rows.map((r) => [r.itemId, Number(r.lastCostMinor)]));
      setLines((ls) => ls.map((l) => {
        if (!l.itemId || (l.cost !== '' && !l.suggested)) return l;
        const minor = m.get(l.itemId);
        if (minor === undefined || !Number.isFinite(minor)) return l.suggested ? { ...l, cost: '', suggested: false, suggestedBase: undefined } : l;
        return { ...l, cost: ((minor * factorOf(l.itemId, l.unit)) / 100).toFixed(2), suggested: true, suggestedBase: minor };
      }));
    }, () => undefined);
    return () => { on = false; };
    // biome-ignore lint/correctness/useExhaustiveDependencies: refetch when the supplier or the chosen items change
  }, [sup, itemKey]);

  // "Place the order" waits for a supplier and at least one line with an item, a quantity and a cost, and says why (tester, 3 Dec
  // 2026: it was active on an empty form; as the new sales order does). The checks on save stay for what this does not cover.
  const filled = lines.filter((l) => l.itemId && goodQty(parseAmount(l.qty)) && l.cost.trim() !== '' && Number.isFinite(parseAmount(l.cost)) && parseAmount(l.cost) >= 0);
  const why = !sup && !filled.length ? t('placeWhyBoth') : !sup ? t('placeWhySupplier') : !filled.length ? t('placeWhyLine') : null;
  const total = lines.reduce((s, l) => (l.itemId ? s + (Number.isFinite(saved(l).lineMinor) ? saved(l).lineMinor : 0) : s), 0);

  const save = async () => {
    setErr('');
    const chosen = lines.filter((l) => l.itemId);
    if (!sup) return setErr(t('needSupplier'));
    if (!wh) return setErr(t('needWarehouse'));
    if (!chosen.length) return setErr(t('needItem'));
    if (chosen.some((l) => !goodQty(parseAmount(l.qty)))) return setErr(t('needQty'));
    if (chosen.some((l) => { const c = parseAmount(l.cost); return !Number.isFinite(c) || c < 0; })) return setErr(t('needCost'));
    const notWhole = chosen.find((l) => !saved(l).whole);
    if (notWhole) return setErr(t('notWhole', { qty: notWhole.qty, unit: tr(notWhole.unit), base: tr(baseOf(notWhole.itemId)) }));
    setBusy(true);
    try {
      const o = await api<{ id: string; number?: string }>('/v1/purchasing/orders', {
        method: 'POST',
        body: JSON.stringify({
          supplierId: sup,
          warehouseId: wh,
          lines: chosen.map((l) => { const b = saved(l); return { itemId: l.itemId, qty: b.baseQty, unitCostMinor: b.baseMinor, ...(l.unit ? { unit: l.unit } : {}) }; }),
        }),
      });
      go(`/bx/buy/orders/${o.id}`);
      savedToast(t('saved', { n: o.number ?? '' }));
    } catch (e) { setErr(t('failed', { why: errText(e) })); setBusy(false); }
  };

  const itemLabel = (id: string) => { const it = d.items.find((i) => i.id === id); return it ? `${it.sku} · ${ar ? it.nameAr || it.name : it.name}` : ''; };
  return (
    <div className="bx-page bx-wide bx-doc">
      <header className="bx-doc-head" data-part="bxpo.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('purchaseOrders'), to: '/bx/buy/orders' }, { label: t('title') }]} />
        <div className="bx-doc-title"><h1 className="bx-h1">{t('title')}</h1></div>
        <p className="bx-muted bx-small">{t('intro')}</p>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('title')} data-part="bxpo.actions">
        <button type="button" className="bx-btn bx-btn-primary" disabled={busy || !whs.length || !!why} aria-describedby={why ? 'bx-po-why' : undefined} onClick={() => void save()}><Icon name="check" size={16} />{busy ? t('saving') : t('place')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/buy/orders')}>{t('cancel')}</button>
      </div>
      {why ? <p id="bx-po-why" className="bx-small bx-muted" role="status">{why}</p> : null}
      {err ? <p className="bx-note bx-note-bad" role="alert">{err}</p> : null}
      <div className="bx-panel">
        <Section title={t('general')} part="bxpo.general">
          <div className="bx-form-grid">
            <label className="bx-f">
              <span>{t('supplier')}</span>
              <select value={sup} onChange={(e) => setSup(e.target.value)}>
                <option value="">{t('chooseSupplier')}</option>
                {d.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              {d.suppliers.length === 0 ? <span>{t('noSuppliers')} <a href="/purchasing/suppliers" onClick={(e) => { e.preventDefault(); go('/purchasing/suppliers'); }}>{t('addSupplier')}</a></span> : null}
            </label>
            <label className="bx-f">
              <span>{t('receiveInto')}</span>
              <select value={wh} onChange={(e) => setWh(e.target.value)}>
                {whs.map((x) => <option key={x.id} value={x.id}>{warehouseName(d, x.id)}</option>)}
              </select>
              {whs.length === 0 ? <span>{t('noWarehouses')} <a href="/inventory/stock" onClick={(e) => { e.preventDefault(); go('/inventory/stock'); }}>{t('openStock')}</a></span> : null}
            </label>
          </div>
        </Section>
        <Section title={t('lines')} part="bxpo.lines">
          {d.items.length === 0 ? <p className="bx-muted bx-small">{t('noItems')} <a href="/inventory/stock" onClick={(e) => { e.preventDefault(); go('/inventory/stock'); }}>{t('openStock')}</a></p> : null}
          <table className="bx-table bx-lines">
            <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col">{t('unit')}</th><th scope="col" className="bx-num">{t('unitCost')} ({currency})</th><th scope="col" className="bx-num">{t('lineTotal')}</th><th scope="col"><span className="bx-sr">{t('removeLine')}</span></th></tr></thead>
            <tbody>
              {lines.map((l, i) => {
                const units = l.itemId ? unitsOf(l.itemId) : [];
                return (
                  <tr key={i}>
                    <td>
                      <select className="bx-cell-in" value={l.itemId} aria-label={t('item')} title={l.itemId ? itemLabel(l.itemId) : undefined}
                        onChange={(e) => { const v = e.target.value; setLine(i, { itemId: v, unit: defaultUnitOf(v), cost: '', suggested: false, suggestedBase: undefined }); }}>
                        <option value="">{t('chooseItem')}</option>
                        {d.items.map((it) => <option key={it.id} value={it.id}>{itemLabel(it.id)}</option>)}
                      </select>
                    </td>
                    <td className="bx-num"><input className="bx-cell-in bx-num" inputMode="decimal" value={l.qty} aria-label={t('qty')} onChange={(e) => setLine(i, { qty: e.target.value })} /></td>
                    <td>
                      {units.length ? (
                        <select className="bx-cell-in" value={l.unit} aria-label={t('unit')}
                          onChange={(e) => { const unit = e.target.value; setLine(i, { unit, cost: l.suggested && l.suggestedBase !== undefined ? ((l.suggestedBase * factorOf(l.itemId, unit)) / 100).toFixed(2) : l.cost }); }}>
                          <option value="">{tr(baseOf(l.itemId))}</option>
                          {units.map((u) => <option key={u.unit} value={u.unit}>{t('unitOf', { unit: tr(u.unit), factor: u.factor, base: tr(baseOf(l.itemId)) })}</option>)}
                        </select>
                      ) : <span className="bx-muted">{l.itemId ? tr(baseOf(l.itemId)) : '—'}</span>}
                    </td>
                    <td className="bx-num">
                      <input className="bx-cell-in bx-num" inputMode="decimal" placeholder="0.00" value={l.cost} aria-label={t('unitCost')} title={l.suggested ? t('suggested') : undefined}
                        onChange={(e) => setLine(i, { cost: e.target.value, suggested: false })} />
                      {l.suggested ? <span className="bx-muted bx-small" style={{ display: 'block' }}>{t('suggested')}</span> : null}
                    </td>
                    <td className="bx-num">{l.itemId ? money(saved(l).typedLineMinor || 0, currency) : '—'}</td>
                    <td><button type="button" className="bx-icon-btn" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, k) => k !== i))} aria-label={t('removeLine')} title={t('removeLine')}><Icon name="x" size={16} /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <button type="button" className="bx-btn bx-btn-ghost bx-addline" onClick={() => setLines([...lines, emptyLine()])}><Icon name="plus" size={16} />{t('addLine')}</button>
          <dl className="bx-totals" data-part="bxpo.totals"><div className="bx-totals-big"><dt>{t('total')}</dt><dd>{money(total, currency)}</dd></div></dl>
        </Section>
      </div>
    </div>
  );
}
