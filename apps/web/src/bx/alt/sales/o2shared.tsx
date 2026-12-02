import { CUSTOMER_FACTS, type Data, itemOf, onHand, type Order, PEOPLE, type Status } from '../../data';
import { Icon, type IconName } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { useW } from '../kit';
import { allInvoices, type Invoice, isActive, limitPct, personName, type SortState, useSort, withVat } from './shared';
import { WO2 } from './wordsO2';
import './o2.css';

// Helpers for the sales orders list (G, H, I) and a sales order (G, H, I), round 2 (Ben's picks B pushed further). Only the O2
// files use them. Words in wordsO2.ts; classes start with xs-o2-.

export type W = keyof typeof WO2;
/** Words, plus a counted form: "Open orders: 1" style needs no plural, but where a noun follows a number the key's "One" twin is
 *  used for 1. */
export function useO2() {
  const { t, ar } = useW(WO2);
  const tn = (k: W, n: number, v: Record<string, string | number> = {}) => {
    const one = `${String(k)}One`;
    return n === 1 && one in WO2 ? t(one as W, { ...v, n }) : t(k, { ...v, n });
  };
  return { t, ar, tn };
}

/** The three stages that still need someone (Ben, 1 Dec 2026: "waiting and open and ready should pop up more"), in work order. */
export const NEED: Status[] = ['open', 'stock_requested', 'approved'];
export const ALL_STAGES: Status[] = ['open', 'stock_requested', 'approved', 'delivered', 'cancelled'];
export const STAGE: Record<Status, W> = { open: 'stOpen', stock_requested: 'stWaiting', approved: 'stReady', delivered: 'stDelivered', cancelled: 'stCancelled' };
/** Short stage names for narrow table headers (the full name goes in the title). */
export const STAGE_SHORT: Record<Status, W> = { open: 'shOpen', stock_requested: 'shWaiting', approved: 'shReady', delivered: 'shDelivered', cancelled: 'shCancelled' };
/** Who the stage waits for, in plain words. */
export const WHO: Record<Status, W> = { open: 'whoSales', stock_requested: 'whoManager', approved: 'whoWarehouse', delivered: 'whoNobody', cancelled: 'whoNobody' };
/** What happens next, one sentence. */
export const NEXT: Record<Status, W> = { open: 'nextOpen', stock_requested: 'nextWaiting', approved: 'nextReady', delivered: 'nextDelivered', cancelled: 'nextCancelled' };
export const STAGE_ICON: Record<Status, IconName> = { open: 'file', stock_requested: 'clock', approved: 'truck', delivered: 'check', cancelled: 'x' };
export const stageIndex = (s: Status) => ALL_STAGES.indexOf(s);

/** How long an active order has waited, in whole days (0 for done orders). */
export const waitDays = (o: Order) => (isActive(o) ? Math.max(0, Math.floor((Date.now() - new Date(o.createdAt).getTime()) / 86_400_000)) : 0);
/** The salesperson behind an order (the customer's, from the sample facts), in the page's language. */
export const sellerOf = (o: Order, ar: boolean) => personName(CUSTOMER_FACTS[o.customerId]?.salesperson, ar);
/** The order's invoice, when it has one (sample invoices from the delivered orders). */
export const invoiceOf = (d: Data, o: Order): Invoice | undefined => allInvoices(d).find((i) => i.order?.id === o.id);
/** Lines the warehouse cannot cover now (only while the stock is not yet set aside: open or waiting). */
export const shortLines = (d: Data, o: Order) => (o.status === 'open' || o.status === 'stock_requested'
  ? o.lines.map((l) => ({ l, have: onHand(d, l.itemId, o.warehouseId) })).filter((x) => x.have < x.l.qty) : []);

/** The steps of an order from making it to being paid, and where each one stands. */
export type StepK = 'made' | 'ask' | 'approve' | 'ship' | 'invoice' | 'paid';
export type StepState = 'done' | 'now' | 'later' | 'off';
export const STEP_WORD: Record<StepK, W> = { made: 'stepMade', ask: 'stepAsk', approve: 'stepApprove', ship: 'stepShip', invoice: 'stepInvoice', paid: 'stepPaid' };
export function orderSteps(o: Order, inv: Invoice | undefined): { k: StepK; state: StepState }[] {
  const s = o.status;
  if (s === 'cancelled') return (['made', 'ask', 'approve', 'ship', 'invoice', 'paid'] as StepK[]).map((k) => ({ k, state: k === 'made' ? 'done' : 'off' }));
  const at = s === 'open' ? 1 : s === 'stock_requested' ? 2 : s === 'approved' ? 3 : !inv ? 4 : inv.status === 'paid' ? 6 : 5;
  return (['made', 'ask', 'approve', 'ship', 'invoice', 'paid'] as StepK[]).map((k, i) => ({ k, state: i < at ? 'done' : i === at ? 'now' : 'later' }));
}

/** What happened to the order, oldest first, with a date only where the sample data holds one (never made up, never after today). */
export function useEvents() {
  const { t, ar } = useO2();
  return (d: Data, o: Order) => {
    const who = PEOPLE[o.createdBy];
    const inv = invoiceOf(d, o);
    const out: { at: string | null; text: string; tone?: 'bad' }[] = [{ at: o.createdAt, text: t('evMade', { who: who ? (ar ? who.nameAr : who.name) : '—' }) }];
    if (o.status === 'cancelled') { out.push({ at: null, text: t('evCancelled') }); return out; }
    if (o.requestNumber) out.push({ at: null, text: t('evAsked', { n: o.requestNumber }) });
    if (o.status === 'approved' || o.status === 'delivered') out.push({ at: null, text: t('evApproved') });
    if (o.status === 'delivered') out.push({ at: null, text: t('evShipped') });
    if (inv) out.push({ at: inv.date, text: t('evInvoiced', { n: inv.number }) });
    if (inv && inv.paidAt) out.push({ at: inv.paidAt, text: inv.openMinor > 0 ? t('evPartPaid', { amount: whole(inv.paidMinor) }) : t('evPaid') });
    if (inv && inv.status === 'overdue') out.push({ at: null, text: t('evLate', { amount: whole(inv.openMinor) }), tone: 'bad' });
    return out;
  };
}

/** The customer's money in one verdict (critique: "Owes 82,000 of 250,000 (33%). This order fits."). Limits are sample figures. */
export function CreditVerdict({ o }: { o: Order }) {
  const { t } = useO2();
  const x = CUSTOMER_FACTS[o.customerId];
  if (!x) return <p className="bx-muted">{t('noFacts')}</p>;
  const pct = limitPct(o.customerId);
  const adds = isActive(o);
  const after = x.balanceMinor + (adds ? withVat(o) : 0);
  const afterPct = x.limitMinor ? Math.round((after / x.limitMinor) * 100) : 0;
  const fits = after <= x.limitMinor;
  const w = (n: number) => `${Math.min(100, Math.max(0, x.limitMinor ? (n / x.limitMinor) * 100 : 0))}%`;
  return (
    <div className={`xs-o2-verdict${fits ? '' : ' xs-o2-verdict-over'}`}>
      <p><b>{t('owesOf', { owed: whole(x.balanceMinor), limit: whole(x.limitMinor), pct })}</b> <span className="xs-o2-sample">{t('sampleLimit')}</span></p>
      <span className="xs-o2-meter" role="img" aria-label={adds ? t('meterWithOrder', { pct, after: afterPct }) : t('meterNow', { pct })}>
        <span className="xs-o2-meter-owed" style={{ inlineSize: w(x.balanceMinor) }} />
        {adds ? <span className="xs-o2-meter-this" style={{ inlineSize: w(withVat(o)) }} /> : null}
      </span>
      {adds ? (
        <p className={fits ? undefined : 'bx-bad'}>
          <Icon name={fits ? 'check' : 'alert'} size={14} />
          {fits ? t('fitsAfter', { amount: whole(after), pct: afterPct }) : t('overBy', { amount: whole(after - x.limitMinor) })}
        </p>
      ) : null}
      <p className={x.overdueMinor ? 'bx-bad' : 'bx-muted'}>
        {x.overdueMinor ? <><Icon name="alert" size={14} />{t('lateNote', { amount: whole(x.overdueMinor), n: x.daysLate })}</> : t('nothingLate')}
      </p>
    </div>
  );
}

/** A sortable column header (as SortTh in shared.tsx) that can keep a short label with the full words in `title`. */
export function O2Th<K extends string>({ col, s, press, label, full, num = false, text = false, className }: { col: K; s: SortState<K>; press: (k: K, text?: boolean) => void; label: string; full?: string; num?: boolean; text?: boolean; className?: string }) {
  const { t } = useO2();
  const on = s.k === col;
  return (
    <th scope="col" className={[num ? 'bx-num' : '', className ?? ''].join(' ').trim() || undefined} aria-sort={on ? (s.asc ? 'ascending' : 'descending') : 'none'} title={full}>
      <button type="button" className="xs-o2-sortbtn" onClick={() => press(col, text)} aria-label={t('sortByCol', { col: full ?? label })}>
        {label}<span aria-hidden="true" className={on ? 'xs-o2-sortmark on' : 'xs-o2-sortmark'}>{on ? (s.asc ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  );
}

type LineCol = 'no' | 'item' | 'qty' | 'price' | 'total' | 'have';
/** The order's lines as a table where every column sorts (entry order to start). With `stock`, a column says whether the branch
 *  holds enough (only while that still matters: open or waiting). */
export function O2Lines({ d, o, stock = false }: { d: Data; o: Order; stock?: boolean }) {
  const { t, ar } = useO2();
  const srt = useSort<LineCol>('no', true);
  const check = stock && (o.status === 'open' || o.status === 'stock_requested');
  const rows = srt.by(o.lines.map((l, i) => ({ l, i, it: itemOf(d, l.itemId), have: onHand(d, l.itemId, o.warehouseId) })), (r, k) => (
    k === 'no' ? r.i : k === 'item' ? ((ar ? r.it?.nameAr : r.it?.name) ?? '') : k === 'qty' ? r.l.qty : k === 'price' ? r.l.unitPriceMinor : k === 'have' ? r.have - r.l.qty : r.l.qty * r.l.unitPriceMinor));
  const th = (col: LineCol, label: W, num = false, text = false) => <O2Th col={col} s={srt.s} press={srt.press} label={t(label)} num={num} text={text} />;
  return (
    <div className="bx-tablewrap">
      <table className="bx-table xs-o2-lines">
        <thead><tr>{th('no', 'colNo', true)}{th('item', 'colItem', false, true)}{th('qty', 'colQty', true)}{check ? th('have', 'colStock') : null}{th('price', 'colPrice', true)}{th('total', 'colLineTotal', true)}</tr></thead>
        <tbody>
          {rows.map((r) => {
            const short = r.have < r.l.qty;
            return (
              <tr key={`${r.l.itemId}${r.i}`}>
                <td className="bx-num bx-muted">{r.i + 1}</td>
                <td><b>{ar ? r.it?.nameAr : r.it?.name}</b><span className="xs-o2-sub">{r.it?.sku}</span></td>
                <td className="bx-num">{r.l.qty} <span className="bx-muted">{r.it?.uom}</span></td>
                {check ? <td>{short ? <span className="bx-badge bx-badge-bad"><Icon name="alert" size={12} />{t('shortBy', { n: r.l.qty - r.have })}</span> : <span className="xs-o2-ok"><Icon name="check" size={12} />{t('enoughHave', { n: r.have })}</span>}</td> : null}
                <td className="bx-num">{money(r.l.unitPriceMinor)}</td>
                <td className="bx-num">{money(r.l.qty * r.l.unitPriceMinor)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Subtotal, VAT and total, as a small sum. */
export function O2Totals({ o, part }: { o: Order; part?: string }) {
  const { t } = useO2();
  const vat = withVat(o) - o.totalMinor;
  return (
    <dl className="xs-o2-totals" data-part={part}>
      <div><dt>{t('beforeVat')}</dt><dd className="bx-num">{money(o.totalMinor)}</dd></div>
      <div><dt>{t('vat14')}</dt><dd className="bx-num">{money(vat)}</dd></div>
      <div className="xs-o2-totals-big"><dt>{t('totalVat')}</dt><dd className="bx-num">{money(withVat(o))}</dd></div>
    </dl>
  );
}

/** The history as a short list: a dot, the words and the date when we know it. */
export function O2History({ d, o }: { d: Data; o: Order }) {
  const f = useFmt();
  const { t } = useO2();
  const ev = useEvents()(d, o);
  return (
    <ol className="xs-o2-hist">
      {ev.map((e, i) => <li key={i} className={e.tone === 'bad' ? 'bx-bad' : undefined}><span className="xs-o2-hist-dot" aria-hidden="true" /><span>{e.text}</span><span className="bx-muted bx-small">{e.at ? f.date(e.at) : t('noDate')}</span></li>)}
    </ol>
  );
}

/** Previous / next order buttons (arrows flip in Arabic). */
export function Pager({ d, o, go }: { d: Data; o: Order; go: (to: string) => void }) {
  const { t, ar } = useO2();
  const i = d.orders.findIndex((x) => x.id === o.id);
  const prev = d.orders[i - 1]; const next = d.orders[i + 1];
  return (
    <span className="xs-o2-pager">
      <button type="button" className="bx-icon-btn" disabled={!prev} onClick={() => prev && go(`/bx/sales/orders/${prev.id}`)} aria-label={t('prevOrder')} title={t('prevOrder')}><Icon name={ar ? 'chevEnd' : 'chevStart'} /></button>
      <span className="bx-muted bx-small">{t('nOfM', { a: i + 1, b: d.orders.length })}</span>
      <button type="button" className="bx-icon-btn" disabled={!next} onClick={() => next && go(`/bx/sales/orders/${next.id}`)} aria-label={t('nextOrder')} title={t('nextOrder')}><Icon name={ar ? 'chevStart' : 'chevEnd'} /></button>
    </span>
  );
}
