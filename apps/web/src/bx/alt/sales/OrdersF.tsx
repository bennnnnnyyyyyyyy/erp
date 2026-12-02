import { type ReactNode, useState } from 'react';
import { act, type Status } from '../../data';
import { Icon } from '../../icons';
import { Bars } from '../../kit/viz';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs, StatusBadge } from '../../ui';
import { type AltProps, useW } from '../kit';
import { ACTIVE, custName, DAY, daysSince, isActive, Lnk, Note, ORDER_FLOW, useOrderAct, WAITS_FOR, warehouseOf, withVat } from './shared';
import { SW } from './words';

// Sales orders, version F: an analytical list (after SAP Fiori's analytical list page: behaviour only). Key-figure tags in the
// header filter the page in one press; a bar of small charts filters it visually (by status, by customer, by warehouse), or the
// same filters as plain drop-downs; a chart of the last eight weeks sits above the table; rows that need someone are bold with a
// strong badge; tick open orders and ask for stock for all of them at once.
type Tag = 'none' | 'open' | 'slow' | 'ready';

export function OrdersF({ d, go, reload }: AltProps) {
  const { t } = useW(SW);
  const f = useFmt();
  const acts = useOrderAct(go, reload);
  const [st, setSt] = useState<Status[]>([]);
  const [cu, setCu] = useState<string[]>([]);
  const [wh, setWh] = useState<string[]>([]);
  const [tag, setTag] = useState<Tag>('none');
  const [visual, setVisual] = useState(true);
  const [ticked, setTicked] = useState<string[]>([]);
  const flip = <T,>(list: T[], v: T, set: (x: T[]) => void) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const base = (skip: 'st' | 'cu' | 'wh' | null) => d.orders.filter((o) => (skip === 'st' || !st.length || st.includes(o.status)) && (skip === 'cu' || !cu.length || cu.includes(o.customerId))
    && (skip === 'wh' || !wh.length || wh.includes(o.warehouseId))
    && (tag === 'none' || (tag === 'open' && isActive(o)) || (tag === 'slow' && isActive(o) && daysSince(o.createdAt) >= 3) || (tag === 'ready' && o.status === 'approved')));
  const rows = base(null).sort((a, b) => Number(isActive(b)) - Number(isActive(a)) || b.createdAt.localeCompare(a.createdAt));
  const live = d.orders.filter(isActive);
  const tags: { k: Tag; label: string; value: string; n: number }[] = [
    { k: 'open', label: t('tagOpenValue'), value: whole(live.reduce((s, o) => s + withVat(o), 0)), n: live.length },
    { k: 'slow', label: t('tagSlow'), value: String(live.filter((o) => daysSince(o.createdAt) >= 3).length), n: live.filter((o) => daysSince(o.createdAt) >= 3).length },
    { k: 'ready', label: t('tagReady'), value: String(d.orders.filter((o) => o.status === 'approved').length), n: d.orders.filter((o) => o.status === 'approved').length },
  ];
  const canAsk = rows.filter((o) => ticked.includes(o.id) && o.status === 'open' && !o.past);
  const askAll = async () => {
    let ok = 0;
    const errs: string[] = [];
    for (const o of canAsk) { try { await act.requestStock(o.id); ok++; } catch { errs.push(o.number); } }
    acts.setMsg(errs.length ? { ok: false, text: t('askSomeFailed', { n: ok, list: errs.join(', ') }) } : { ok: true, text: t('askAllDone', { n: ok }) });
    setTicked([]); reload();
  };

  // The visual filters: each bar counts the rows the other filters leave, so the bars answer "if I also pick this...".
  const vf = (title: string, items: { k: string; label: ReactNode; n: number; v: number }[], on: string[], set: (k: string) => void) => {
    const max = Math.max(1, ...items.map((x) => x.v));
    return (
      <section className="xsl-vf">
        <h2 className="bx-h3">{title}</h2>
        <ul>
          {items.map((x) => (
            <li key={x.k}>
              <button type="button" className="xsl-vf-bar" aria-pressed={on.includes(x.k)} onClick={() => set(x.k)}>
                <span className="xsl-vf-l">{on.includes(x.k) ? <Icon name="check" size={14} /> : null}{x.label}</span>
                <span className="xsl-vf-t"><span style={{ inlineSize: `${(x.v / max) * 100}%` }} /></span>
                <span className="bx-num xsl-vf-n">{x.n}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  };
  const byStatus = ORDER_FLOW.map((s) => { const l = base('st').filter((o) => o.status === s); return { k: s, label: t(`st_${s}` as keyof typeof SW), n: l.length, v: l.length }; });
  const byCust = d.customers.map((c) => { const l = base('cu').filter((o) => o.customerId === c.id); return { k: c.id, label: c.name, n: l.length, v: l.reduce((s, o) => s + withVat(o), 0) }; }).filter((x) => x.n).sort((a, b) => b.v - a.v).slice(0, 5);
  const byWh = d.warehouses.map((w) => { const l = base('wh').filter((o) => o.warehouseId === w.id); return { k: w.id, label: w.name, n: l.length, v: l.length }; });

  // Eight weeks of order value: still needs someone vs done.
  const weeks = Array.from({ length: 8 }, (_, k) => 7 - k);
  const inWeek = (back: number) => rows.filter((o) => { const age = (Date.now() - new Date(o.createdAt).getTime()) / DAY; return age >= back * 7 && age < back * 7 + 7; });
  const labels = weeks.map((b) => (b === 0 ? t('thisWeek') : t('weeksAgo', { n: b })));

  const filtersOn = st.length + cu.length + wh.length + (tag === 'none' ? 0 : 1);
  return (
    <div className="bx-page bx-wide xsl-page">
      <header className="xsl-alp-head" data-part="bxorders.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('salesOrders') }]} />
        <div className="xsl-title"><h1 className="bx-h1">{t('salesOrders')}</h1><span className="bx-muted">{t('standardView')}</span></div>
        <div className="xsl-tags" role="group" aria-label={t('keyFigures')}>
          {tags.map((x) => (
            <button key={x.k} type="button" className={`xsl-tag${x.k === 'slow' && x.n ? ' xsl-tag-warn' : ''}`} aria-pressed={tag === x.k} onClick={() => setTag(tag === x.k ? 'none' : x.k)}>
              <span>{x.label}</span><b className="bx-num">{x.value}</b>
            </button>
          ))}
        </div>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxorders.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders/new')}><Icon name="plus" size={16} />{t('newOrder')}</button>
        <button type="button" className="bx-btn" disabled={!canAsk.length} onClick={() => void askAll()}><Icon name="box" size={16} />{t('askForN', { n: canAsk.length })}</button>
        <span className="bx-cmd-gap" />
        <div className="bx-seg" role="group" aria-label={t('filterStyle')}>
          <button type="button" aria-pressed={visual} onClick={() => setVisual(true)}>{t('visualFilters')}</button>
          <button type="button" aria-pressed={!visual} onClick={() => setVisual(false)}>{t('compactFilters')}</button>
        </div>
        {filtersOn ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => { setSt([]); setCu([]); setWh([]); setTag('none'); }}><Icon name="x" size={16} />{t('clearN', { n: filtersOn })}</button> : null}
      </div>
      <Note msg={acts.msg} />
      <div data-part="bxorders.filters">
        {visual ? (
          <div className="xsl-vfbar">
            {vf(t('byStatus'), byStatus, st, (k) => flip(st, k as Status, setSt))}
            {vf(t('byCustomerTop'), byCust, cu, (k) => flip(cu, k, setCu))}
            {vf(t('byWarehouse'), byWh, wh, (k) => flip(wh, k, setWh))}
          </div>
        ) : (
          <div className="xsl-compact">
            <label className="bx-f"><span>{t('status')}</span><select value={st[0] ?? ''} onChange={(e) => setSt(e.target.value ? [e.target.value as Status] : [])}><option value="">{t('any')}</option>{ORDER_FLOW.map((s) => <option key={s} value={s}>{t(`st_${s}` as keyof typeof SW)}</option>)}</select></label>
            <label className="bx-f"><span>{t('customer')}</span><select value={cu[0] ?? ''} onChange={(e) => setCu(e.target.value ? [e.target.value] : [])}><option value="">{t('any')}</option>{d.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label className="bx-f"><span>{t('warehouse')}</span><select value={wh[0] ?? ''} onChange={(e) => setWh(e.target.value ? [e.target.value] : [])}><option value="">{t('any')}</option>{d.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
          </div>
        )}
      </div>
      <section className="bx-panel xsl-pad" data-part="bxorders.side" aria-label={t('lastWeeks')}>
        <h2 className="bx-h3">{t('lastWeeks')}</h2>
        <Bars labels={labels} height={120} series={[
          { name: t('needsSomeone'), values: weeks.map((b) => inWeek(b).filter(isActive).reduce((s, o) => s + withVat(o), 0)), tone: 'a' },
          { name: t('doneOrCancelled'), values: weeks.map((b) => inWeek(b).filter((o) => !isActive(o)).reduce((s, o) => s + withVat(o), 0)), tone: 'b' },
        ]} />
      </section>
      <section className="bx-panel bx-tablewrap" data-part="bxorders.table" aria-label={t('results')}>
        <table className="bx-table bx-table-rows xsl-alp-table">
          <thead>
            <tr>
              <th scope="col" className="bx-check"><input type="checkbox" aria-label={t('tickAllOpen')} checked={ticked.length > 0 && rows.filter((o) => o.status === 'open' && !o.past).every((o) => ticked.includes(o.id))} onChange={(e) => setTicked(e.target.checked ? rows.filter((o) => o.status === 'open' && !o.past).map((o) => o.id) : [])} /></th>
              <th scope="col">{t('number')}</th><th scope="col">{t('customer')}</th><th scope="col">{t('status')}</th><th scope="col">{t('needs')}</th><th scope="col">{t('warehouse')}</th><th scope="col">{t('orderDate')}</th><th scope="col" className="bx-num">{t('totalWithVat')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => {
              const a = isActive(o);
              const tickable = o.status === 'open' && !o.past;
              return (
                <tr key={o.id} className={a ? 'xsl-alp-act' : 'xsl-alp-quiet'} onClick={() => go(`/bx/sales/orders/${o.id}`)}>
                  <td className="bx-check" onClick={(e) => e.stopPropagation()}>{tickable ? <input type="checkbox" aria-label={o.number} checked={ticked.includes(o.id)} onChange={() => flip(ticked, o.id, setTicked)} /> : null}</td>
                  <td><Lnk to={`/bx/sales/orders/${o.id}`} go={go}>{o.number}</Lnk></td>
                  <td>{custName(d, o.customerId)}</td>
                  <td><StatusBadge s={o.status} strong={a} /></td>
                  <td>{a ? <span>{t(WAITS_FOR[o.status])} · <span className={daysSince(o.createdAt) >= 3 ? 'xsl-slow' : 'bx-muted'}>{t('daysN', { n: daysSince(o.createdAt) })}</span></span> : <span className="bx-muted">—</span>}</td>
                  <td className="bx-muted">{warehouseOf(d, o.warehouseId)}</td>
                  <td>{f.date(o.createdAt)}</td>
                  <td className="bx-num">{money(withVat(o))}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot><tr><td /><td colSpan={6}>{t('rowsN', { n: rows.length })}{ticked.length ? ` · ${t('tickedN', { n: ticked.length })}` : ''}</td><td className="bx-num">{money(rows.reduce((s, o) => s + withVat(o), 0))}</td></tr></tfoot>
        </table>
        {!rows.length ? <p className="bx-empty">{t('noResults')}</p> : null}
      </section>
      <p className="bx-small bx-muted">{t('activeFirst', { list: ACTIVE.map((s) => t(`st_${s}` as keyof typeof SW)).join(t('orWord')) })}</p>
    </div>
  );
}
