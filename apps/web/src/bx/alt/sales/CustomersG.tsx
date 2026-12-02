import { useState } from 'react';
import { Icon } from '../../icons';
import { Spark } from '../../kit/viz';
import { useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { type AltProps, useW } from '../kit';
import { facts, Lnk, orderProfit, withVat } from './shared';
import { SW } from './words';

// Customers, version G: ranked by sales, in A, B and C classes (after SAP's ABC analysis of customers: behaviour only). The few
// customers that make most of the sales are class A, the next are B, the long tail C. A Pareto chart shows each customer's sales
// and the running share; the class limits can be changed on the page and everything re-ranks at once. Each row has the last six
// months as a small line and the gross margin.
type Cls = 'A' | 'B' | 'C';

export function CustomersG({ d, go }: AltProps) {
  const { t } = useW(SW);
  const f = useFmt();
  const [aCut, setACut] = useState(70);
  const [bCut, setBCut] = useState(90);
  const [only, setOnly] = useState<Cls | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const months = Array.from({ length: 6 }, (_, k) => { const x = new Date(); x.setDate(1); x.setMonth(x.getMonth() - (5 - k)); return x.toISOString().slice(0, 7); });
  const ranked = d.customers.map((c) => {
    const orders = d.orders.filter((o) => o.customerId === c.id && o.status !== 'cancelled');
    const sales = orders.reduce((s, o) => s + withVat(o), 0);
    const net = orders.reduce((s, o) => s + o.totalMinor, 0);
    const gp = orders.reduce((s, o) => s + orderProfit(o), 0);
    return { c, sales, margin: net ? Math.round((gp / net) * 100) : 0, orders: orders.length, spark: months.map((m) => orders.filter((o) => o.createdAt.startsWith(m)).reduce((s, o) => s + withVat(o), 0)) };
  }).sort((a, b) => b.sales - a.sales);
  const total = ranked.reduce((s, r) => s + r.sales, 0) || 1;
  let run = 0;
  const rows = ranked.map((r) => { const before = run; run += r.sales; const cum = Math.round((run / total) * 100); const cls: Cls = (before / total) * 100 < aCut ? 'A' : (before / total) * 100 < bCut ? 'B' : 'C'; return { ...r, share: Math.round((r.sales / total) * 100), cum, cls }; });
  const shown = rows.filter((r) => !only || r.cls === only);
  const byCls = (k: Cls) => rows.filter((r) => r.cls === k);
  const setA = (v: number) => { const n = Math.min(95, Math.max(5, v)); setACut(n); if (bCut <= n) setBCut(Math.min(99, n + 5)); };
  const setB = (v: number) => setBCut(Math.min(99, Math.max(aCut + 1, v)));

  // The Pareto chart: bars for each customer's sales, a line for the running share, dashed lines at the class limits.
  const W = 100; const H = 40; const bw = W / Math.max(1, rows.length);
  const maxSales = Math.max(1, ...rows.map((r) => r.sales));
  const pts = rows.map((r, i) => `${i * bw + bw / 2},${H - (r.cum / 100) * H}`).join(' ');
  return (
    <div className="bx-page bx-wide xsl-page">
      <header data-part="bxcustomers.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('customers') }]} />
        <div className="xsl-title"><h1 className="bx-h1">{t('customers')}</h1><span className="bx-muted">· {t('abcTitle')}</span></div>
        <p className="bx-muted">{t('abcLead')}</p>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxcustomers.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/customers')}><Icon name="plus" size={16} />{t('newCustomer')}</button>
        <span className="bx-cmd-gap" />
        <label className="bx-f xsl-f-inline"><span>{t('aUpTo')}</span><input type="number" min={5} max={95} value={aCut} onChange={(e) => setA(Number(e.target.value) || 0)} className="xsl-pct" /></label>
        <label className="bx-f xsl-f-inline"><span>{t('bUpTo')}</span><input type="number" min={aCut + 1} max={99} value={bCut} onChange={(e) => setB(Number(e.target.value) || 0)} className="xsl-pct" /></label>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => { setACut(70); setBCut(90); }}>{t('resetLimits')}</button>
      </div>
      <div className="xsl-abc-band" data-part="bxcustomers.band">
        {(['A', 'B', 'C'] as const).map((k) => {
          const l = byCls(k); const s = l.reduce((n, r) => n + r.sales, 0);
          return (
            <button key={k} type="button" className={`xsl-abc-tile xsl-abc-${k}`} aria-pressed={only === k} onClick={() => setOnly(only === k ? null : k)}>
              <span className="xsl-abc-letter" aria-hidden="true">{k}</span>
              <span><b>{t(k === 'A' ? 'classA' : k === 'B' ? 'classB' : 'classC')}</b><small>{t('clsLine', { n: l.length, share: Math.round((s / total) * 100) })}</small></span>
              <b className="bx-num">{whole(s)}</b>
            </button>
          );
        })}
      </div>
      <section className="bx-panel xsl-pad" data-part="bxcustomers.side" aria-label={t('pareto')}>
        <h2 className="bx-h3">{t('pareto')}</h2>
        <svg className="xsl-pareto" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={t('paretoAbout')}>
          {[aCut, bCut].map((p) => <line key={p} x1={0} x2={W} y1={H - (p / 100) * H} y2={H - (p / 100) * H} className="xsl-pareto-cut" />)}
          {rows.map((r, i) => <rect key={r.c.id} x={i * bw + bw * 0.15} width={bw * 0.7} y={H - (r.sales / maxSales) * H * 0.95} height={(r.sales / maxSales) * H * 0.95} className={`xsl-pareto-bar xsl-pb-${r.cls}${sel === r.c.id ? ' on' : ''}`}><title>{`${r.c.name}: ${whole(r.sales)} (${r.cls})`}</title></rect>)}
          <polyline points={pts} className="xsl-pareto-line" />
        </svg>
        <div className="xsl-pareto-x">{rows.map((r) => <span key={r.c.id} title={r.c.name}>{r.cls}</span>)}</div>
        <p className="bx-legend"><span><i className="xsl-k-A" />{t('classA')}</span><span><i className="xsl-k-B" />{t('classB')}</span><span><i className="xsl-k-C" />{t('classC')}</span><span><i className="xsl-k-line" />{t('runningShare')}</span></p>
      </section>
      <section className="bx-panel bx-tablewrap" data-part="bxcustomers.table">
        <table className="bx-table bx-table-rows">
          <thead><tr><th scope="col">#</th><th scope="col">{t('classWord')}</th><th scope="col">{t('customer')}</th><th scope="col" className="bx-num">{t('sales')}</th><th scope="col" className="bx-num">{t('shareWord')}</th><th scope="col" className="bx-num">{t('runningShare')}</th><th scope="col">{t('sixMonths')}</th><th scope="col" className="bx-num">{t('margin')}</th><th scope="col" className="bx-num">{t('balance')}</th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.c.id} className={sel === r.c.id ? 'sel' : undefined} onMouseEnter={() => setSel(r.c.id)} onFocus={() => setSel(r.c.id)} onClick={() => go(`/bx/sales/customers/${r.c.id}`)}>
                <td className="bx-muted">{rows.indexOf(r) + 1}</td>
                <td><span className={`xsl-cls xsl-cls-${r.cls}`}>{r.cls}<span className="bx-sr"> {t(r.cls === 'A' ? 'classA' : r.cls === 'B' ? 'classB' : 'classC')}</span></span></td>
                <td><Lnk to={`/bx/sales/customers/${r.c.id}`} go={go}>{r.c.name}</Lnk><span className="xsl-sub">{t('ordersN', { n: r.orders })}</span></td>
                <td className="bx-num"><b>{whole(r.sales)}</b></td>
                <td className="bx-num">{r.share}%</td>
                <td className="bx-num">{r.cum}%</td>
                <td className="xsl-sparkcell" title={months.map((m, i) => `${f.month(m)}: ${whole(r.spark[i] ?? 0)}`).join(' · ')}><Spark values={r.spark} /></td>
                <td className="bx-num">{r.margin}%</td>
                <td className={`bx-num${(facts(r.c.id)?.overdueMinor ?? 0) > 0 ? ' bx-bad' : ''}`}>{whole(facts(r.c.id)?.balanceMinor ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="bx-small bx-muted">{t('abcNote')}</p>
    </div>
  );
}
