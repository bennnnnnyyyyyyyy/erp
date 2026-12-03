import { useLiveReports } from './live/reports';
import { useContext } from 'react';
import { SessionContext } from '../session';
import { type ReactNode, useRef, useState } from 'react';
import { act, customerOf, type Data, errText, figures, itemOf, onHand, PEOPLE, stockVerdict, useData, warehouseName , SAMPLE } from './data';
import { Icon, type IconName } from './icons';
import { useLabChoice } from '../lib/labChoice';
import { moneyState, useLiveMoney } from './live/money';
import { allCustFacts, billsDue, liveSales, useLiveSales } from './live/sales';
import { type Go, useFmt, whole } from './Shell';
import { useT } from './words';
import { useW } from './alt/kit';
import { HW2 } from './alt/home/wordsIJK';
import './alt/home/h3.css';
import './alt/home/h4.css';

// The owner's role centre (after Dynamics 365 Business Central's role centre: behaviour only). A greeting with the count of what needs
// you; one actions bar; five key figures that open the list behind them; the "needs you" list with the decision buttons in place;
// count groups (ongoing sales, purchases, stock work) that open filtered lists; insights with a chart you switch and top customers.

const VERSIONS = ['A', 'B', 'C', 'D', 'E'] as const;
type Need = { key: string; icon: IconName; tone: 'act' | 'bad' | 'plain'; title: ReactNode; meta: ReactNode; actions: ReactNode };

export function RoleCentre({ go }: { go: Go }) {
  const { t } = useT();
  const { d, err, reload } = useData();
  // Real data: the money parts (owed to you, you owe, who is late, bills due) come from the open items (bx/live/sales.ts); this draws
  // the page again when they come. The sample build keeps its sample facts.
  useLiveSales();
  useLiveMoney();
  if (!d) return <div className="bx-page"><p className="bx-muted">{err ? t('failed', { why: err }) : t('loading')}</p></div>;
  return <Centre d={d} go={go} reload={reload} />;
}

function Centre({ d, go, reload }: { d: Data; go: Go; reload: () => void }) {
  const { t, ar } = useT();
  const f = useFmt();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [chart, setChart] = useState<'sales' | 'customers'>('sales');
  const version = useLabChoice('bxhome', VERSIONS, 'A');
  const w = useW(HW2).t;
  const insRef = useRef<HTMLElement>(null);
  const fig = figures(d);
  const me = 'u1';
  const decide = async (id: string, n: string, a: 'approve' | 'reject') => {
    try { await act.decide(id, a); setMsg({ ok: true, text: t(a === 'approve' ? 'approvedMsg' : 'rejectedMsg', { n }) }); } catch (e) { setMsg({ ok: false, text: t('failed', { why: errText(e) }) }); }
    reload();
  };

  const needs: Need[] = [];
  for (const r of d.reqs.filter((x) => x.status === 'submitted')) {
    const p = PEOPLE[r.requesterId];
    const mine = r.requesterId === me;
    needs.push({
      key: r.id, icon: 'box', tone: 'act',
      title: <>{t('stockReq', { n: r.number })} · {r.lines.map((l) => `${l.qty} × ${ar ? itemOf(d, l.itemId)?.nameAr : itemOf(d, l.itemId)?.name}`).join('، ')}</>,
      meta: <>{t('byWho', { who: p ? (ar ? p.nameAr : p.name) : r.requesterName, where: warehouseName(d, r.warehouseId) })}{r.reason ? ` · ${r.reason}` : ''}</>,
      actions: mine ? <span className="bx-muted bx-small">{t('ownRequest')}</span> : <><button type="button" className="bx-btn bx-btn-yes" onClick={() => void decide(r.id, r.number, 'approve')}><Icon name="check" size={16} />{t('approve')}</button><button type="button" className="bx-btn bx-btn-no" onClick={() => void decide(r.id, r.number, 'reject')}><Icon name="x" size={16} />{t('reject')}</button></>,
    });
  }
  for (const [id, c] of allCustFacts().filter(([, c]) => c.overdueMinor > 0).sort((a, b) => b[1].daysLate - a[1].daysLate)) {
    needs.push({ key: `late-${id}`, icon: 'alert', tone: 'bad', title: t('lateCustomer', { name: customerOf(d, id)?.name ?? id, days: c.daysLate }), meta: whole(c.overdueMinor), actions: <button type="button" className="bx-btn" onClick={() => go(`/bx/sales/customers/${id}`)}><Icon name="send" size={16} />{t('remind')}</button> });
  }
  const bills = billsDue(d);
  for (const b of bills) needs.push({ key: `bill-${b.id}`, icon: 'file', tone: b.inDays < 0 ? 'bad' : 'plain', title: b.inDays < 0 ? w('billLate', { name: b.name, days: -b.inDays }) : b.inDays === 0 ? w('billToday', { name: b.name }) : t('billDue', { name: b.name, days: b.inDays }), meta: whole(b.amountMinor), actions: <button type="button" className="bx-btn" onClick={() => go(`/bx/buy/suppliers/${b.id}`)}>{t('pay')}</button> });
  // Stock problems by the one verdict (stockVerdict): out, at or below the reorder level, or lasting less than the lead time.
  const problems = d.items.filter((i) => onHand(d, i.id) <= 0 || stockVerdict(d, i.id).v === 'problem');
  for (const i of problems) {
    const left = onHand(d, i.id), { days, lead } = stockVerdict(d, i.id), item = ar ? i.nameAr : i.name;
    const title = left > 0 && !(i.reorderLevel !== null && left <= i.reorderLevel) && days !== null ? t('soonStock', { item, left, days, lead }) : t('lowStock', { item, left, level: i.reorderLevel ?? 0 });
    needs.push({ key: `low-${i.id}`, icon: 'box', tone: 'bad', title, meta: i.sku, actions: <button type="button" className="bx-btn" onClick={() => go('/bx/buy/orders')}>{t('order')}</button> });
  }
  if (d.vatDueMinor > 0) {
    const m = d.months[d.months.length - 2]?.month ?? '';
    needs.push({ key: 'vat', icon: 'book', tone: 'plain', title: t('vatDue', { month: m ? f.month(m) : '' }), meta: whole(d.vatDueMinor), actions: <button type="button" className="bx-btn" onClick={() => go(m ? `/bx/acc/vat/${m}` : '/bx/acc/vat')}>{t('prepare')}</button> });
  }

  const count = (s: string) => d.orders.filter((o) => o.status === s).length;
  const recentDelivered = d.orders.filter((o) => o.status === 'delivered' && Date.now() - new Date(o.createdAt).getTime() < 14 * 86_400_000).length;
  const cues: { h: 'ongoingSales' | 'ongoingPurchases' | 'stockWork'; items: { k: Parameters<typeof t>[0]; n: number; to?: string; warn?: boolean; bad?: boolean }[] }[] = [
    { h: 'ongoingSales', items: [{ k: 'cueOpen', n: count('open'), to: '/bx/sales/orders?view=open' }, { k: 'cueWaiting', n: count('stock_requested'), to: '/bx/sales/orders?view=waiting', warn: true }, { k: 'cueToShip', n: count('approved'), to: '/bx/sales/orders?view=ready' }, { k: 'cueToInvoice', n: recentDelivered, to: '/bx/sales/orders?view=delivered' }] },
    { h: 'ongoingPurchases', items: [{ k: 'cueToReceive', n: d.pos.filter((p) => p.status === 'ordered').length, to: '/bx/buy/orders?view=ordered' }, { k: 'cueBills', n: bills.length, to: '/bx/buy/bills' }] },
    { h: 'stockWork', items: [{ k: 'cueRequests', n: d.reqs.filter((r) => r.status === 'submitted').length, warn: true, to: '/bx/stock/requests?view=submitted' }, { k: 'cueReady', n: d.reqs.filter((r) => r.status === 'approved').length, to: '/bx/stock/requests?view=approved' }, { k: 'cueLow', n: problems.length, bad: true, to: '/bx/stock/items?view=low' }] },
  ];

  // Top customers this quarter, from the orders (live and history).
  const q = Date.now() - 92 * 86_400_000;
  const byCust = new Map<string, number>();
  for (const o of d.orders) if (o.status !== 'cancelled' && new Date(o.createdAt).getTime() >= q) byCust.set(o.customerId, (byCust.get(o.customerId) ?? 0) + o.totalMinor);
  const top = [...byCust.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const topSum = top.reduce((s, [, v]) => s + v, 0) || 1;
  const maxMonth = Math.max(1, ...d.months.map((m) => m.sales));

  // On real data the margin is the year's, from the gross margin report (sold items' revenue and cost), the same figure as Reports.
  const lr = useLiveReports().r;
  const mi = lr?.margin?.items ?? null;
  const yearMargin = mi ? (() => { const rev = mi.reduce((s, x) => s + x.revenueMinor, 0); const gp = mi.reduce((s, x) => s + x.marginMinor, 0); return { gp, pct: rev ? Math.round((gp / rev) * 100) : null }; })() : null;
  const kpis: { label: string; value: string; sub: ReactNode; tone?: 'good' | 'bad'; to?: string }[] = [
    { label: t('cash'), value: whole(fig.cash), sub: t('cashSub', { amount: whole(fig.afterOpen) }), to: '/bx/money/bank' },
    { label: t('salesMonth'), value: whole(fig.salesNow), sub: !SAMPLE && fig.salesNow === 0 ? t('salesNoneYet') : fig.salesChange === null ? w('salesNoLast') : fig.salesChange === 0 ? w('salesSame') : <><span className={fig.salesChange > 0 ? 'bx-good' : 'bx-bad'}>{fig.salesChange > 0 ? '▲' : '▼'} {Math.abs(fig.salesChange)}%</span> {t(SAMPLE ? 'vsLast' : 'vsSameDays')}</>, to: '/bx/sales/orders' },
    SAMPLE || !yearMargin ? { label: t('grossMargin'), value: fig.margin === null ? '—' : `${fig.margin}%`, sub: t('grossSub', { amount: whole(fig.gp) }), to: '/bx/reports/income' } : { label: t('grossMargin'), value: yearMargin.pct === null ? '—' : `${yearMargin.pct}%`, sub: t('marginYear', { amount: whole(yearMargin.gp) }), to: '/bx/reports/margin' },
    fig.knownIn
      ? { label: t('owedToYou'), value: whole(fig.owedIn), sub: fig.overdueIn > 0 ? <span className="bx-bad">{t('overdue', { amount: whole(fig.overdueIn) })}</span> : w('noneLate'), tone: fig.overdueIn > 0 ? 'bad' : undefined, to: '/bx/sales/invoices' }
      : { label: t('owedToYou'), value: '—', sub: liveSales().status === 'ready' ? w('notRead') : t('loading'), to: '/bx/sales/invoices' },
    fig.knownOut
      // Real data: what is late is said apart from what falls due this week (all of it late read as "due this week": tester).
      ? { label: t('youOwe'), value: whole(fig.owedOut), sub: fig.lateOut > 0 ? <span className="bx-bad">{t('oweLateWeek', { late: whole(fig.lateOut), week: whole(Math.max(0, fig.dueWeek - fig.lateOut)) })}</span> : t('dueWeek', { amount: whole(fig.dueWeek) }), tone: fig.lateOut > 0 ? 'bad' : undefined, to: '/bx/buy/bills' }
      : { label: t('youOwe'), value: '—', sub: moneyState().state === 'ready' ? w('notRead') : t('loading'), to: '/bx/buy/bills' },
  ];

  // The parts every version is built from (Design Lab part names: bxhome.<part>).
  const part = (id: string) => ({ 'data-part': `bxhome.${id}` });
  const person = PEOPLE[me];
  const sess = useContext(SessionContext);
  // On real data the greeting uses the signed-in person (their name, else the start of their email); the sample build uses its person.
  const real = sess?.session;
  const hello = (real ? real.name || real.email.split('@')[0] : (ar ? person?.nameAr : person?.name))?.split(' ')[0] ?? '';
  const lead = needs.length === 0 ? t('needsNone') : needs.length === 1 ? t('needsOne') : t('needsCount', { n: needs.length });
  const head = (
    <header className="bx-rc-head" {...part('head')}>
      <div><h1 className="bx-h1">{t(new Date().getHours() < 12 ? 'hello' : new Date().getHours() < 18 ? 'helloAfternoon' : 'helloEvening', { name: hello })}</h1><p className="bx-lead">{lead}</p></div>
      <span className="bx-muted bx-small"><bdi>{f.date(new Date().toISOString())}</bdi></span>
    </header>
  );
  const actionList: { k: Parameters<typeof t>[0]; icon: IconName; primary?: boolean; to?: string }[] = [
    { k: 'newSalesOrder', icon: 'plus', primary: true, to: '/bx/sales/orders/new' }, { k: 'newPurchaseOrder', icon: 'plus', to: SAMPLE ? '/bx/soon/newPurchaseOrder' : '/bx/buy/orders/new' }, { k: 'receiveGoods', icon: 'truck', to: '/bx/buy/orders' },
    { k: 'askStock', icon: 'box', to: '/bx/stock/requests' }, { k: 'recordPayment', icon: 'wallet', to: '/bx/soon/recordPayment' },
  ];
  const actions = (
    <div className="bx-cmd" role="toolbar" aria-label={t('more')} {...part('actions')}>
      {actionList.map((a) => <button key={a.k} type="button" className={a.primary ? 'bx-btn bx-btn-primary' : 'bx-btn bx-btn-ghost'} onClick={a.to ? () => go(a.to!) : undefined}><Icon name={a.icon} size={16} />{t(a.k)}</button>)}
      <span className="bx-cmd-gap" />
      {version === 'E' ? null : <button type="button" className="bx-btn bx-btn-ghost" onClick={() => insRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><Icon name="chevDown" size={16} />{t('insights')}</button>}
      <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/reports')}><Icon name="chart" size={16} />{t('allReports')}</button>
    </div>
  );
  const note = msg ? <p className={msg.ok ? 'bx-note bx-note-ok' : 'bx-note bx-note-bad'} role="status">{msg.text}</p> : null;
  const kpiCard = (k: (typeof kpis)[number], extra?: ReactNode) => {
    const inner = <><span className="bx-kpi-label">{k.label}</span><span className="bx-kpi-value">{k.value}</span><span className="bx-kpi-sub">{k.sub}</span>{extra}</>;
    return k.to ? <a key={k.label} href={k.to} className="bx-kpi bx-kpi-link" onClick={(e) => { e.preventDefault(); go(k.to!); }}>{inner}</a> : <div key={k.label} className="bx-kpi">{inner}</div>;
  };
  const kpiRow = <section className="bx-kpis" aria-label={t('insights')} {...part('kpis')}>{kpis.map((k) => kpiCard(k))}</section>;
  const kpiStrip = (
    <section className="bx-strip" aria-label={t('insights')} {...part('kpis')}>
      {kpis.map((k) => <div key={k.label} className="bx-strip-item"><span className="bx-kpi-label">{k.label}</span><span className="bx-strip-v">{k.value}</span><span className="bx-kpi-sub">{k.sub}</span></div>)}
    </section>
  );
  const needList = (compact = false) => (
    <section className={`bx-panel${compact ? ' bx-needs-compact' : ''}`} aria-labelledby="bx-needs-h" {...part('needs')}>
      <header className="bx-panel-head"><h2 id="bx-needs-h" className="bx-h2">{t('needsYou')} <span className="bx-count">{needs.length}</span></h2></header>
      <ul className="bx-needs">
        {needs.map((n) => (
          <li key={n.key} className={`bx-need bx-need-${n.tone}`}>
            <span className="bx-need-ic"><Icon name={n.icon} size={18} /></span>
            <span className="bx-need-text"><span className="bx-need-title">{n.title}</span><span className="bx-need-meta">{n.meta}</span></span>
            <span className="bx-need-acts">{n.actions}</span>
          </li>
        ))}
      </ul>
    </section>
  );
  const cueTile = (c: (typeof cues)[number]['items'][number]) => {
    const inner = <><span className={`bx-cue-n${c.warn && c.n ? ' bx-cue-warn' : ''}${c.bad && c.n ? ' xh3-a-cue-bad' : ''}`}>{c.n}</span><span className="bx-cue-label">{t(c.k)}</span></>;
    const cls = `bx-cue${c.n === 0 ? ' xh3-a-cue-zero' : ''}`;
    return c.to ? <a key={c.k} href={c.to} className={`${cls} bx-cue-link`} onClick={(e) => { e.preventDefault(); go(c.to!); }}>{inner}</a> : <div key={c.k} className={cls}>{inner}</div>;
  };
  const cueGroups = (
    <aside className="bx-cues" {...part('cues')}>
      {cues.map((g) => <section key={g.h} className="bx-panel bx-cue-group"><h2 className="bx-h3">{t(g.h)}</h2><div className="bx-cue-grid">{g.items.map(cueTile)}</div></section>)}
    </aside>
  );
  const cueBand = (
    <section className="bx-cueband" {...part('cues')}>
      {cues.map((g) => <div key={g.h} className="bx-cueband-group"><h2 className="bx-h3">{t(g.h)}</h2><div className="bx-cueband-row">{g.items.map(cueTile)}</div></div>)}
    </section>
  );
  const salesChart = (tall = true) => (
    <figure className={`bx-chart${tall ? '' : ' bx-chart-small'}`} aria-label={t('chartSales')}>
      <ul>
        {d.months.map((m) => (
          <li key={m.month}>
            <span className="bx-chart-v">{m.sales ? `${Math.round(m.sales / 100000)}k` : '—'}</span>
            <span className="bx-chart-col"><span className="bx-chart-bar" style={{ blockSize: `${Math.max(1, (m.sales / maxMonth) * 100)}%` }} /><span className="bx-chart-bar bx-chart-cost" style={{ blockSize: `${Math.max(0, (m.cogs / maxMonth) * 100)}%` }} /></span>
            <span className="bx-chart-m">{f.month(m.month)}</span>
          </li>
        ))}
      </ul>
      <figcaption className="bx-legend"><span><i className="bx-lg-sales" />{t('sales')}</span><span><i className="bx-lg-cost" />{t('costOfGoods')}</span></figcaption>
    </figure>
  );
  const topTable = (
    <table className="bx-table bx-top">
      <caption className="bx-sr">{t('topCustomers')}</caption>
      <thead><tr><th scope="col">{t('customer')}</th><th scope="col" className="bx-num">{t('amount')}</th><th scope="col" className="bx-num">{t('share')}</th></tr></thead>
      <tbody>{top.map(([id, v]) => <tr key={id}><td>{customerOf(d, id)?.name ?? id}</td><td className="bx-num">{whole(v)}</td><td className="bx-num"><span className="bx-share"><i style={{ inlineSize: `${(v / topSum) * 100}%` }} /></span>{Math.round((v / topSum) * 100)}%</td></tr>)}</tbody>
    </table>
  );
  const rank = (
    <div className="bx-ins-side">
      <h3 className="bx-h3">{t('topCustomers')}</h3>
      <ol className="bx-rank">{top.slice(0, 4).map(([id, v], i) => <li key={id}><span className="bx-rank-n">{i + 1}</span><span className="bx-rank-name">{customerOf(d, id)?.name ?? id}</span><span className="bx-num">{whole(v)}</span></li>)}</ol>
    </div>
  );
  const insights = (
    <section ref={insRef} className="bx-panel bx-insights" aria-labelledby="bx-ins-h" {...part('insights')}>
      <header className="bx-panel-head">
        <h2 id="bx-ins-h" className="bx-h2">{t('insights')}</h2>
        <span className="bx-seg" role="group" aria-label={t('view')}>
          <button type="button" aria-pressed={chart === 'sales'} onClick={() => setChart('sales')}>{t('chartSales')}</button>
          <button type="button" aria-pressed={chart === 'customers'} onClick={() => setChart('customers')}>{t('chartCustomers')}</button>
        </span>
      </header>
      <div className="bx-ins-grid">{chart === 'sales' ? salesChart() : topTable}{rank}</div>
    </section>
  );
  // E: each key figure with its own small chart (sales by month as a mini bar row; the others as one bar of their parts).
  const mini = (vals: number[], tone?: 'bad') => { const mx = Math.max(1, ...vals); return <span className={`bx-mini${tone ? ' bx-mini-bad' : ''}`} aria-hidden="true">{vals.map((v, i) => <i key={i} style={{ blockSize: `${Math.max(6, (v / mx) * 100)}%` }} />)}</span>; };
  const split = (a: number, b: number) => <span className="bx-split" aria-hidden="true"><i style={{ inlineSize: `${(a / Math.max(1, a + b)) * 100}%` }} /></span>;
  const moneyCol = (
    <section className="bx-col" {...part('kpis')}>
      <h2 className="bx-h2 bx-col-h"><Icon name="coin" />{t('money')}</h2>
      {kpiCard(kpis[0]!, split(fig.cash, Math.max(0, fig.owedOut)))}
      {kpiCard(kpis[1]!, mini(d.months.map((m) => m.sales)))}
      {kpiCard(kpis[2]!, mini(d.months.map((m) => m.sales - m.cogs)))}
      {kpiCard(kpis[3]!, split(fig.overdueIn, Math.max(0, fig.owedIn - fig.overdueIn)))}
      {kpiCard(kpis[4]!, split(fig.dueWeek, Math.max(0, fig.owedOut - fig.dueWeek)))}
    </section>
  );

  let body: ReactNode;
  if (version === 'B') {
    // B: the headline, quick links as text, the cue tiles first, then the figures, then insights; the "needs you" list last.
    body = <>{head}{actions}{note}{cueBand}{kpiRow}<div className="bx-two">{insights}{needList(true)}</div></>;
  } else if (version === 'C') {
    // C: figures and the chart on top, "needs you" as a narrow side column.
    body = <>{head}{actions}{note}<div className="bx-c-grid"><div className="bx-c-main">{kpiRow}{insights}{cueGroups}</div><div className="bx-c-side">{needList(true)}</div></div></>;
  } else if (version === 'D') {
    // D: "needs you" first as the action list, the figures as one slim strip above it, counts and insights after.
    body = <>{head}{kpiStrip}{note}{needList()}{actions}{cueBand}{insights}</>;
  } else if (version === 'E') {
    // E: two columns: money on the left (each figure with its own small chart), operations on the right.
    body = <>{head}{actions}{note}<div className="bx-e-grid">{moneyCol}<section className="bx-col" {...part('needs')}><h2 className="bx-h2 bx-col-h"><Icon name="box" />{t('operations')}</h2>{needList()}{cueGroups}</section></div></>;
  } else {
    body = <>{head}{actions}{note}{kpiRow}<div className="bx-rc-grid">{needList()}{cueGroups}</div>{insights}</>;
  }
  return <div className={`bx-page bx-rc bx-rc-${version.toLowerCase()} xh3-a`}>{body}</div>;
}
