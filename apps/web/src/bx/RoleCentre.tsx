import { type ReactNode, useState } from 'react';
import { act, BILLS_DUE, CUSTOMER_FACTS, customerOf, type Data, errText, figures, itemOf, lowItems, onHand, PEOPLE, useData, warehouseName } from './data';
import { Icon, type IconName } from './icons';
import { type Go, useFmt, whole } from './Shell';
import { useT } from './words';

// The owner's role centre (after Dynamics 365 Business Central's role centre: behaviour only). A greeting with the count of what needs
// you; one actions bar; five key figures that open the list behind them; the "needs you" list with the decision buttons in place;
// count groups (ongoing sales, purchases, stock work) that open filtered lists; insights with a chart you switch and top customers.

type Need = { key: string; icon: IconName; tone: 'act' | 'bad' | 'plain'; title: ReactNode; meta: ReactNode; actions: ReactNode };

export function RoleCentre({ go }: { go: Go }) {
  const { t } = useT();
  const { d, err, reload } = useData();
  if (!d) return <div className="bx-page"><p className="bx-muted">{err ? t('failed', { why: err }) : t('loading')}</p></div>;
  return <Centre d={d} go={go} reload={reload} />;
}

function Centre({ d, go, reload }: { d: Data; go: Go; reload: () => void }) {
  const { t, ar } = useT();
  const f = useFmt();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [chart, setChart] = useState<'sales' | 'customers'>('sales');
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
      actions: mine ? <span className="bx-muted bx-small">{t('ownRequest')}</span> : <><button type="button" className="bx-btn bx-btn-primary" onClick={() => void decide(r.id, r.number, 'approve')}><Icon name="check" size={16} />{t('approve')}</button><button type="button" className="bx-btn" onClick={() => void decide(r.id, r.number, 'reject')}>{t('reject')}</button></>,
    });
  }
  for (const [id, c] of Object.entries(CUSTOMER_FACTS).filter(([, c]) => c.overdueMinor > 0).sort((a, b) => b[1].daysLate - a[1].daysLate)) {
    needs.push({ key: `late-${id}`, icon: 'alert', tone: 'bad', title: t('lateCustomer', { name: customerOf(d, id)?.name ?? id, days: c.daysLate }), meta: whole(c.overdueMinor), actions: <button type="button" className="bx-btn"><Icon name="send" size={16} />{t('remind')}</button> });
  }
  for (const b of BILLS_DUE) needs.push({ key: `bill-${b.id}`, icon: 'file', tone: 'plain', title: t('billDue', { name: b.name, days: b.inDays }), meta: whole(b.amountMinor), actions: <button type="button" className="bx-btn">{t('pay')}</button> });
  for (const i of lowItems(d)) needs.push({ key: `low-${i.id}`, icon: 'box', tone: 'bad', title: t('lowStock', { item: ar ? i.nameAr : i.name, left: onHand(d, i.id), level: i.reorderLevel ?? 0 }), meta: i.sku, actions: <button type="button" className="bx-btn">{t('order')}</button> });
  if (d.vatDueMinor > 0) {
    const m = d.months[d.months.length - 2]?.month ?? '';
    needs.push({ key: 'vat', icon: 'book', tone: 'plain', title: t('vatDue', { month: m ? f.month(m) : '' }), meta: whole(d.vatDueMinor), actions: <button type="button" className="bx-btn">{t('prepare')}</button> });
  }

  const count = (s: string) => d.orders.filter((o) => o.status === s).length;
  const recentDelivered = d.orders.filter((o) => o.status === 'delivered' && Date.now() - new Date(o.createdAt).getTime() < 14 * 86_400_000).length;
  const cues: { h: 'ongoingSales' | 'ongoingPurchases' | 'stockWork'; items: { k: Parameters<typeof t>[0]; n: number; to?: string; warn?: boolean }[] }[] = [
    { h: 'ongoingSales', items: [{ k: 'cueOpen', n: count('open'), to: '/bx/sales/orders?view=open' }, { k: 'cueWaiting', n: count('stock_requested'), to: '/bx/sales/orders?view=waiting', warn: true }, { k: 'cueToShip', n: count('approved'), to: '/bx/sales/orders?view=ready' }, { k: 'cueToInvoice', n: recentDelivered, to: '/bx/sales/orders?view=delivered' }] },
    { h: 'ongoingPurchases', items: [{ k: 'cueToReceive', n: d.pos.filter((p) => p.status === 'ordered').length }, { k: 'cueBills', n: BILLS_DUE.length }] },
    { h: 'stockWork', items: [{ k: 'cueRequests', n: d.reqs.filter((r) => r.status === 'submitted').length, warn: true }, { k: 'cueReady', n: d.reqs.filter((r) => r.status === 'approved').length }, { k: 'cueLow', n: lowItems(d).length, warn: true }] },
  ];

  // Top customers this quarter, from the orders (live and history).
  const q = Date.now() - 92 * 86_400_000;
  const byCust = new Map<string, number>();
  for (const o of d.orders) if (o.status !== 'cancelled' && new Date(o.createdAt).getTime() >= q) byCust.set(o.customerId, (byCust.get(o.customerId) ?? 0) + o.totalMinor);
  const top = [...byCust.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const topSum = top.reduce((s, [, v]) => s + v, 0) || 1;
  const maxMonth = Math.max(1, ...d.months.map((m) => m.sales));

  const kpis: { label: string; value: string; sub: ReactNode; tone?: 'good' | 'bad'; to?: string }[] = [
    { label: t('cash'), value: whole(fig.cash), sub: t('cashSub', { amount: whole(fig.afterOpen) }) },
    { label: t('salesMonth'), value: whole(fig.salesNow), sub: fig.salesChange === null ? '' : <><span className={fig.salesChange >= 0 ? 'bx-good' : 'bx-bad'}>{fig.salesChange >= 0 ? '▲' : '▼'} {Math.abs(fig.salesChange)}%</span> {t('vsLast')}</>, to: '/bx/sales/orders' },
    { label: t('grossMargin'), value: fig.margin === null ? '—' : `${fig.margin}%`, sub: t('grossSub', { amount: whole(fig.gp) }) },
    { label: t('owedToYou'), value: whole(fig.owedIn), sub: <span className="bx-bad">{t('overdue', { amount: whole(fig.overdueIn) })}</span>, tone: 'bad' },
    { label: t('youOwe'), value: whole(fig.owedOut), sub: t('dueWeek', { amount: whole(fig.dueWeek) }) },
  ];

  return (
    <div className="bx-page bx-rc">
      <header className="bx-rc-head">
        <div>
          <h1 className="bx-h1">{t('hello', { name: ar ? 'ليلى' : 'Layla' })}</h1>
          <p className="bx-lead">{needs.length === 0 ? t('needsNone') : needs.length === 1 ? t('needsOne') : t('needsCount', { n: needs.length })}</p>
        </div>
        <span className="bx-muted bx-small">{f.date(new Date().toISOString())}</span>
      </header>

      <div className="bx-cmd" role="toolbar" aria-label={t('more')}>
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders')}><Icon name="plus" size={16} />{t('newSalesOrder')}</button>
        <button type="button" className="bx-btn bx-btn-ghost"><Icon name="plus" size={16} />{t('newPurchaseOrder')}</button>
        <button type="button" className="bx-btn bx-btn-ghost"><Icon name="truck" size={16} />{t('receiveGoods')}</button>
        <button type="button" className="bx-btn bx-btn-ghost"><Icon name="box" size={16} />{t('askStock')}</button>
        <button type="button" className="bx-btn bx-btn-ghost"><Icon name="wallet" size={16} />{t('recordPayment')}</button>
        <span className="bx-cmd-gap" />
        <button type="button" className="bx-btn bx-btn-ghost"><Icon name="chart" size={16} />{t('allReports')}</button>
      </div>

      {msg ? <p className={msg.ok ? 'bx-note bx-note-ok' : 'bx-note bx-note-bad'} role="status">{msg.text}</p> : null}

      <section className="bx-kpis" aria-label={t('insights')}>
        {kpis.map((k) => {
          const inner = <><span className="bx-kpi-label">{k.label}</span><span className="bx-kpi-value">{k.value}</span><span className="bx-kpi-sub">{k.sub}</span></>;
          return k.to ? <a key={k.label} href={k.to} className="bx-kpi bx-kpi-link" onClick={(e) => { e.preventDefault(); go(k.to!); }}>{inner}</a> : <div key={k.label} className="bx-kpi">{inner}</div>;
        })}
      </section>

      <div className="bx-rc-grid">
        <section className="bx-panel" aria-labelledby="bx-needs-h">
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

        <aside className="bx-cues">
          {cues.map((g) => (
            <section key={g.h} className="bx-panel bx-cue-group">
              <h2 className="bx-h3">{t(g.h)}</h2>
              <div className="bx-cue-grid">
                {g.items.map((c) => {
                  const inner = <><span className={`bx-cue-n${c.warn && c.n ? ' bx-cue-warn' : ''}`}>{c.n}</span><span className="bx-cue-label">{t(c.k)}</span></>;
                  return c.to ? <a key={c.k} href={c.to} className="bx-cue bx-cue-link" onClick={(e) => { e.preventDefault(); go(c.to!); }}>{inner}</a> : <div key={c.k} className="bx-cue">{inner}</div>;
                })}
              </div>
            </section>
          ))}
        </aside>
      </div>

      <section className="bx-panel bx-insights" aria-labelledby="bx-ins-h">
        <header className="bx-panel-head">
          <h2 id="bx-ins-h" className="bx-h2">{t('insights')}</h2>
          <span className="bx-seg" role="group" aria-label={t('view')}>
            <button type="button" aria-pressed={chart === 'sales'} onClick={() => setChart('sales')}>{t('chartSales')}</button>
            <button type="button" aria-pressed={chart === 'customers'} onClick={() => setChart('customers')}>{t('chartCustomers')}</button>
          </span>
        </header>
        <div className="bx-ins-grid">
          {chart === 'sales' ? (
            <figure className="bx-chart" aria-label={t('chartSales')}>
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
          ) : (
            <table className="bx-table bx-top">
              <caption className="bx-sr">{t('topCustomers')}</caption>
              <thead><tr><th scope="col">{t('customer')}</th><th scope="col" className="bx-num">{t('amount')}</th><th scope="col" className="bx-num">{t('share')}</th></tr></thead>
              <tbody>
                {top.map(([id, v]) => (
                  <tr key={id}><td>{customerOf(d, id)?.name ?? id}</td><td className="bx-num">{whole(v)}</td><td className="bx-num"><span className="bx-share"><i style={{ inlineSize: `${(v / topSum) * 100}%` }} /></span>{Math.round((v / topSum) * 100)}%</td></tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="bx-ins-side">
            <h3 className="bx-h3">{t('topCustomers')}</h3>
            <ol className="bx-rank">
              {top.slice(0, 4).map(([id, v], i) => <li key={id}><span className="bx-rank-n">{i + 1}</span><span className="bx-rank-name">{customerOf(d, id)?.name ?? id}</span><span className="bx-num">{whole(v)}</span></li>)}
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}
