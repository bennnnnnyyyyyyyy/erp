import { useMemo, useState } from 'react';
import { DateInput } from '../components/DateInput';
import { useLabChoice } from '../lib/labChoice';
import { act, CUSTOMER_FACTS, type Data, errText, itemOf, type Order, SAMPLE, type Status, useData, warehouseName } from './data';
import { orderMoney, useLiveBasics } from './live/actions';
import { custFacts, useLiveSales } from './live/sales';
import { Icon } from './icons';
import { type Go, money, useFmt, whole } from './Shell';
import { Crumbs, customerName, MoreNote, StatusBadge, StepBar, STATUS_KEY } from './ui';

/** The order's total with VAT: the sample's 14% in the sample build; the company's own VAT basis on real data (bx/live/actions.tsx). */
const withVat = (o: Order) => orderMoney(o).gross;
import { type Key, useT } from './words';

// Sales orders, the list (bx screen 2; after Dynamics 365's list pages: behaviour only). Three versions for the Design Lab:
//   A  The Dynamics list: command bar, view picker as the title, a folding filter pane, sortable columns, a totals row, and a side
//      panel with the selected order's facts.
//   B  List beside the order: a compact list on one side, the selected order's lines, totals and next step on the other.
//   C  Grouped by status: count chips across the top, then folding groups per status with their own totals.
const VERSIONS = ['A', 'B', 'C'] as const;
type View = 'all' | 'open' | 'waiting' | 'ready' | 'delivered' | 'cancelled';
const VIEW_STATUS: Record<View, Status | null> = { all: null, open: 'open', waiting: 'stock_requested', ready: 'approved', delivered: 'delivered', cancelled: 'cancelled' };
const VIEW_KEY: Record<View, Key> = { all: 'vAll', open: 'vOpen', waiting: 'vWaiting', ready: 'vReady', delivered: 'vDelivered', cancelled: 'vCancelled' };
type Col = 'number' | 'customer' | 'warehouse' | 'date' | 'status' | 'total';
/** Ben (1 Dec 2026), on B: "waiting, open and ready should pop up more": the orders that still need someone stand out. */
const ACTIVE: Status[] = ['open', 'stock_requested', 'approved'];

export function SalesOrders({ go }: { go: Go }) {
  const { t } = useT();
  const { d, err, reload } = useData();
  useLiveBasics();
  useLiveSales();
  if (!d) return <div className="bx-page"><p className="bx-muted">{err ? t('failed', { why: err }) : t('loading')}</p></div>;
  return <List d={d} go={go} reload={reload} />;
}

function List({ d, go, reload }: { d: Data; go: Go; reload: () => void }) {
  const { t, ar } = useT();
  const f = useFmt();
  const version = useLabChoice('bxorders', VERSIONS, 'B');
  const part = (id: string) => ({ 'data-part': `bxorders.${id}` });
  const startView = (new URLSearchParams(location.search).get('view') as View | null) ?? 'all';
  const [view, setView] = useState<View>(VIEW_STATUS[startView] !== undefined ? startView : 'all');
  const [q, setQ] = useState('');
  const [pane, setPane] = useState(true);
  const [fCust, setFCust] = useState('');
  const [fWh, setFWh] = useState('');
  const [fFrom, setFFrom] = useState('');
  const [sort, setSort] = useState<{ col: Col; asc: boolean }>({ col: 'date', asc: false });
  const [sel, setSel] = useState<string | null>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [closed, setClosed] = useState<Status[]>([]);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const st = VIEW_STATUS[view];
    const list = d.orders.filter((o) => (!st || o.status === st) && (!fCust || o.customerId === fCust) && (!fWh || o.warehouseId === fWh) && (!fFrom || o.createdAt.slice(0, 10) >= fFrom)
      && (!s || o.number.toLowerCase().includes(s) || customerName(d, o.customerId).toLowerCase().includes(s)));
    const key = (o: Order): string | number => (sort.col === 'number' ? o.number : sort.col === 'customer' ? customerName(d, o.customerId) : sort.col === 'warehouse' ? warehouseName(d, o.warehouseId)
      : sort.col === 'status' ? o.status : sort.col === 'total' ? withVat(o) : o.createdAt);
    return [...list].sort((a, b) => { const x = key(a); const y = key(b); return (x < y ? -1 : x > y ? 1 : 0) * (sort.asc ? 1 : -1); });
  }, [d, view, q, fCust, fWh, fFrom, sort]);
  const picked = rows.find((o) => o.id === sel) ?? (version === 'B' ? rows[0] : undefined) ?? null;
  const total = rows.reduce((s, o) => s + withVat(o), 0);
  const counts = (st: Status | null) => d.orders.filter((o) => !st || o.status === st).length;
  const open = (o: Order) => go(`/bx/sales/orders/${o.id}`);
  const run = async (f: () => Promise<unknown>, ok: string) => { try { await f(); setMsg({ ok: true, text: ok }); } catch (e) { setMsg({ ok: false, text: t('failed', { why: errText(e) }) }); } reload(); };
  const live = picked && !picked.past ? picked : null;

  const sortHead = (col: Col, label: Key, num = false) => (
    <th scope="col" className={num ? 'bx-num' : undefined} aria-sort={sort.col === col ? (sort.asc ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="bx-th-btn" onClick={() => setSort({ col, asc: sort.col === col ? !sort.asc : col !== 'date' && col !== 'total' })} aria-label={t('sortBy', { col: t(label) })}>
        {t(label)}{sort.col === col ? <span aria-hidden="true">{sort.asc ? ' ▲' : ' ▼'}</span> : null}
      </button>
    </th>
  );
  const cmd = (
    <div className="bx-cmd" role="toolbar" aria-label={t('more')} {...part('actions')}>
      <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders/new')}><Icon name="plus" size={16} />{t('new')}</button>
      <button type="button" className="bx-btn bx-btn-ghost" disabled={!live || live.status !== 'open'} onClick={() => live && void run(() => act.requestStock(live.id), t('doneRequested', { n: live.number }))}><Icon name="box" size={16} />{t('requestStock')}</button>
      <button type="button" className="bx-btn bx-btn-ghost" disabled={!live || live.status !== 'open'} onClick={() => live && void run(() => act.cancel(live.id), t('doneCancelled'))}><Icon name="x" size={16} />{t('cancelOrder')}</button>
      <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
      <button type="button" className="bx-btn bx-btn-ghost"><Icon name="download" size={16} />{t('export')}</button>
      <span className="bx-cmd-gap" />
      <label className="bx-search bx-search-in">
        <Icon name="search" size={16} />
        <input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={t('searchList')} aria-label={t('searchList')} />
      </label>
      {version === 'A' ? <button type="button" className="bx-btn bx-btn-ghost" aria-pressed={pane} onClick={() => setPane(!pane)}><Icon name="filter" size={16} />{pane ? t('hideFilters') : t('showFilters')}</button> : null}
    </div>
  );
  const head = (
    <header className="bx-list-head" {...part('title')}>
      <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('salesOrders') }]} />
      <div className="bx-list-title">
        <h1 className="bx-h1">{t('salesOrders')}</h1>
        <MoreNote d={d} />
        <label className="bx-viewpick">
          <span className="bx-sr">{t('view')}</span>
          <select value={view} onChange={(e) => setView(e.target.value as View)}>
            {(Object.keys(VIEW_KEY) as View[]).map((v) => <option key={v} value={v}>{t(VIEW_KEY[v])} ({counts(VIEW_STATUS[v])})</option>)}
          </select>
        </label>
      </div>
    </header>
  );
  const note = msg ? <p className={msg.ok ? 'bx-note bx-note-ok' : 'bx-note bx-note-bad'} role="status">{msg.text}</p> : null;

  const facts = (o: Order) => {
    const c = SAMPLE ? CUSTOMER_FACTS[o.customerId] : custFacts(o.customerId);
    return (
      <>
        <header className="bx-fact-head">
          <div><p className="bx-kicker">{t('salesOrder')}</p><h2 className="bx-h2">{o.number}</h2></div>
          <StatusBadge s={o.status} />
        </header>
        <dl className="bx-facts">
          <div><dt>{t('customer')}</dt><dd>{customerName(d, o.customerId)}</dd></div>
          <div><dt>{t('orderDate')}</dt><dd>{f.date(o.createdAt)}</dd></div>
          <div><dt>{t('warehouse')}</dt><dd>{warehouseName(d, o.warehouseId)}</dd></div>
          <div><dt>{t('totalWithVat')}</dt><dd className="bx-num">{money(withVat(o))}</dd></div>
        </dl>
        {c ? (
          <>
            <h3 className="bx-h3">{t('customerFacts')}</h3>
            <dl className="bx-facts">
              <div><dt>{t('balance')}</dt><dd className="bx-num">{whole(c.balanceMinor)}</dd></div>
              {SAMPLE ? <div><dt>{t('creditLimit')}</dt><dd className="bx-num">{whole(c.limitMinor)}</dd></div> : null}
              {c.overdueMinor ? <div><dt>{t('owedToYou')}</dt><dd className="bx-num bx-bad">{t('overdue', { amount: whole(c.overdueMinor) })}</dd></div> : null}
            </dl>
          </>
        ) : null}
        <h3 className="bx-h3">{t('orderLines')}</h3>
        <ul className="bx-fact-lines">
          {o.lines.map((l, i) => <li key={`${l.itemId}${i}`}><span>{ar ? itemOf(d, l.itemId)?.nameAr : itemOf(d, l.itemId)?.name}</span><span className="bx-num">{l.qty} × {money(l.unitPriceMinor)}</span></li>)}
        </ul>
        <button type="button" className="bx-btn bx-btn-primary bx-fact-open" onClick={() => open(o)}>{t('open')} {o.number}</button>
      </>
    );
  };

  let body;
  if (version === 'B') {
    body = (
      <div className="bx-twopane">
        <ul className="bx-rowlist" aria-label={t('salesOrders')} {...part('table')}>
          {rows.map((o) => (
            <li key={o.id}>
              <button type="button" className={`${o.id === picked?.id ? 'on ' : ''}bx-row-${ACTIVE.includes(o.status) ? `act bx-row-${o.status}` : 'quiet'}`} aria-current={o.id === picked?.id ? 'true' : undefined} onClick={() => setSel(o.id)}>
                <span className="bx-row-top"><b>{o.number}</b><span className="bx-num">{money(withVat(o))}</span></span>
                <span className="bx-row-mid">{customerName(d, o.customerId)}</span>
                <span className="bx-row-low"><span className="bx-muted">{f.short(o.createdAt)}</span><StatusBadge s={o.status} strong={ACTIVE.includes(o.status)} /></span>
              </button>
            </li>
          ))}
        </ul>
        <section className="bx-panel bx-preview" {...part('side')}>
          {picked ? (
            <>
              <header className="bx-panel-head">
                <div><p className="bx-kicker">{customerName(d, picked.customerId)}</p><h2 className="bx-h2">{picked.number}</h2></div>
                <span className="bx-row-gap"><StatusBadge s={picked.status} /><button type="button" className="bx-btn" onClick={() => open(picked)}>{t('open')}</button></span>
              </header>
              <div className="bx-preview-body">
                <StepBar s={picked.status} />
                <table className="bx-table">
                  <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col" className="bx-num">{t('unitPrice')}</th><th scope="col" className="bx-num">{t('lineTotal')}</th></tr></thead>
                  <tbody>{picked.lines.map((l, i) => <tr key={`${l.itemId}${i}`}><td>{ar ? itemOf(d, l.itemId)?.nameAr : itemOf(d, l.itemId)?.name}</td><td className="bx-num">{l.qty}</td><td className="bx-num">{money(l.unitPriceMinor)}</td><td className="bx-num">{money(l.qty * l.unitPriceMinor)}</td></tr>)}</tbody>
                </table>
                <dl className="bx-totals"><div><dt>{t('subtotal')}</dt><dd>{money(orderMoney(picked).net)}</dd></div><div><dt>{t('vatAmount')}</dt><dd>{money(orderMoney(picked).vat)}</dd></div><div className="bx-totals-big"><dt>{t('totalWithVat')}</dt><dd>{money(withVat(picked))}</dd></div></dl>
              </div>
            </>
          ) : <p className="bx-empty">{t('pickRow')}</p>}
        </section>
      </div>
    );
  } else if (version === 'C') {
    const groups: Status[] = ['open', 'stock_requested', 'approved', 'delivered', 'cancelled'];
    body = (
      <>
        <div className="bx-chips" role="group" aria-label={t('groupBy')} {...part('views')}>
          {groups.map((g) => {
            const list = d.orders.filter((o) => o.status === g);
            return <button key={g} type="button" className="bx-chip" onClick={() => setClosed(closed.includes(g) ? closed.filter((x) => x !== g) : [...closed, g])} aria-pressed={!closed.includes(g)}><StatusBadge s={g} /><b>{list.length}</b><span className="bx-muted">{whole(list.reduce((s, o) => s + withVat(o), 0))}</span></button>;
          })}
        </div>
        <div className="bx-panel" {...part('table')}>
          {groups.map((g) => {
            const list = rows.filter((o) => o.status === g);
            if (!list.length) return null;
            const isOpen = !closed.includes(g);
            return (
              <section key={g} className="bx-group">
                <button type="button" className="bx-group-head" aria-expanded={isOpen} onClick={() => setClosed(isOpen ? [...closed, g] : closed.filter((x) => x !== g))}>
                  <Icon name="chevDown" size={14} className={isOpen ? undefined : 'bx-rot-start'} /><b>{t(STATUS_KEY[g])}</b><span className="bx-muted">{list.length === 1 ? t('ordersInOne', { amount: whole(withVat(list[0]!)) }) : t('ordersIn', { n: list.length, amount: whole(list.reduce((s, o) => s + withVat(o), 0)) })}</span>
                </button>
                {isOpen ? (
                  <table className="bx-table bx-table-rows">
                    <tbody>{list.map((o) => <tr key={o.id} tabIndex={0} onClick={() => open(o)} onKeyDown={(e) => { if (e.key === 'Enter') open(o); }}><td><a href={`/bx/sales/orders/${o.id}`} onClick={(e) => { e.preventDefault(); open(o); }}>{o.number}</a></td><td>{customerName(d, o.customerId)}</td><td className="bx-muted">{f.date(o.createdAt)}</td><td className="bx-muted">{o.lines.length === 1 ? t('linesOne') : t('linesCount', { n: o.lines.length })}</td><td className="bx-num">{money(withVat(o))}</td></tr>)}</tbody>
                  </table>
                ) : null}
              </section>
            );
          })}
          {!rows.length ? <p className="bx-empty">{t('noRows')}</p> : null}
        </div>
      </>
    );
  } else {
    body = (
      <div className={`bx-listgrid${pane ? ' with-pane' : ''}${picked ? ' with-side' : ''}`}>
        {pane ? (
          <aside className="bx-panel bx-filters" aria-label={t('filters')} {...part('filters')}>
            <header className="bx-panel-head"><h2 className="bx-h3">{t('filters')}</h2><button type="button" className="bx-link" onClick={() => { setFCust(''); setFWh(''); setFFrom(''); setView('all'); setQ(''); }}>{t('clearFilters')}</button></header>
            <div className="bx-filter-body">
              <label className="bx-f"><span>{t('status')}</span><select value={view} onChange={(e) => setView(e.target.value as View)}>{(Object.keys(VIEW_KEY) as View[]).map((v) => <option key={v} value={v}>{v === 'all' ? t('allStatuses') : t(VIEW_KEY[v])}</option>)}</select></label>
              <label className="bx-f"><span>{t('customer')}</span><select value={fCust} onChange={(e) => setFCust(e.target.value)}><option value="">{t('allCustomers')}</option>{d.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
              <label className="bx-f"><span>{t('warehouse')}</span><select value={fWh} onChange={(e) => setFWh(e.target.value)}><option value="">{t('allWarehouses')}</option>{d.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
              <label className="bx-f"><span>{t('dateFrom')}</span><DateInput value={fFrom} onChange={(e) => setFFrom(e.target.value)} /></label>
            </div>
          </aside>
        ) : null}
        <div className="bx-panel bx-tablewrap" {...part('table')}>
          <table className="bx-table bx-table-rows">
            <thead>
              <tr>
                <th scope="col" className="bx-check"><input type="checkbox" aria-label={t('selected', { n: rows.length })} checked={checked.length > 0 && checked.length === rows.length} onChange={(e) => setChecked(e.target.checked ? rows.map((o) => o.id) : [])} /></th>
                {sortHead('number', 'number')}{sortHead('customer', 'customer')}{sortHead('warehouse', 'warehouse')}{sortHead('date', 'orderDate')}{sortHead('status', 'status')}{sortHead('total', 'total', true)}
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id} className={o.id === picked?.id ? 'sel' : undefined} onClick={() => setSel(o.id)}>
                  <td className="bx-check"><input type="checkbox" aria-label={o.number} checked={checked.includes(o.id)} onClick={(e) => e.stopPropagation()} onChange={() => setChecked(checked.includes(o.id) ? checked.filter((x) => x !== o.id) : [...checked, o.id])} /></td>
                  <td><a href={`/bx/sales/orders/${o.id}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); open(o); }}>{o.number}</a></td>
                  <td>{customerName(d, o.customerId)}</td>
                  <td className="bx-muted">{warehouseName(d, o.warehouseId)}</td>
                  <td>{f.date(o.createdAt)}</td>
                  <td><StatusBadge s={o.status} /></td>
                  <td className="bx-num">{money(withVat(o))}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td /><td colSpan={5}>{checked.length ? t('selected', { n: checked.length }) : t('rows', { n: rows.length })}</td><td className="bx-num">{money(total)}</td></tr></tfoot>
          </table>
          {!rows.length ? <p className="bx-empty">{t('noRows')}</p> : null}
        </div>
        {picked ? (
          <aside className="bx-panel bx-factbox" aria-label={t('details')} {...part('side')}>
            <button type="button" className="bx-icon-btn bx-fact-x" onClick={() => setSel(null)} aria-label={t('closePanel')}><Icon name="x" size={16} /></button>
            {facts(picked)}
          </aside>
        ) : null}
      </div>
    );
  }
  return <div className={`bx-page bx-wide bx-orders bx-orders-${version.toLowerCase()}`}>{head}{cmd}{note}{body}</div>;
}
