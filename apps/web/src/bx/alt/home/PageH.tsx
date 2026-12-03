import { useState } from 'react';
import { customerOf, type Data, figures, itemOf, PEOPLE, poTotal, warehouseName } from '../../data';
import { Icon, type IconName } from '../../icons';
import { Bars } from '../../kit/viz';
import { useFmt, whole } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, useW } from '../kit';
import { agesIn, agesOut, ME, type Need, purchasesByMonth, STARTS, useDecide, useNeeds, useStored, useLiveHome } from './common';
import { HW } from './words';

// H: after Zoho Books' home dashboard and Odoo's activities (behaviour only). A "+ New" menu grouped by area; total receivables and
// total payables, each split current / overdue with the overdue by age; a cash flow chart (money in and out by month, and cash at each
// month's end) for 3 or 6 months; Odoo-style activities grouped late / today / coming up, each can be marked done; a feed of what
// happened lately with filters that show their counts; bank and cash accounts; the biggest costs. "Show on Home" hides or shows each
// panel. Saved in this browser under bx.alt.home.h.

type Panel = 'receivables' | 'payables' | 'cashflow' | 'activities' | 'feed' | 'bank' | 'costs';
const PANELS: Panel[] = ['receivables', 'payables', 'cashflow', 'activities', 'feed', 'bank', 'costs'];
const PANEL_NAME: Record<Panel, keyof typeof HW> = { receivables: 'totalReceivables', payables: 'totalPayables', cashflow: 'cashFlow', activities: 'myActivities', feed: 'recentActivity', bank: 'bankCash', costs: 'biggestCosts' };
type Layout = { hidden: Panel[]; months: 3 | 6; done: string[] };
const START: Layout = { hidden: [], months: 6, done: [] };

export function PageH({ d, go, reload }: AltProps) {
  useLiveHome();
  const { t, ar } = useW(HW);
  const tt = useT().t;
  const f = useFmt();
  const [lay, setLay, resetLay] = useStored<Layout>('h', START);
  const [menu, setMenu] = useState<'new' | 'show' | null>(null);
  const needs = useNeeds(d);
  const { msg, decide } = useDecide(reload);
  const set = (patch: Partial<Layout>) => setLay({ ...lay, ...patch });
  const on = (p: Panel) => !lay.hidden.includes(p);
  const groups: { h: keyof typeof HW; keys: (typeof STARTS)[number]['k'][] }[] = [
    { h: 'gSales', keys: ['newSale', 'newCustomer'] }, { h: 'gPurchases', keys: ['newPurchase', 'receive'] },
    { h: 'gStock', keys: ['askStock', 'transfer', 'count', 'newItem'] }, { h: 'gMoney', keys: ['payment', 'vat'] },
  ];

  return (
    <div className="bx-page xh-h">
      <header className="xh-h-head" data-part="bxhome.head">
        <div>
          <h1 className="bx-h1">{tt('hello', { name: ar ? PEOPLE[ME]!.nameAr : PEOPLE[ME]!.name })}</h1>
          <p className="bx-muted">{f.date(new Date().toISOString())} · {needs.length ? t('activitiesLead', { n: needs.filter((n) => !lay.done.includes(n.key)).length }) : tt('needsNone')}</p>
        </div>
        <div className="xh-h-headacts" data-part="bxhome.actions">
          <span className="xh-h-menuwrap">
            <button type="button" className="bx-btn bx-btn-primary" aria-expanded={menu === 'new'} onClick={() => setMenu(menu === 'new' ? null : 'new')}><Icon name="plus" size={16} />{t('new')}</button>
            {menu === 'new' ? (
              <div className="xh-h-menu" role="group" aria-label={t('new')}>
                {groups.map((g) => (
                  <div key={g.h}>
                    <p className="bx-kicker">{t(g.h)}</p>
                    {g.keys.map((k) => { const s = STARTS.find((x) => x.k === k)!; return <button key={k} type="button" className="xh-h-menuitem" onClick={() => { setMenu(null); go(s.to); }}>{t(k)}</button>; })}
                  </div>
                ))}
              </div>
            ) : null}
          </span>
          <span className="xh-h-menuwrap">
            <button type="button" className="bx-btn" aria-expanded={menu === 'show'} onClick={() => setMenu(menu === 'show' ? null : 'show')}><Icon name="grid" size={16} />{t('showOnHome')}</button>
            {menu === 'show' ? (
              <div className="xh-h-menu xh-h-menu-end" role="group" aria-label={t('showOnHome')}>
                {PANELS.map((p) => <label key={p} className="xh-f-check"><input type="checkbox" checked={on(p)} onChange={() => set({ hidden: on(p) ? [...lay.hidden, p] : lay.hidden.filter((x) => x !== p) })} />{t(PANEL_NAME[p])}</label>)}
                <button type="button" className="bx-btn bx-btn-ghost xh-small-btn" onClick={() => { resetLay(); setMenu(null); }}>{t('resetLayout')}</button>
              </div>
            ) : null}
          </span>
        </div>
      </header>
      {msg ? <p className={msg.ok ? 'bx-note bx-note-ok' : 'bx-note bx-note-bad'} role="status">{msg.text}</p> : null}

      {on('receivables') || on('payables') ? (
        <div className="xh-h-two" data-part="bxhome.kpis">
          {on('receivables') ? <Owed title={t('totalReceivables')} ages={agesIn()} to="/bx/reports/aged" newLabel={t('newSale')} newTo="/bx/sales/orders/new" go={go} /> : null}
          {on('payables') ? <Owed title={t('totalPayables')} ages={agesOut()} to="/bx/buy/bills" newLabel={t('newPurchase')} newTo="/bx/soon/newPurchaseOrder" go={go} /> : null}
        </div>
      ) : null}

      {on('cashflow') ? <CashFlow d={d} months={lay.months} onMonths={(m) => set({ months: m })} go={go} /> : null}

      {on('activities') || on('feed') ? (
        <div className="xh-h-two">
          {on('activities') ? <Activities needs={needs} done={lay.done} onDone={(done) => set({ done })} go={go} decide={decide} /> : null}
          {on('feed') ? <Feed d={d} go={go} /> : null}
        </div>
      ) : null}

      {on('bank') || on('costs') ? (
        <div className="xh-h-two">
          {on('bank') ? <Accounts d={d} kind="bank" go={go} /> : null}
          {on('costs') ? <Accounts d={d} kind="costs" go={go} /> : null}
        </div>
      ) : null}
      {PANELS.every((p) => !on(p)) ? <p className="bx-muted">{t('allHidden')}</p> : null}
    </div>
  );
}

/** Zoho Books-style total receivables / payables: the total, one bar of current against overdue, and the overdue by age. */
function Owed({ title, ages, to, newLabel, newTo, go }: { title: string; ages: number[]; to: string; newLabel: string; newTo: string; go: AltProps['go'] }) {
  const { t } = useW(HW);
  const total = ages.reduce((s, v) => s + v, 0);
  const cur = ages[0] ?? 0;
  const over = total - cur;
  const cols: (keyof typeof HW)[] = ['age1', 'age2', 'age3', 'age4'];
  return (
    <section className="xh-h-card" aria-label={title}>
      <header className="xh-h-cardhead">
        <h2 className="bx-h2">{title}</h2>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(newTo)}><Icon name="plus" size={14} />{newLabel}</button>
      </header>
      <p className="xh-h-total"><span className="bx-small bx-muted">{t('totalUnpaid')}</span><b>{whole(total)}</b></p>
      <div className="xh-h-split" role="img" aria-label={t('splitLabel', { cur: whole(cur), over: whole(over) })}>
        <span className="xh-h-split-cur" style={{ inlineSize: `${total ? (cur / total) * 100 : 100}%` }} />
        <span className="xh-h-split-over" style={{ inlineSize: `${total ? (over / total) * 100 : 0}%` }} />
      </div>
      <dl className="xh-h-ages">
        <div className="xh-h-age-cur"><dt>{t('ageCurrent')}</dt><dd className="bx-num">{whole(cur)}</dd></div>
        <div className={over ? 'xh-h-age-over' : undefined}><dt>{over ? `▼ ${t('overdueWord')}` : `✓ ${t('nothingOverdue')}`}</dt><dd className="bx-num">{whole(over)}</dd></div>
      </dl>
      <div className="xh-scroll">
        <table className="bx-table xh-h-agetable">
          <caption className="bx-sr">{t('overdueByAge')}</caption>
          <thead><tr>{cols.map((c) => <th key={c} scope="col" className="bx-num">{t(c)}</th>)}</tr></thead>
          <tbody><tr>{cols.map((c, i) => { const v = ages[i + 1] ?? 0; return <td key={c} className={`bx-num${v ? ' xh-bad-t' : ' bx-muted'}`}>{v ? whole(v) : '—'}</td>; })}</tr></tbody>
        </table>
      </div>
      <button type="button" className="bx-btn bx-btn-ghost xh-small-btn" onClick={() => go(to)}>{t('seeDetail')}</button>
    </section>
  );
}

/** Zoho Books-style cash flow: money in and out per month, and cash at each month's end worked back from today's cash. */
function CashFlow({ d, months, onMonths, go }: Pick<AltProps, 'd' | 'go'> & { months: 3 | 6; onMonths: (m: 3 | 6) => void }) {
  const { t } = useW(HW);
  const f = useFmt();
  const fig = figures(d);
  const buys = purchasesByMonth(d);
  const all = d.months.map((m, i) => ({ month: m.month, inn: m.sales, out: buys[i] ?? 0 }));
  // Cash at each month's end, worked back from today's cash.
  const ends: number[] = [];
  let run = fig.cash;
  for (let i = all.length - 1; i >= 0; i--) { ends[i] = run; run -= (all[i]!.inn - all[i]!.out); }
  const from = Math.max(0, all.length - months);
  const rows = all.slice(from);
  const endRows = ends.slice(from);
  const start = (endRows[0] ?? 0) - ((rows[0]?.inn ?? 0) - (rows[0]?.out ?? 0));
  const inSum = rows.reduce((s, r) => s + r.inn, 0);
  const outSum = rows.reduce((s, r) => s + r.out, 0);
  const end = endRows[endRows.length - 1] ?? 0;
  return (
    <section className="xh-h-card xh-h-cash" aria-labelledby="xh-h-cash-h" data-part="bxhome.insights">
      <header className="xh-h-cardhead">
        <h2 id="xh-h-cash-h" className="bx-h2">{t('cashFlow')}</h2>
        <span className="bx-seg" role="group" aria-label={t('period')}>
          <button type="button" aria-pressed={months === 3} onClick={() => onMonths(3)}>{t('last3')}</button>
          <button type="button" aria-pressed={months === 6} onClick={() => onMonths(6)}>{t('last6')}</button>
        </span>
      </header>
      <div className="xh-h-cashgrid">
        <div>
          <Bars labels={rows.map((r) => f.month(r.month))} height={170} series={[{ name: t('incoming'), values: rows.map((r) => r.inn), tone: 'a' }, { name: t('outgoing'), values: rows.map((r) => r.out), tone: 'b' }]} />
          <div className="xh-scroll">
            <table className="bx-table xh-h-ends">
              <caption className="bx-sr">{t('cashAtEnd')}</caption>
              <thead><tr><th scope="col">{t('month')}</th>{rows.map((r) => <th key={r.month} scope="col" className="bx-num">{f.month(r.month)}</th>)}</tr></thead>
              <tbody><tr><th scope="row">{t('cashAtEnd')}</th>{endRows.map((v, i) => { const prev = i ? endRows[i - 1]! : start; const up = v >= prev; const ok = up && v >= 0; return <td key={rows[i]!.month} className={`bx-num ${ok ? 'xh-good-t' : 'xh-bad-t'}`}>{v < 0 ? '!' : up ? '▲' : '▼'} {whole(v)}</td>; })}</tr></tbody>
            </table>
          </div>
        </div>
        <dl className="xh-h-cashsum">
          <div><dt>{t('cashAtStart')}</dt><dd className="bx-num">{whole(start)}</dd></div>
          <div className="xh-good-t"><dt>+ {t('incoming')}</dt><dd className="bx-num">{whole(inSum)}</dd></div>
          <div className="xh-bad-t"><dt>− {t('outgoing')}</dt><dd className="bx-num">{whole(outSum)}</dd></div>
          <div className="xh-h-cashend"><dt>= {t('cashAtEndNow')}</dt><dd className="bx-num">{whole(end)}</dd></div>
          <p className="bx-small bx-muted">{t('cashNote')}</p>
          <button type="button" className="bx-btn bx-btn-ghost xh-small-btn" onClick={() => go('/bx/money/bank')}>{t('seeBank')}</button>
        </dl>
      </div>
    </section>
  );
}

/** Odoo-style activities: grouped late / today / coming up; each can be marked done (only on this list; the record is not changed). */
function Activities({ needs, done, onDone, go, decide }: { needs: Need[]; done: string[]; onDone: (d: string[]) => void; go: AltProps['go']; decide: (id: string, n: string, a: 'approve' | 'reject') => Promise<void> }) {
  const { t } = useW(HW);
  const tt = useT().t;
  const [showDone, setShowDone] = useState(false);
  const icon: Record<Need['kind'], IconName> = { request: 'box', late: 'alert', bill: 'file', low: 'box', vat: 'book' };
  const open = needs.filter((n) => showDone || !done.includes(n.key));
  const groups: { k: 'late' | 'today' | 'soon'; h: keyof typeof HW; items: Need[] }[] = [
    { k: 'late', h: 'grpLate', items: open.filter((n) => n.days < 0 || n.kind === 'low') },
    { k: 'today', h: 'grpToday', items: open.filter((n) => n.days === 0 && n.kind !== 'low') },
    { k: 'soon', h: 'grpSoon', items: open.filter((n) => n.days > 0) },
  ];
  const doneN = needs.filter((n) => done.includes(n.key)).length;
  return (
    <section className="xh-h-card" aria-labelledby="xh-h-act-h" data-part="bxhome.needs">
      <header className="xh-h-cardhead">
        <h2 id="xh-h-act-h" className="bx-h2">{t('myActivities')}</h2>
        {doneN ? <button type="button" className="bx-btn bx-btn-ghost" aria-pressed={showDone} onClick={() => setShowDone(!showDone)}>{showDone ? t('hideDone') : t('showDone', { n: doneN })}</button> : null}
      </header>
      {groups.map((g) => (g.items.length ? (
        <div key={g.k} className={`xh-h-grp xh-h-grp-${g.k}`}>
          <h3 className="bx-h3">{g.k === 'late' ? '▼ ' : g.k === 'today' ? '● ' : '○ '}{t(g.h)} <span className="bx-count">{g.items.length}</span></h3>
          <ul className="xh-h-acts">
            {g.items.map((n) => {
              const isDone = done.includes(n.key);
              return (
                <li key={n.key} className={isDone ? 'xh-h-done' : undefined}>
                  <span className="xh-h-acticon"><Icon name={icon[n.kind]} size={16} /></span>
                  <span className="xh-g-needtext">
                    <a href={n.to} onClick={(e) => { e.preventDefault(); go(n.to); }}>{n.title}</a>
                    <small className="bx-muted">{n.meta}{n.days < 0 ? ` · ${t('daysLate', { n: -n.days })}` : n.days > 0 ? ` · ${t('inDays', { n: n.days })}` : ''}{isDone ? ` · ✓ ${t('markedDone')}` : ''}</small>
                  </span>
                  <span className="xh-rem-acts">
                    {n.kind === 'request' && !n.mine && !isDone ? (
                      <>
                        <button type="button" className="bx-btn bx-btn-yes" onClick={() => void decide(n.reqId!, n.reqNo!, 'approve')}><Icon name="check" size={14} />{tt('approve')}</button>
                        <button type="button" className="bx-btn bx-btn-no" onClick={() => void decide(n.reqId!, n.reqNo!, 'reject')}><Icon name="x" size={14} />{tt('reject')}</button>
                      </>
                    ) : n.kind !== 'request' ? (
                      <button type="button" className="bx-btn bx-btn-ghost" aria-pressed={isDone} onClick={() => onDone(isDone ? done.filter((x) => x !== n.key) : [...done, n.key])}>{isDone ? t('undo') : t('markDone')}</button>
                    ) : n.mine ? <span className="bx-small bx-muted">{tt('ownRequest')}</span> : null}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null))}
      {open.length ? <p className="bx-small bx-muted">{t('markDoneNote')}</p> : <p className="bx-muted">{tt('needsNone')}</p>}
    </section>
  );
}

type FeedKind = 'sales' | 'purchases' | 'stock';
type Event = { key: string; kind: FeedKind; at: string; icon: IconName; text: string; meta: string; to: string };
/** What happened lately (Odoo-style feed), newest first, with a filter per kind that shows its count. */
function Feed({ d, go }: Pick<AltProps, 'd' | 'go'>) {
  const { t, ar } = useW(HW);
  const f = useFmt();
  const [kind, setKind] = useState<FeedKind | 'all'>('all');
  const [n, setN] = useState(8);
  const who = (id: string | undefined) => { const p = id ? PEOPLE[id] : undefined; return p ? (ar ? p.nameAr : p.name) : t('someone'); };
  const itemName = (id: string) => (ar ? itemOf(d, id)?.nameAr : itemOf(d, id)?.name) ?? id;
  const sup = (id: string) => d.suppliers.find((s) => s.id === id)?.name ?? id;
  const ev: Event[] = [];
  for (const o of d.orders) ev.push({ key: `o${o.id}`, kind: 'sales', at: o.createdAt, icon: 'sales', text: t(o.status === 'cancelled' ? 'evOrderCancelled' : 'evOrder', { n: o.number, name: customerOf(d, o.customerId)?.name ?? o.customerId }), meta: `${whole(o.totalMinor)} · ${who(o.createdBy)}`, to: `/bx/sales/orders/${o.id}` });
  for (const r of d.reqs) ev.push({ key: `r${r.id}`, kind: 'stock', at: r.createdAt, icon: 'box', text: t('evRequest', { n: r.number }), meta: `${who(r.requesterId)} · ${warehouseName(d, r.warehouseId)}`, to: `/bx/stock/requests/${r.id}` });
  for (const p of d.pos) {
    ev.push({ key: `p${p.id}`, kind: 'purchases', at: p.createdAt, icon: 'cart', text: t('evPo', { n: p.number, name: sup(p.supplierId) }), meta: whole(poTotal(p)), to: `/bx/buy/orders/${p.id}` });
    if (p.receivedAt) ev.push({ key: `pr${p.id}`, kind: 'purchases', at: p.receivedAt, icon: 'truck', text: t('evReceived', { n: p.number }), meta: p.warehouseId ? warehouseName(d, p.warehouseId) : '', to: `/bx/buy/orders/${p.id}` });
  }
  for (const m of d.ledger) ev.push({ key: `m${m.id}`, kind: 'stock', at: m.postedAt, icon: 'box', text: t(m.qty < 0 ? 'evOut' : 'evIn', { qty: Math.abs(m.qty), item: itemName(m.itemId) }), meta: warehouseName(d, m.warehouseId), to: `/bx/stock/items/${m.itemId}` });
  for (const x of d.transfers) ev.push({ key: `t${x.id}`, kind: 'stock', at: x.createdAt, icon: 'truck', text: t('evTransfer', { n: x.number, from: warehouseName(d, x.fromWarehouseId), to: warehouseName(d, x.toWarehouseId) }), meta: who(x.requesterId), to: `/bx/stock/transfers/${x.id}` });
  for (const c of d.counts) ev.push({ key: `c${c.id}`, kind: 'stock', at: c.createdAt, icon: 'list', text: t('evCount', { n: c.number, item: itemName(c.itemId) }), meta: `${c.delta > 0 ? '+' : ''}${c.delta} · ${who(c.requesterId)}`, to: `/bx/stock/counts/${c.id}` });
  ev.sort((a, b) => b.at.localeCompare(a.at));
  const recent = ev.filter((e) => Date.now() - new Date(e.at).getTime() < 30 * 86_400_000);
  const count = (k: FeedKind) => recent.filter((e) => e.kind === k).length;
  const list = recent.filter((e) => kind === 'all' || e.kind === kind);
  const kinds: (FeedKind | 'all')[] = ['all', 'sales', 'purchases', 'stock'];
  return (
    <section className="xh-h-card" aria-labelledby="xh-h-feed-h">
      <header className="xh-h-cardhead"><h2 id="xh-h-feed-h" className="bx-h2">{t('recentActivity')}</h2><span className="bx-small bx-muted">{t('last30')}</span></header>
      <div className="xh-h-filters" role="group" aria-label={t('show')} data-part="bxhome.cues">
        {kinds.map((k) => <button key={k} type="button" className="bx-chip" aria-pressed={kind === k} onClick={() => { setKind(k); setN(8); }}>{t(k === 'all' ? 'fAll' : k === 'sales' ? 'gSales' : k === 'purchases' ? 'gPurchases' : 'gStock')} <b>{k === 'all' ? recent.length : count(k)}</b></button>)}
      </div>
      <ol className="xh-h-feed">
        {list.slice(0, n).map((e) => (
          <li key={e.key}>
            <span className="xh-h-acticon"><Icon name={e.icon} size={16} /></span>
            <span className="xh-g-needtext"><a href={e.to} onClick={(ev2) => { ev2.preventDefault(); go(e.to); }}>{e.text}</a><small className="bx-muted">{e.meta}</small></span>
            <time className="bx-small bx-muted" dateTime={e.at}>{f.short(e.at)}</time>
          </li>
        ))}
      </ol>
      {list.length === 0 ? <p className="bx-muted">{t('noData')}</p> : null}
      {list.length > n ? <button type="button" className="bx-btn bx-btn-ghost xh-small-btn" onClick={() => setN(n + 8)}>{t('showMore', { n: list.length - n })}</button> : null}
    </section>
  );
}

/** Zoho Books-style bank and cash accounts, or the biggest costs (from the books). */
function Accounts({ d, kind, go }: Pick<AltProps, 'd' | 'go'> & { kind: 'bank' | 'costs' }) {
  const { t, ar } = useW(HW);
  const rows = d.tbAll
    .filter((r) => r.isLeaf && (kind === 'bank' ? r.kind === 'asset' && r.code.startsWith('11') : r.kind === 'expense'))
    .map((r) => ({ id: r.accountId, name: (ar ? r.nameAr ?? r.name : r.name), code: r.code, v: r.closingMinor }))
    .filter((r) => r.v !== 0)
    .sort((a, b) => b.v - a.v)
    .slice(0, 6);
  const total = rows.reduce((s, r) => s + r.v, 0);
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.v)));
  return (
    <section className="xh-h-card" aria-labelledby={`xh-h-${kind}-h`}>
      <header className="xh-h-cardhead"><h2 id={`xh-h-${kind}-h`} className="bx-h2">{t(kind === 'bank' ? 'bankCash' : 'biggestCosts')}</h2><b className="bx-num">{whole(total)}</b></header>
      {rows.length ? (
        <ul className="xh-h-accts">
          {rows.map((r) => (
            <li key={r.id}>
              <a href={`/bx/acc/accounts/${r.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/acc/accounts/${r.id}`); }}><span className="bx-muted bx-small">{r.code}</span> {r.name}</a>
              <span className="xh-h-acctbar" aria-hidden="true"><i style={{ inlineSize: `${(Math.abs(r.v) / max) * 100}%` }} className={kind === 'costs' ? 'xh-h-acctbar-cost' : undefined} /></span>
              <span className={`bx-num${r.v < 0 ? ' xh-bad-t' : ''}`}>{r.v < 0 ? '▼ ' : ''}{whole(r.v)}</span>
            </li>
          ))}
        </ul>
      ) : <p className="bx-muted">{t('noData')}</p>}
      <p className="bx-small bx-muted">{t(kind === 'bank' ? 'bankNote' : 'costsNote')}</p>
    </section>
  );
}
