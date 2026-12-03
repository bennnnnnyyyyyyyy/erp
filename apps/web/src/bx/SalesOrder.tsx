import { type ReactNode, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useLabChoice } from '../lib/labChoice';
import { act, CUSTOMER_FACTS, customerOf, type Data, errText, itemOf, type Order, onHand, SAMPLE, useData, warehouseName } from './data';
import { ActionHost, invoiceOfOrder, openAction, orderMoney, personName, pricesIncludeVat, useLiveBasics } from './live/actions';
import { AW } from './live/actionWords';
import { custFacts, useLiveSales } from './live/sales';
import { parseAmount, toMinor } from '../lib/numbers';
import { Icon } from './icons';
import { askShip, ShipConfirm, useCanIssue } from './alt/sales/ship';
import { useW } from './alt/kit';
import { SW } from './alt/sales/words';
import { type Go, money, useFmt, whole } from './Shell';
import { Crumbs, customerName, Field, orderHistory, StatusBadge, StepBar, withVat } from './ui';
import { type Key, useT } from './words';

// A sales order (bx screen 3; after Dynamics 365's document pages: behaviour only). Three versions for the Design Lab:
//   A  The Dynamics document: header with status and previous / next; a command bar whose primary button is the real next step; the
//      step bar; folding sections (General, Lines, Totals, Shipping and billing, Invoicing); a side panel with the customer's facts,
//      stock for these lines and the history.
//   B  Paper with a next-step card: the order as a document on the left; a fixed card on the right with the next step and history.
//   C  Summary and tabs: a strip with customer, total, date and status; tabs General | Lines | History; actions in the header.
// "New" opens the same page as a short form (customer, lines) that saves through the API.
const VERSIONS = ['A', 'B', 'C'] as const;
const PRICE: Record<string, number> = { i1: 5500, i2: 3200, i3: 1200, i4: 24000, i5: 9500 };

export function SalesOrder({ id, go }: { id: string; go: Go }) {
  const { t } = useT();
  const { d, err, reload } = useData();
  useLiveBasics();
  if (!d) return <div className="bx-page"><p className="bx-muted">{err ? t('failed', { why: err }) : t('loading')}</p></div>;
  if (id === 'new') return <NewOrder d={d} go={go} />;
  const o = d.orders.find((x) => x.id === id);
  if (!o) return <div className="bx-page"><p className="bx-empty">{t('notFound')}</p></div>;
  return <Doc d={d} o={o} go={go} reload={reload} />;
}

function Section({ title, children, open: start = true, part }: { title: string; children: ReactNode; open?: boolean; part?: { 'data-part': string } }) {
  const { t } = useT();
  const [open, setOpen] = useState(start);
  return (
    <section className="bx-fasttab" {...part}>
      <button type="button" className="bx-fasttab-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="chevDown" size={14} className={open ? undefined : 'bx-rot-start'} /><span>{title}</span>{open ? null : <span className="bx-muted bx-small">{t('showMore')}</span>}
      </button>
      {open ? <div className="bx-fasttab-body">{children}</div> : null}
    </section>
  );
}

function Doc({ d, o, go, reload }: { d: Data; o: Order; go: Go; reload: () => void }) {
  const { t, ar } = useT();
  const f = useFmt();
  const version = useLabChoice('bxorder', VERSIONS, 'B');
  const part = (id: string) => ({ 'data-part': `bxorder.${id}` });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [ask, setAsk] = useState(false);
  const [tab, setTab] = useState<'general' | 'lines' | 'history'>('general');
  const canIssue = useCanIssue();
  const sw = useW(SW);
  const aw = useW(AW);
  useLiveSales();
  const c = customerOf(d, o.customerId);
  // Real data: the customer's balance and late money from the open items (bx/live/sales.ts); no credit limit is kept per customer.
  const facts = SAMPLE ? CUSTOMER_FACTS[o.customerId] : custFacts(o.customerId);
  const om = orderMoney(o);
  const inv = o.status === 'delivered' ? invoiceOfOrder(o) : null;
  const flash = takeFlash(o.id);
  const idx = d.orders.findIndex((x) => x.id === o.id);
  const prev = d.orders[idx - 1]; const next = d.orders[idx + 1];
  const vat = om.vat;
  const due = new Date(new Date(o.createdAt).getTime() + 30 * 86_400_000).toISOString();
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); setMsg({ ok: true, text: ok }); } catch (e) { setMsg({ ok: false, text: t('failed', { why: errText(e) }) }); } setAsk(false); reload(); };
  const nextText = t(`ns_${o.status}` as Key, { n: o.requestNumber ?? '' });
  const primary = o.past ? null
    : o.status === 'open' ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => void run(() => act.requestStock(o.id), t('doneRequested', { n: o.number }))}><Icon name="box" size={16} />{t('requestStock')}</button>
    : o.status === 'stock_requested' ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => go(o.requestId ? `/bx/stock/requests/${o.requestId}` : '/bx/stock/requests')}><Icon name="file" size={16} />{t('openRequest')}</button>
    // Ben, 2 Dec 2026: ready to ship ships in one press, for someone who may issue stock (a confirm first; bx/alt/sales/ship.tsx).
    : o.status === 'approved' && o.requestId && canIssue ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => askShip(o, setMsg, reload)}><Icon name="truck" size={16} />{sw.t('shipNow')}</button>
    : o.status === 'delivered' && SAMPLE ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => go(`/bx/sales/invoices/i-${o.id}`)}><Icon name="file" size={16} />{t('makeInvoice')}</button>
    // Real data: Create invoice (the old invoice page's draft-then-issue calls, in a dialog), or open the invoice once all is invoiced.
    : o.status === 'delivered' && inv ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => go(`/bx/sales/invoices/${inv.id}`)}><Icon name="file" size={16} />{aw.t('openInvoice', { n: inv.number })}</button>
    : o.status === 'delivered' ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => void openAction({ kind: 'invoice', o }).then((x) => { setMsg({ ok: true, text: x.text }); reload(); })}><Icon name="file" size={16} />{aw.t('createInvoice')}</button>
    : null;
  const cmd = (
    <div className="bx-cmd" role="toolbar" aria-label={t('more')} {...part('actions')}>
      {primary}
      <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
      <button type="button" className="bx-btn bx-btn-ghost"><Icon name="send" size={16} />{t('sendEmail')}</button>
      {!o.past && o.status === 'open' ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setAsk(true)}><Icon name="x" size={16} />{t('cancelOrder')}</button> : null}
      <span className="bx-cmd-gap" />
      <span className="bx-pager">
        <button type="button" className="bx-icon-btn" disabled={!prev} onClick={() => prev && go(`/bx/sales/orders/${prev.id}`)} aria-label={t('prev')} title={t('prev')}><Icon name={ar ? 'chevEnd' : 'chevStart'} /></button>
        <span className="bx-muted bx-small">{t('ofTotal', { a: idx + 1, b: d.orders.length })}</span>
        <button type="button" className="bx-icon-btn" disabled={!next} onClick={() => next && go(`/bx/sales/orders/${next.id}`)} aria-label={t('next')} title={t('next')}><Icon name={ar ? 'chevStart' : 'chevEnd'} /></button>
      </span>
    </div>
  );
  const askBar = ask ? (
    <div className="bx-note bx-note-bad bx-ask" role="alertdialog" aria-label={t('confirmCancel')}>
      <span>{t('confirmCancel')}</span>
      <button type="button" className="bx-btn bx-btn-primary" onClick={() => void run(() => act.cancel(o.id), t('doneCancelled'))}>{t('yesCancel')}</button>
      <button type="button" className="bx-btn" onClick={() => setAsk(false)}>{t('keep')}</button>
    </div>
  ) : null;
  const shown = msg ?? (flash ? { ok: true, text: flash } : null);
  const note = shown ? <p className={shown.ok ? 'bx-note bx-note-ok' : 'bx-note bx-note-bad'} role="status">{shown.text}</p> : o.past ? <p className="bx-note bx-note-info">{t('pastOrder')}</p> : null;
  const shipBox = <><ShipConfirm d={d} /><ActionHost d={d} /></>;
  const head = (
    <header className="bx-doc-head" {...part('title')}>
      <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('salesOrders'), to: '/bx/sales/orders' }, { label: o.number }]} />
      <div className="bx-doc-title"><h1 className="bx-h1">{o.number} · {c?.name}</h1><StatusBadge s={o.status} /></div>
    </header>
  );
  const nextBar = (
    <div className={`bx-nextbar bx-next-${o.status}`} {...part('next')}>
      <StepBar s={o.status} />
      <p><b>{t('nextStep')}:</b> {nextText}</p>
    </div>
  );
  const general = (
    <dl className="bx-grid-fields">
      <Field label={t('customer')}><a href={`/bx/sales/customers/${o.customerId}`} onClick={(e) => { e.preventDefault(); go(`/bx/sales/customers/${o.customerId}`); }}>{c?.name}</a></Field>
      <Field label={t('contact')}>{c?.contact || '—'}</Field>
      <Field label={t('phone')}><bdi>{c?.phone || '—'}</bdi></Field>
      <Field label={t('orderDate')}>{f.date(o.createdAt)}</Field>
      <Field label={t('warehouse')}>{warehouseName(d, o.warehouseId)}</Field>
      <Field label={t('salesperson')}>{(SAMPLE ? facts?.salesperson : null) ?? personName(o.createdBy, ar)}</Field>
    </dl>
  );
  const lines = (
    <table className="bx-table bx-lines">
      <thead><tr><th scope="col">{t('code')}</th><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col" className="bx-num">{t('unitPrice')}</th><th scope="col" className="bx-num">{t('vat')}</th><th scope="col" className="bx-num">{t('lineTotal')}</th></tr></thead>
      <tbody>
        {o.lines.map((l, i) => { const it = itemOf(d, l.itemId); return <tr key={`${l.itemId}${i}`}><td className="bx-muted">{it?.sku}</td><td>{ar ? it?.nameAr : it?.name}</td><td className="bx-num">{l.qty} <span className="bx-muted">{it?.uom}</span></td><td className="bx-num">{money(l.unitPriceMinor)}</td><td className="bx-num">{(() => { const r = om.lineRates?.[i] ?? om.rate; return r === null ? '—' : `${r}%`; })()}</td><td className="bx-num">{money(l.qty * l.unitPriceMinor)}</td></tr>; })}
      </tbody>
    </table>
  );
  const totals = (<>
    <dl className="bx-totals" {...part('totals')}>
      <div><dt>{t('subtotal')}</dt><dd>{money(om.net)}</dd></div>
      <div><dt>{t('vatAmount')}</dt><dd>{money(vat)}</dd></div>
      <div className="bx-totals-big"><dt>{t('totalWithVat')}</dt><dd>{money(om.gross)}</dd></div>
    </dl>
    {/* Real data: a fully invoiced order shows its invoice's figures; when today's VAT would give another total, say why. */}
    {om.invoices?.length && om.estimate && om.estimate.gross !== om.gross
      ? <p className="bx-small bx-muted">{aw.t('fromInvoice', { n: om.invoices.join(', '), vat: money(om.vat), est: money(om.estimate.gross) })}</p> : null}
  </>);
  // Real data: the person's name (GET /v1/core/people), never a raw id.
  const hist = orderHistory(o, ar, t);
  if (!SAMPLE && hist[0]) hist[0] = { ...hist[0], text: t('created', { who: personName(o.createdBy, ar) }) };
  const history = <ol className="bx-history">{hist.map((h, i) => <li key={i}><span className="bx-hist-dot" /><span>{h.text}</span><span className="bx-muted bx-small">{f.date(h.at)}</span></li>)}</ol>;
  const avail = (
    <ul className="bx-avail">
      {o.lines.map((l, i) => { const have = onHand(d, l.itemId, o.warehouseId); const short = o.status === 'open' && have < l.qty; const it = itemOf(d, l.itemId); return <li key={`${l.itemId}${i}`}><span>{ar ? it?.nameAr : it?.name}</span><span className={short ? 'bx-bad' : 'bx-muted'}>{short ? t('short', { n: l.qty - have }) : t('available', { n: have })}</span></li>; })}
    </ul>
  );
  const custWho = !SAMPLE && c ? <p className="bx-small"><b>{c.name}</b>{c.phone ? <> · <bdi>{c.phone}</bdi></> : null}{c.city ? ` · ${c.city}` : ''}</p> : null;
  const custFacts2 = facts ? (
    <dl className="bx-facts">
      <div><dt>{t('balance')}</dt><dd className="bx-num">{whole(facts.balanceMinor)}</dd></div>
      {SAMPLE ? <div><dt>{t('creditLimit')}</dt><dd className="bx-num">{whole(facts.limitMinor)}</dd></div> : null}
      {SAMPLE ? <div><dt>{t('paymentTerms')}</dt><dd>{t('days30')}</dd></div> : null}
      {facts.overdueMinor ? <div><dt>{t('owedToYou')}</dt><dd className="bx-num bx-bad">{t('overdue', { amount: whole(facts.overdueMinor) })}</dd></div> : null}
    </dl>
  ) : SAMPLE ? null : <p className="bx-muted bx-small">{t('balance')}: {whole(0)}</p>;
  const custBox = <>{custWho}{custFacts2}</>;

  let body: ReactNode;
  if (version === 'B') {
    body = (
      <div className="bx-doc-b">
        <article className="bx-paper" {...part('lines')}>
          <header className="bx-paper-head"><div><p className="bx-kicker">{t('salesOrder')}</p><p className="bx-paper-no">{o.number}</p></div><StatusBadge s={o.status} /></header>
          <div className="bx-paper-parties">
            <div><p className="bx-kicker">{t('billTo')}</p><p><b>{c?.name}</b></p><p className="bx-muted">{c?.address}</p><p className="bx-muted"><bdi>{c?.phone}</bdi></p></div>
            <div><p className="bx-kicker">{t('warehouse')}</p><p><b>{warehouseName(d, o.warehouseId)}</b></p><p className="bx-muted">{t('orderDate')}: {f.date(o.createdAt)}</p><p className="bx-muted">{t('dueOn')}: {f.date(due)}</p></div>
          </div>
          {lines}
          {totals}
        </article>
        <aside className="bx-doc-b-side">
          <section className="bx-panel bx-nextcard" {...part('next')}>
            <h2 className="bx-h3">{t('whatNext')}</h2>
            <StepBar s={o.status} />
            <p>{nextText}</p>
            {primary ? <div className="bx-nextcard-act">{primary}</div> : null}
          </section>
          <section className="bx-panel bx-sidebox" {...part('side')}><h2 className="bx-h3">{t('customerFacts')}</h2>{custBox}</section>
          <section className="bx-panel bx-sidebox"><h2 className="bx-h3">{t('history')}</h2>{history}</section>
        </aside>
      </div>
    );
  } else if (version === 'C') {
    body = (
      <>
        <section className="bx-summary" {...part('next')}>
          <div><span className="bx-kpi-label">{t('customer')}</span><b>{c?.name}</b></div>
          <div><span className="bx-kpi-label">{t('totalWithVat')}</span><b className="bx-num">{money(om.gross)}</b></div>
          <div><span className="bx-kpi-label">{t('orderDate')}</span><b>{f.date(o.createdAt)}</b></div>
          <div><span className="bx-kpi-label">{t('nextStep')}</span><b className="bx-summary-next">{nextText}</b></div>
        </section>
        <div className="bx-tabs" role="tablist" {...part('tabs')}>
          {(['general', 'lines', 'history'] as const).map((k) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t(k === 'general' ? 'general' : k === 'lines' ? 'tabLines' : 'tabHistory')}{k === 'lines' ? <span className="bx-tab-n">{o.lines.length}</span> : null}</button>)}
        </div>
        <section className="bx-panel bx-tabbody" role="tabpanel" {...part('lines')}>
          {tab === 'general' ? <>{general}<h3 className="bx-h3 bx-mt">{t('customerFacts')}</h3>{custBox}</> : tab === 'lines' ? <>{lines}{totals}<h3 className="bx-h3 bx-mt">{t('availability')}</h3>{avail}</> : history}
        </section>
      </>
    );
  } else {
    body = (
      <div className="bx-doc-a">
        <div className="bx-doc-main">
          {nextBar}
          <div className="bx-panel">
            <Section title={t('general')} part={part('general')}>{general}</Section>
            <Section title={t('lines')} part={part('lines')}>{lines}{totals}</Section>
            <Section title={t('shipping')} open={false}>
              <dl className="bx-grid-fields"><Field label={t('shipTo')}>{c?.address || '—'}</Field><Field label={t('billTo')}>{c?.name}</Field><Field label={t('warehouse')}>{warehouseName(d, o.warehouseId)}</Field></dl>
            </Section>
            <Section title={t('invoicing')} open={false}>
              <dl className="bx-grid-fields"><Field label={t('paymentTerms')}>{t('days30')}</Field><Field label={t('dueOn')}>{f.date(due)}</Field><Field label={t('customerRef')}>—</Field></dl>
            </Section>
          </div>
        </div>
        <aside className="bx-doc-side" {...part('side')}>
          <section className="bx-panel bx-sidebox"><h2 className="bx-h3">{t('customerFacts')}</h2><p className="bx-sidebox-name">{c?.name}</p>{custBox}</section>
          <section className="bx-panel bx-sidebox"><h2 className="bx-h3">{t('availability')}</h2>{avail}</section>
          <section className="bx-panel bx-sidebox"><h2 className="bx-h3">{t('history')}</h2>{history}</section>
        </aside>
      </div>
    );
  }
  return <div className={`bx-page bx-wide bx-doc bx-docv-${version.toLowerCase()}`}>{head}{cmd}{askBar}{note}{shipBox}{body}</div>;
}

/** A new sales order: customer and lines on one short form; saves through the API, then opens the order. */
let flash: { id: string; text: string; at: number } | null = null;
/** The "saved" words for an order just made here (shown on its page for a minute). */
const takeFlash = (id: string) => (flash && flash.id === id && Date.now() - flash.at < 60_000 ? flash.text : null);

function NewOrder({ d, go }: { d: Data; go: Go }) {
  const { t, ar } = useT();
  const aw = useW(AW);
  const [cust, setCust] = useState('');
  // Sales never use a hold area (quarantine, returns, damaged; sql/124), as in the old order form.
  const whs = SAMPLE ? d.warehouses : d.warehouses.filter((w) => !(w as { holdArea?: boolean }).holdArea);
  const [wh, setWh] = useState(whs[0]?.id ?? 'w1');
  const [lines, setLines] = useState<{ itemId: string; qty: number }[]>([{ itemId: '', qty: 1 }]);
  // Real data: a price per line, suggested from the customer's price (GET /v1/sales/prices, as the old form) and editable. The sample
  // keeps its fixed sample prices.
  const [prices, setPrices] = useState<Record<number, string>>({});
  const [typed, setTyped] = useState<Record<number, boolean>>({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const live = d.customers.filter((c) => !c.id.startsWith('x'));
  const hasLine = lines.some((l) => l.itemId && l.qty > 0);
  const ok = cust && hasLine;
  // Real data: "Save the order" waits for a customer and one line with a quantity, and says why (tester #36, 3 Dec 2026). The sample
  // build keeps its button as it was.
  const why = SAMPLE || ok ? null : aw.t(!cust && !hasLine ? 'saveWhyBoth' : !cust ? 'saveWhyCust' : 'saveWhyLine');
  const priceOf = (l: { itemId: string }, i: number) => (SAMPLE ? PRICE[l.itemId] ?? 0 : toMinor(prices[i] ?? ''));
  const net = lines.reduce((s, l, i) => s + priceOf(l, i) * l.qty, 0);
  const itemKey = lines.map((l) => l.itemId).join(',');
  useEffect(() => {
    if (SAMPLE || !cust) return;
    const ids = [...new Set(lines.map((l) => l.itemId).filter(Boolean))];
    if (!ids.length) return;
    let on = true;
    api<{ itemId: string; priceMinor: number | null }[]>(`/v1/sales/prices?customerId=${cust}&itemIds=${ids.join(',')}`).then((rows) => {
      if (!on || !Array.isArray(rows)) return;
      const m = new Map(rows.map((r) => [r.itemId, r.priceMinor]));
      setPrices((p) => { const n = { ...p }; lines.forEach((l, i) => { const v = m.get(l.itemId); if (!typed[i] && typeof v === 'number') n[i] = (v / 100).toFixed(2); }); return n; });
    }, () => undefined);
    return () => { on = false; };
    // biome-ignore lint/correctness/useExhaustiveDependencies: refetch when the customer or the chosen items change
  }, [cust, itemKey]);
  const save = async () => {
    if (!ok) { setErr(t('needCustomer')); return; }
    const chosen = lines.map((l, i) => ({ l, i })).filter(({ l }) => l.itemId && l.qty > 0);
    if (!SAMPLE && chosen.some(({ i }) => !Number.isFinite(parseAmount(prices[i] ?? '')))) { setErr(aw.t('needPrice')); return; }
    setBusy(true);
    try {
      const o = await api<Order>('/v1/sales/orders', { method: 'POST', body: JSON.stringify({ customerId: cust, warehouseId: wh, lines: chosen.map(({ l, i }) => ({ itemId: l.itemId, qty: l.qty, unitPriceMinor: priceOf(l, i) })) }) });
      flash = { id: o.id, text: aw.t('orderSaved', { n: o.number }), at: Date.now() };
      go(`/bx/sales/orders/${o.id}`);
    } catch (e) { setErr(t('failed', { why: errText(e) })); setBusy(false); }
  };
  return (
    <div className="bx-page bx-wide bx-doc">
      <header className="bx-doc-head">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('salesOrders'), to: '/bx/sales/orders' }, { label: t('newOrder') }]} />
        <div className="bx-doc-title"><h1 className="bx-h1">{t('newOrder')}</h1></div>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('more')}>
        <button type="button" className="bx-btn bx-btn-primary" disabled={busy || !!why} aria-describedby={why ? 'bx-so-why' : undefined} onClick={() => void save()}><Icon name="check" size={16} />{t('saveOrder')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/sales/orders')}>{t('cancel')}</button>
      </div>
      {why ? <p id="bx-so-why" className="bx-small bx-muted" role="status">{why}</p> : null}
      {err ? <p className="bx-note bx-note-bad" role="alert">{err}</p> : null}
      <div className="bx-panel">
        <Section title={t('general')}>
          <div className="bx-form-grid">
            <label className="bx-f"><span>{t('customer')}</span><select value={cust} onChange={(e) => setCust(e.target.value)}><option value="">{t('chooseCustomer')}</option>{live.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label className="bx-f"><span>{t('warehouse')}</span><select value={wh} onChange={(e) => setWh(e.target.value)}>{whs.map((w) => <option key={w.id} value={w.id}>{warehouseName(d, w.id)}</option>)}</select></label>
          </div>
        </Section>
        <Section title={t('lines')}>
          <table className="bx-table bx-lines">
            <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col" className="bx-num">{t('unitPrice')}</th><th scope="col" className="bx-num">{t('lineTotal')}</th><th scope="col"><span className="bx-sr">{t('removeLine')}</span></th></tr></thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={i}>
                  <td><select className="bx-cell-in" value={l.itemId} onChange={(e) => setLines(lines.map((x, k) => (k === i ? { ...x, itemId: e.target.value } : x)))} aria-label={t('item')}><option value="">{t('chooseItem')}</option>{d.items.map((it) => <option key={it.id} value={it.id}>{it.sku} · {ar ? it.nameAr : it.name} ({t('available', { n: onHand(d, it.id, wh) })})</option>)}</select></td>
                  <td className="bx-num"><input className="bx-cell-in bx-num" inputMode="numeric" value={l.qty} aria-label={t('qty')} onChange={(e) => setLines(lines.map((x, k) => (k === i ? { ...x, qty: Math.max(0, Number(e.target.value.replace(/\D/g, '')) || 0) } : x)))} /></td>
                  <td className="bx-num">{SAMPLE ? (l.itemId ? money(PRICE[l.itemId] ?? 0) : '—') : <input className="bx-cell-in bx-num" inputMode="decimal" value={prices[i] ?? ''} title={aw.t(pricesIncludeVat() ? 'priceHintIncl' : 'priceHint')} aria-label={aw.t(pricesIncludeVat() ? 'priceHintIncl' : 'priceHint')} onChange={(e) => { setPrices({ ...prices, [i]: e.target.value }); setTyped({ ...typed, [i]: true }); }} />}</td>
                  <td className="bx-num">{l.itemId ? money(priceOf(l, i) * l.qty) : '—'}</td>
                  <td><button type="button" className="bx-icon-btn" disabled={lines.length === 1} onClick={() => { setLines(lines.filter((_, k) => k !== i)); const sh = <T,>(r: Record<number, T>) => Object.fromEntries(Object.entries(r).filter(([k]) => Number(k) !== i).map(([k, v]) => [Number(k) > i ? Number(k) - 1 : Number(k), v])) as Record<number, T>; setPrices(sh(prices)); setTyped(sh(typed)); }} aria-label={t('removeLine')}><Icon name="x" size={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" className="bx-btn bx-btn-ghost bx-addline" onClick={() => setLines([...lines, { itemId: '', qty: 1 }])}><Icon name="plus" size={16} />{t('addLine')}</button>
          {(() => { const m = orderMoney({ totalMinor: net, lines: SAMPLE ? undefined : lines.map((l, i) => ({ itemId: l.itemId, qty: l.qty, unitPriceMinor: priceOf(l, i), vatRateId: (itemOf(d, l.itemId) as { vatRateId?: string | null } | undefined)?.vatRateId ?? null })).filter((l) => l.itemId) }); return <dl className="bx-totals"><div><dt>{t('subtotal')}</dt><dd>{money(m.net)}</dd></div><div><dt>{t('vatAmount')}</dt><dd>{money(m.vat)}</dd></div><div className="bx-totals-big"><dt>{t('totalWithVat')}</dt><dd>{money(m.gross)}</dd></div></dl>; })()}
        </Section>
      </div>
    </div>
  );
}
