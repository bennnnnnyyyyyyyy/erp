import { useState } from 'react';
import { COST, freeQty, onHand } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { cmp, Head, SortTh, StateBadge, useSort, useWords } from './bits';
import { incoming, isProblem, LEAD_DAYS, mainSupplier, stateOf } from './facts';
import { cover30, coverWords, DAY, Fig, homeCrumbs, pace30, useS } from './s2ishared';

// Items I: the reorder list, said as time. Each item's free stock is a runway in days (the last 30 days' pace); the supplier's
// delivery time is a mark on it. When the runway is shorter than the delivery time, the order is already late: "order today". The
// list says what to buy, how much and from whom; "Make a purchase order" opens the purchase orders page. Different from F (min / max
// rules by supplier): this one is about WHEN, so the first column is the date to order by.

type K = 'item' | 'free' | 'pace' | 'cover' | 'lead' | 'by' | 'qty' | 'supplier';
type Tab = 'now' | 'week' | 'later' | 'all';
const SCALE = 60; // days the runway shows

export function ItemsI({ d, go }: AltProps) {
  const { t, ar } = useS();
  const { u } = useWords();
  const f = useFmt();
  const [tab, setTab] = useState<Tab>('now');
  const [s, by] = useSort<K>('by');
  const rows = d.items.map((i) => {
    const free = freeQty(d, i.id), pace = pace30(d, i.id), cover = cover30(d, i.id), lead = LEAD_DAYS[i.id] ?? 7, way = incoming(d, i.id);
    const st = stateOf(d, i);
    // Order by: the day the runway still covers the delivery time. A stock problem (out, low, runs out before a delivery) is "today"
    // whatever the pace; "Watch" (lasts less than the lead time + 7 days) is this week. The buckets follow the one stock verdict.
    const byDay = isProblem(st) ? 0 : cover === null ? null : Math.max(st === 'watch' ? 1 : 0, cover - lead);
    const target = i.reorderLevel !== null ? i.reorderLevel * 2 : Math.ceil(pace * 30);
    const qty = Math.max(0, Math.ceil((target + Math.ceil(pace * lead) - free - way) / 10) * 10);
    const when: Exclude<Tab, 'all'> = isProblem(st) ? 'now' : st === 'watch' ? 'week' : 'later';
    return { i, free, pace, cover, lead, way, byDay, qty, when, sup: mainSupplier(d, i.id), st, have: onHand(d, i.id) };
  });
  type R = (typeof rows)[number];
  const val = (r: R): number | string | null => {
    switch (s.k) {
      case 'item': return ar ? r.i.nameAr : r.i.name;
      case 'free': return r.free;
      case 'pace': return r.pace;
      case 'cover': return r.cover;
      case 'lead': return r.lead;
      case 'qty': return r.qty;
      case 'supplier': return r.sup?.name ?? null;
      default: return r.byDay;
    }
  };
  const count = (w: Tab) => (w === 'all' ? rows.length : rows.filter((r) => r.when === w).length);
  const shown = rows.filter((r) => tab === 'all' || r.when === tab).sort((a, b) => cmp(val(a), val(b), s.up));
  const now = rows.filter((r) => r.when === 'now' && r.qty > 0);
  const sups = [...new Set(now.map((r) => r.sup?.id ?? ''))].map((id) => ({ id, name: d.suppliers.find((x) => x.id === id)?.name, rows: now.filter((r) => (r.sup?.id ?? '') === id) }));
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const dayOf = (n: number) => (n <= 0 ? t('today') : f.short(new Date(today.getTime() + n * DAY).toISOString()));
  const go2po = () => go('/bx/buy/orders');

  return (
    <div className="bx-page bx-wide xs2i-page">
      <Head go={go} crumbs={[...homeCrumbs(t), { label: t('items') }]} title={t('itemsITitle')} titlePart="bxitems.title" actionsPart="bxitems.actions"
        sub={now.length ? t('itemsISubNow', { n: now.length }) : t('itemsISubNone')}
        actions={<>
          <button type="button" className="bx-btn bx-btn-primary" onClick={go2po}><Icon name="cart" size={16} />{t('makePo')}</button>
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/stock/items')}><Icon name="list" size={16} />{t('allItems')}</button>
        </>} />

      <section className="xs2i-figs" data-part="bxitems.band" aria-label={t('keyFigures')}>
        <Fig label={t('orderToday')} value={count('now')} tone={count('now') ? 'bad' : 'ok'} says={t('orderTodaySays')} onClick={() => setTab('now')} pressed={tab === 'now'} />
        <Fig label={t('orderWeek')} value={count('week')} tone={count('week') ? 'warn' : undefined} says={t('orderWeekSays')} onClick={() => setTab('week')} pressed={tab === 'week'} />
        <Fig label={t('fineForNow')} value={count('later')} says={t('fineSays')} onClick={() => setTab('later')} pressed={tab === 'later'} />
        <Fig label={t('toSpendNow')} value={whole(now.reduce((n, r) => n + r.qty * (COST[r.i.id] ?? 0), 0))} says={t('atLastCost')} />
      </section>

      <div className="xs2i-stack">
        <div className="xs2i-main">
          <div className="bx-seg xs2i-tabs" role="group" aria-label={t('show')} data-part="bxitems.views">
            {(['now', 'week', 'later', 'all'] as Tab[]).map((w) => (
              <button key={w} type="button" aria-pressed={tab === w} className={tab === w ? 'on' : undefined} onClick={() => setTab(w)}>
                {t(w === 'now' ? 'orderToday' : w === 'week' ? 'orderWeek' : w === 'later' ? 'fineForNow' : 'chipAll')} <b>{count(w)}</b>
              </button>
            ))}
          </div>
          <p className="xs2i-legend"><span className="xs2i-rw-key" aria-hidden="true"><i /><em /></span>{t('runwayLegend', { n: SCALE })}</p>
          <div className="bx-panel xs2i-tablebox" data-part="bxitems.table">
            <div className="xs2i-scroll">
              <table className="bx-table xs2i-table">
                <thead>
                  <tr>
                    <SortTh s={s} k="by" by={by} title={t('orderByLong')}>{t('orderBy')}</SortTh>
                    <SortTh s={s} k="item" by={by}>{t('item')}</SortTh>
                    <SortTh s={s} k="cover" by={by} title={t('runwayLong')}>{t('runway')}</SortTh>
                    <SortTh s={s} k="free" by={by} num title={t('freeLong')}>{t('free')}</SortTh>
                    <SortTh s={s} k="pace" by={by} num firstUp={false} title={t('paceLong')}>{t('perDay')}</SortTh>
                    <SortTh s={s} k="lead" by={by} num title={t('leadLong')}>{t('lead')}</SortTh>
                    <SortTh s={s} k="qty" by={by} num firstUp={false} title={t('buyLong')}>{t('buy')}</SortTh>
                    <SortTh s={s} k="supplier" by={by}>{t('supplier')}</SortTh>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => {
                    const c = r.cover === null ? SCALE : Math.min(SCALE, r.cover);
                    const short = r.cover !== null && r.cover < r.lead;
                    return (
                      <tr key={r.i.id} className={r.when === 'now' ? 'xs2i-need xs2i-need-out' : r.when === 'week' ? 'xs2i-need xs2i-need-watch' : undefined}>
                        <td className="xs2i-nowrap"><b>{r.byDay === null ? t('noDate') : dayOf(r.byDay)}</b>{r.st !== 'ok' ? <small className="xs2i-sub"><StateBadge d={d} i={r.i} /></small> : null}</td>
                        <td>
                          <a className="xs2i-name" href={`/bx/stock/items/${r.i.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/stock/items/${r.i.id}`); }}>{ar ? r.i.nameAr : r.i.name}</a>
                          <small className="xs2i-sub">{r.i.sku} · {u(r.i.uom)}</small>
                        </td>
                        <td>
                          <span className={`xs2i-rw${short ? ' xs2i-rw-short' : ''}`} title={coverWords(t, r.cover)}>
                            <span className="xs2i-rw-track" aria-hidden="true">
                              <span className="xs2i-rw-fill" style={{ inlineSize: `${(c / SCALE) * 100}%` }} />
                              <span className="xs2i-rw-lead" style={{ insetInlineStart: `${(Math.min(SCALE, r.lead) / SCALE) * 100}%` }} />
                            </span>
                            <small>{r.cover === null ? t('noSales30') : short ? t('rwShort', { c: coverWords(t, r.cover), n: r.lead - r.cover }) : t('rwOk', { c: coverWords(t, r.cover) })}</small>
                          </span>
                        </td>
                        <td className="bx-num xs2i-nowrap">{r.free}</td>
                        <td className="bx-num xs2i-nowrap">{r.pace ? Math.round(r.pace) : 0}</td>
                        <td className="bx-num xs2i-nowrap">{t('nDaysShort', { n: r.lead })}</td>
                        <td className="bx-num xs2i-nowrap">{r.qty ? <b>{r.qty}</b> : '—'}{r.way ? <small className="xs2i-sub">{t('wayN', { n: r.way })}</small> : null}</td>
                        <td>{r.sup ? <span className="xs2i-clip" title={r.sup.name}>{r.sup.name}</span> : <span className="bx-muted">{t('noSupplier')}</span>}</td>
                      </tr>
                    );
                  })}
                  {shown.length ? null : <tr><td colSpan={8} className="bx-muted">{t('nothingHere')}</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
          <p className="bx-small bx-muted xs2i-note">{t('itemsINote')}</p>
        </div>

        <aside className="bx-panel xs2i-side xs2i-side-wide" data-part="bxitems.side" aria-labelledby="xs2i-i-side">
          <h2 className="bx-h3" id="xs2i-i-side">{t('buyFromWhom')}</h2>
          {sups.length ? <div className="xs2i-sup-grid">{sups.map((g) => (
            <div key={g.id || 'none'} className="xs2i-sup">
              <p className="xs2i-sup-h"><b>{g.name ?? t('noSupplier')}</b><span className="bx-num">{whole(g.rows.reduce((n, r) => n + r.qty * (COST[r.i.id] ?? 0), 0))}</span></p>
              <ul className="xs2i-sup-list">{g.rows.map((r) => <li key={r.i.id}><span>{ar ? r.i.nameAr : r.i.name}</span><span className="bx-num">{r.qty} {u(r.i.uom)}</span></li>)}</ul>
              <button type="button" className="bx-btn bx-btn-primary bx-btn-sm" onClick={go2po}><Icon name="cart" size={14} />{t('makePo')}</button>
            </div>
          ))}</div> : <p className="bx-muted">{t('nothingToday')}</p>}
          <p className="bx-small bx-muted">{t('sampleLead')}</p>
        </aside>
      </div>
    </div>
  );
}
