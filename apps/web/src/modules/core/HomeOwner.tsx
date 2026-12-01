import { type ReactNode, useState } from 'react';
import { hasPermission, type TrialBalanceRow } from '@erp/shared';
import { api } from '../../lib/api';
import { demoMode } from '../../lib/demo';
import { formatDay } from '../../lib/format';
import { tr, trf, useI18n } from '../../lib/i18n';
import { formatWhole } from '../../lib/money';
import { Link } from '../../lib/router';
import { useLoad } from '../../lib/useLoad';
import { useSession } from '../../session';
import { useCatalog } from '../trade/common';

// Home, owner first (Ben and Grant, 1 Dec 2026: "the menu is good, the home layout is not"). Five more versions, H to L, all answering
// a business owner's questions in this order:
//   a  Am I OK?            cash in bank and in hand today, and the cash expected once open invoices and bills are paid.
//   b  Am I making money?  sales this month against last month; gross profit and margin this month, from the books.
//   c  What needs me now?  decisions waiting (Approve and Reject right there), and late customer money.
//   d  What is due soon?   bills this week, the VAT return, stock that will run out (best sellers first), batches near expiry.
//   e  The details         top customers and products, quick actions, reports.
// Ben's notes used by every version: red only for bad things (good green, bad red, the rest ink); figures in equal cards; what waits for
// a click stands out; reports one click away. Each version notes the others it uses.
//   H  Answer strip, then the decision list: the five answers in one line at the top, decisions below, due soon beside them.
//   I  Cards in the a–e order: one card per question, in a grid that reads left to right, top to bottom.
//   J  Morning briefing: the answers in plain sentences with the numbers, decisions inline (Ben's note on D: "say it in words").
//   K  Cash first: a large cash panel on one side, the decisions column on the other (Ben's note: "half tiles, half a graph").
//   L  Phone first: one column, the largest numbers and buttons, the same order; on a computer it stays a narrow column.
// Figures come from the books (trial balance) and the stock and order data. In the sample build, late customers and this week's bills
// are sample rows (the sample build has no due dates); they are marked so.

type Tone = 'good' | 'bad' | 'watch' | undefined;
type Req = { id: string; number: string; requesterName: string; warehouseId: string; reason: string; status: string; lines: { itemId: string; qty: number }[]; createdAt: string };
type Order = { id: string; customerId: string; status: string; totalMinor: number; createdAt: string; lines: { itemId: string; qty: number; unitPriceMinor?: number }[] };
type Party = { id: string; name: string };
type Item = { id: string; name: string; reorderLevel?: number | null };
type Stock = { itemId: string; available: number; quantity?: number };
type Vat = { dueMinor: number; currency: string };

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthStart = (d: Date, back = 0) => new Date(d.getFullYear(), d.getMonth() - back, 1);
const monthEnd = (d: Date, back = 0) => new Date(d.getFullYear(), d.getMonth() - back + 1, 0);
/** One or many: the English text for 1 and for any other number (the Arabic table has its own forms for both). */
const cnt = (n: number, one: string, many: string, vals: Record<string, string | number> = {}) => trf(n === 1 ? one : many, { n, ...vals });
const pct = (a: number, b: number) => (b ? Math.round(((a - b) / Math.abs(b)) * 100) : null);

/** Sample rows for what the sample build has no due dates for (marked "sample" where shown). */
const LATE_SAMPLE = [
  { id: 'c3', name: 'Delta Pharmacies', amountMinor: 3220000, days: 34 },
  { id: 'c2', name: 'Sphinx Retail Group', amountMinor: 2100000, days: 18 },
];
const BILLS_SAMPLE = [
  { id: 's2', name: 'Delta Plastics', amountMinor: 6860000, inDays: 2 },
  { id: 's1', name: 'Nile Packaging Co.', amountMinor: 2850000, inDays: 5 },
];

function useOwner() {
  const session = useSession();
  const cur = session.org?.defaultCurrency ?? 'EGP';
  const now = new Date();
  const tb = (from: string, to: string) => api<TrialBalanceRow[]>(`/v1/accounting/trial-balance?from=${from}&to=${to}`).catch(() => [] as TrialBalanceRow[]);
  const data = useLoad(async () => {
    const [all, month, last, reqs, orders, customers, items, stock, vat] = await Promise.all([
      tb('2000-01-01', ymd(now)), tb(ymd(monthStart(now)), ymd(now)), tb(ymd(monthStart(now, 1)), ymd(monthEnd(now, 1))),
      api<Req[]>('/v1/inventory/requests').catch(() => [] as Req[]),
      api<Order[]>('/v1/sales/orders').catch(() => [] as Order[]),
      api<Party[]>('/v1/sales/customers').catch(() => [] as Party[]),
      api<Item[]>('/v1/inventory/items').catch(() => [] as Item[]),
      api<Stock[]>('/v1/inventory/stock').catch(() => [] as Stock[]),
      api<Vat>(`/v1/finance/vat-summary?from=${ymd(monthStart(now, 1))}&to=${ymd(monthEnd(now, 1))}`).catch(() => null),
    ]);
    return { all, month, last, reqs, orders, customers, items, stock, vat };
  });
  const d = data.data;
  const leaf = (rows: TrialBalanceRow[], test: (r: TrialBalanceRow) => boolean) => rows.filter((r) => r.isLeaf && test(r));
  const bal = (rows: TrialBalanceRow[], test: (r: TrialBalanceRow) => boolean) => leaf(rows, test).reduce((s, r) => s + r.closingMinor, 0);
  const move = (rows: TrialBalanceRow[], test: (r: TrialBalanceRow) => boolean) => leaf(rows, test).reduce((s, r) => s + (r.creditMinor - r.debitMinor), 0);
  // a: cash = cash and bank accounts (11..); in = trade receivables (12..); out = trade payables (21..). Positive balances.
  const cash = d ? bal(d.all, (r) => r.kind === 'asset' && r.code.startsWith('11')) : 0;
  const owedIn = d ? bal(d.all, (r) => r.kind === 'asset' && r.code.startsWith('12')) : 0;
  const owedOut = d ? -bal(d.all, (r) => r.kind === 'liability' && r.code.startsWith('21')) : 0;
  const expected = cash + owedIn - owedOut;
  const okTone: Tone = expected < 0 ? 'bad' : expected < cash ? 'watch' : 'good';
  // b: sales and gross profit (revenue minus cost of goods sold, 51..) this month and last month.
  const sales = (rows: TrialBalanceRow[]) => move(rows, (r) => r.kind === 'revenue');
  const cogs = (rows: TrialBalanceRow[]) => -move(rows, (r) => r.kind === 'expense' && r.code.startsWith('51'));
  const salesNow = d ? sales(d.month) : 0; const salesLast = d ? sales(d.last) : 0;
  const gpNow = d ? salesNow - cogs(d.month) : 0; const gpLast = d ? salesLast - cogs(d.last) : 0;
  const marginNow = salesNow ? Math.round((gpNow / salesNow) * 100) : null;
  const marginLast = salesLast ? Math.round((gpLast / salesLast) * 100) : null;
  // c: decisions waiting; late customer money.
  const waiting = (d?.reqs ?? []).filter((r) => r.status === 'submitted');
  const late = demoMode ? LATE_SAMPLE : [];
  // d: due soon.
  const bills = demoMode ? BILLS_SAMPLE : [];
  const vatDue = d?.vat?.dueMinor ?? null;
  const vatDate = ymd(monthEnd(now)); // Egypt: the return for a month is due by the end of the next month
  const sold = new Map<string, number>();
  for (const o of d?.orders ?? []) if (o.status !== 'cancelled') for (const l of o.lines) sold.set(l.itemId, (sold.get(l.itemId) ?? 0) + l.qty);
  const onHand = (id: string) => (d?.stock ?? []).filter((s) => s.itemId === id).reduce((n, s) => n + (s.available ?? s.quantity ?? 0), 0);
  const runningOut = (d?.items ?? []).filter((i) => i.reorderLevel != null && onHand(i.id) <= (i.reorderLevel ?? 0))
    .map((i) => ({ id: i.id, name: i.name, have: onHand(i.id), level: i.reorderLevel ?? 0, sold: sold.get(i.id) ?? 0 }))
    .sort((a, b) => b.sold - a.sold);
  // e: top customers (this month, against last month) and top products (all orders).
  const inMonth = (o: Order, back: number) => o.createdAt >= ymd(monthStart(now, back)) && o.createdAt.slice(0, 10) <= ymd(monthEnd(now, back));
  const byCustomer = (back: number) => { const m = new Map<string, number>(); for (const o of d?.orders ?? []) if (o.status !== 'cancelled' && inMonth(o, back)) m.set(o.customerId, (m.get(o.customerId) ?? 0) + o.totalMinor); return m; };
  const cNow = byCustomer(0); const cLast = byCustomer(1);
  const topCustomers = [...cNow.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
    .map(([id, v]) => ({ id, name: d?.customers.find((c) => c.id === id)?.name ?? id, valueMinor: v, change: pct(v, cLast.get(id) ?? 0) }));
  const topProducts = [...sold.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id, q]) => ({ id, name: d?.items.find((i) => i.id === id)?.name ?? id, qty: q }));
  return {
    loading: !d, error: data.error, reload: data.reload, cur,
    cash, owedIn, owedOut, expected, okTone,
    salesNow, salesLast, salesChange: pct(salesNow, salesLast), gpNow, gpChange: pct(gpNow, gpLast), marginNow, marginLast,
    waiting, late, bills, vatDue, vatDate, runningOut, topCustomers, topProducts,
    canDecide: hasPermission(session.permissions, 'inventory.request.approve'),
  };
}
type Owner = ReturnType<typeof useOwner>;

const toneCls = (t: Tone) => (t ? `ho-${t}` : undefined);
function Change({ n, unit = '%' }: { n: number | null; unit?: string }) {
  if (n === null || n === 0) return null;
  return <span className={n > 0 ? 'ho-good' : 'ho-bad'}>{n > 0 ? '▲' : '▼'} {Math.abs(n)}{unit}</span>;
}

/** Approve and Reject right on the Home page, for each request waiting. The database still checks who may decide (D1). */
function Decisions({ o, big }: { o: Owner; big?: boolean }) {
  const cat = useCatalog();
  const { lang } = useI18n(); // Approve in Arabic: اعتماد, the app's word since #140 (the shared table still has موافقة for the old UI)
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const decide = async (r: Req, action: 'approve' | 'reject') => {
    setBusy(r.id); setMsg(null);
    try {
      await api(`/v1/inventory/requests/${r.id}/${action}`, { method: 'POST', body: JSON.stringify({ comment: '' }) });
      setMsg({ ok: true, text: action === 'approve' ? trf('{n} approved.', { n: r.number }) : trf('{n} rejected.', { n: r.number }) });
      o.reload();
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) }); }
    setBusy(null);
  };
  if (!o.waiting.length) return <p className="ho-empty">{tr('No decisions waiting for you.')}</p>;
  return (
    <>
      <ul className={big ? 'ho-decide ho-decide-big' : 'ho-decide'}>
        {o.waiting.map((r) => (
          <li key={r.id}>
            <Link to={`/inventory/requests/${r.id}`} className="ho-decide-what">
              <b>{r.number}</b> · {r.lines.map((l) => `${cat.itemName(l.itemId)} × ${l.qty}`).join(', ')}
              <span className="ho-muted">{trf('From {who}, {where}', { who: r.requesterName, where: cat.warehouseName(r.warehouseId) })}{r.reason ? ` · ${r.reason}` : ''}</span>
            </Link>
            {o.canDecide ? (
              <span className="ho-decide-acts">
                <button type="button" className="ho-btn ho-btn-go" disabled={busy === r.id} onClick={() => void decide(r, 'approve')}>{lang === 'ar' ? 'اعتماد' : tr('Approve')}</button>
                <button type="button" className="ho-btn ho-btn-no" disabled={busy === r.id} onClick={() => void decide(r, 'reject')}>{tr('Reject')}</button>
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {msg ? <p className={msg.ok ? 'notice' : 'error notice'} role="status">{msg.text}</p> : null}
    </>
  );
}

function Late({ o }: { o: Owner }) {
  if (!o.late.length) return null;
  return (
    <ul className="ho-rows">
      {o.late.map((x) => (
        <li key={x.id}><Link to="/finance/owed">{x.name}</Link><span className="ho-bad"><bdi>{formatWhole(x.amountMinor, o.cur)}</bdi> · {cnt(x.days, '{n} day late', '{n} days late')}</span></li>
      ))}
    </ul>
  );
}

function DueSoon({ o }: { o: Owner }) {
  const session = useSession();
  return (
    <ul className="ho-rows">
      {o.bills.map((b) => <li key={b.id}><Link to="/purchasing/invoices">{trf('Pay {who}', { who: b.name })}</Link><span><bdi>{formatWhole(b.amountMinor, o.cur)}</bdi> · {b.inDays <= 1 ? tr('tomorrow') : trf('in {n} days', { n: b.inDays })}</span></li>)}
      {o.vatDue !== null && o.vatDue > 0 ? <li><Link to="/finance/vat">{tr('VAT return for last month')}</Link><span><bdi>{formatWhole(o.vatDue, o.cur)}</bdi> · {trf('by {date}', { date: formatDay(o.vatDate, session.org) })}</span></li> : null}
      {o.runningOut.slice(0, 3).map((s) => <li key={s.id}><Link to="/inventory/restock">{trf('{item} is running out', { item: s.name })}</Link><span className="ho-bad">{trf('{have} left, reorder at {level}', { have: s.have, level: s.level })}</span></li>)}
    </ul>
  );
}

function Top({ o }: { o: Owner }) {
  return (
    <div className="ho-top">
      <div>
        <h3 className="ho-h3">{tr('Top customers this month')}</h3>
        {o.topCustomers.length ? <ol className="ho-rows">{o.topCustomers.map((c) => <li key={c.id}><Link to={`/sales/customers/${c.id}`}>{c.name}</Link><span><bdi>{formatWhole(c.valueMinor, o.cur)}</bdi> <Change n={c.change} /></span></li>)}</ol> : <p className="ho-empty">{tr('No sales yet this month.')}</p>}
      </div>
      <div>
        <h3 className="ho-h3">{tr('Best sellers')}</h3>
        {o.topProducts.length ? <ol className="ho-rows">{o.topProducts.map((p) => <li key={p.id}><span>{p.name}</span><span>{trf('{n} sold', { n: p.qty })}</span></li>)}</ol> : <p className="ho-empty">{tr('Nothing sold yet.')}</p>}
      </div>
    </div>
  );
}

export function HomeOwner({ version, head, quick, reports, part }: { version: 'H' | 'I' | 'J' | 'K' | 'L'; head: ReactNode; quick: ReactNode; reports: ReactNode; part: (id: string) => { 'data-part': string } }) {
  const o = useOwner();
  const session = useSession();
  const { lang } = useI18n();
  const m = (v: number) => formatWhole(v, o.cur);
  if (o.loading) return <section className={`home hm ho ho-v-${version.toLowerCase()}`}>{head}<p className="ho-empty">{o.error ? tr('Could not load your figures.') : tr('Loading…')}</p></section>;
  const answer = (
    <div className={`ho-answer ${toneCls(o.okTone) ?? ''}`} {...part('answer')}>
      <p className="ho-q">{tr('Am I OK?')}</p>
      <p className="ho-big"><bdi>{m(o.cash)}</bdi></p>
      <p className="ho-sub">{tr('Cash in bank and in hand today')}</p>
      <p className="ho-line">{trf('{amount} once open invoices and bills are paid', { amount: m(o.expected) })}</p>
      <p className="ho-muted">{trf('+{in} customers owe you · −{out} you owe suppliers', { in: m(o.owedIn), out: m(o.owedOut) })}</p>
    </div>
  );
  const money = (
    <div className="ho-money" {...part('money')}>
      <p className="ho-q">{tr('Am I making money?')}</p>
      <dl className="ho-figs">
        <div><dt>{tr('Sales this month')}</dt><dd><bdi>{m(o.salesNow)}</bdi></dd><dd className="ho-chg"><Change n={o.salesChange} /> {o.salesChange !== null ? tr('on last month') : null}</dd></div>
        <div><dt>{tr('Gross profit')}</dt><dd className={o.gpNow < 0 ? 'ho-bad' : undefined}><bdi>{m(o.gpNow)}</bdi></dd><dd className="ho-chg"><Change n={o.gpChange} /></dd></div>
        <div><dt>{tr('Margin')}</dt><dd>{o.marginNow === null ? '—' : `${o.marginNow}%`}</dd><dd className="ho-chg">{o.marginNow !== null && o.marginLast !== null ? <Change n={o.marginNow - o.marginLast} unit={lang === 'ar' ? ' نقطة' : ' pts'} /> : null}</dd></div>
      </dl>
    </div>
  );
  const needs = (big?: boolean) => (
    <div className="ho-needs" {...part('decide')}>
      <p className="ho-q">{tr('What needs me now?')} {o.waiting.length ? <span className="ho-count" aria-label={trf('{n} waiting', { n: o.waiting.length })}>{o.waiting.length}</span> : null}</p>
      <Decisions o={o} big={big} />
      {o.late.length ? <><h3 className="ho-h3">{tr('Late customer money')}{demoMode ? <span className="ho-muted"> · {tr('sample')}</span> : null}</h3><Late o={o} /></> : null}
    </div>
  );
  const due = (
    <div className="ho-due" {...part('due')}>
      <p className="ho-q">{tr('What is due soon?')}{demoMode ? <span className="ho-muted"> · {tr('bills are sample rows')}</span> : null}</p>
      <DueSoon o={o} />
    </div>
  );
  const details = (
    <div className="ho-details" {...part('top')}>
      <Top o={o} />
    </div>
  );
  let body: ReactNode;
  if (version === 'H') {
    // H: the answers in one strip, then decisions with due-soon beside them, details last.
    const strip = (
      <div className="ho-strip" {...part('answer')}>
        <div className={toneCls(o.okTone)}><span>{tr('Cash today')}</span><b><bdi>{m(o.cash)}</bdi></b><small>{trf('{amount} after open invoices and bills', { amount: m(o.expected) })}</small></div>
        <div><span>{tr('Sales this month')}</span><b><bdi>{m(o.salesNow)}</bdi></b><small><Change n={o.salesChange} /> {tr('on last month')}</small></div>
        <div><span>{tr('Gross profit')}</span><b><bdi>{m(o.gpNow)}</bdi></b><small>{o.marginNow !== null ? trf('{n}% margin', { n: o.marginNow }) : ''} <Change n={o.gpChange} /></small></div>
        <div className={o.waiting.length ? 'ho-watch' : 'ho-good'}><span>{tr('Waiting for you')}</span><b>{o.waiting.length}</b><small>{o.waiting.length ? tr('decisions below') : tr('nothing to decide')}</small></div>
      </div>
    );
    body = <>{strip}<div className="ho-two">{needs()}{due}</div>{details}{quick}{reports}</>;
  } else if (version === 'I') {
    body = <div className="ho-grid"><section className="ho-card">{answer}</section><section className="ho-card">{money}</section><section className="ho-card ho-wide">{needs()}</section><section className="ho-card">{due}</section><section className="ho-card">{details}</section><section className="ho-card ho-wide">{quick}{reports}</section></div>;
  } else if (version === 'J') {
    const s1 = o.okTone === 'bad' ? tr('Cash is tight.') : o.okTone === 'watch' ? tr('Cash is fine today, but more goes out than comes in.') : tr('You are fine on cash.');
    body = (
      <article className="ho-brief">
        <p className="ho-lead"><b className={toneCls(o.okTone)}>{s1}</b> {trf('You have {cash} in the bank and in hand. Once open invoices and bills are paid, that becomes {exp}.', { cash: m(o.cash), exp: m(o.expected) })}</p>
        <p>{trf('Sales this month are {sales}', { sales: m(o.salesNow) })}{o.salesChange !== null ? <> (<Change n={o.salesChange} /> {tr('on last month')})</> : null}. {trf('Gross profit is {gp}, a {m}% margin.', { gp: m(o.gpNow), m: o.marginNow ?? 0 })}</p>
        <p>{o.waiting.length ? cnt(o.waiting.length, '{n} decision waits for you:', '{n} decisions wait for you:') : tr('Nothing waits for your decision.')}</p>
        <div {...part('decide')}><Decisions o={o} big /></div>
        {o.late.length ? <p>{trf(o.late[0]!.days === 1 ? '{name} is {days} day late with {amount}.' : '{name} is {days} days late with {amount}.', { name: o.late[0]!.name, days: o.late[0]!.days, amount: m(o.late[0]!.amountMinor) })}</p> : null}
        {o.vatDue ? <p>{trf('The VAT return for last month is {amount}, due by {date}.', { amount: m(o.vatDue), date: formatDay(o.vatDate, session.org) })}</p> : null}
        {o.runningOut.length ? <p>{cnt(o.runningOut.length, '{n} item will run out soon; {item} sells best.', '{n} items will run out soon; {item} sells best.', { item: o.runningOut[0]!.name })} <Link to="/inventory/restock">{tr('Order now')}</Link></p> : null}
        {details}{quick}{reports}
      </article>
    );
  } else if (version === 'K') {
    body = (
      <div className="ho-k">
        <div className="ho-k-main">{answer}{money}{due}{details}</div>
        <aside className="ho-k-side">{needs(true)}{quick}{reports}</aside>
      </div>
    );
  } else {
    body = <div className="ho-l">{answer}{money}{needs(true)}{due}{details}{quick}{reports}</div>;
  }
  return <section className={`home hm ho ho-v-${version.toLowerCase()}`}>{head}<div data-tour="home-summary">{body}</div></section>;
}

