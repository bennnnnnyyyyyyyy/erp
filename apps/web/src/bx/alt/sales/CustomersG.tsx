import { useState } from 'react';
import { Icon } from '../../icons';
import { Spark } from '../../kit/viz';
import { useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { type AltProps, useW } from '../kit';
import { AgeKey, AgeWords, facts, Lnk, orderProfit, OwedTiles, SortTh, useSort, withVat, useTn } from './shared';
import { SW } from './words';

// Customers, version G: ranked by sales, in A, B and C classes (after SAP's ABC analysis of customers: behaviour only). Ben (2 Dec
// 2026) asked for pages like customers D with graphs that are easy to read: D's three figures sit on top; the Pareto chart has its
// point written beside it ("Class A: 3 customers make 71% of sales"); each row says in words what is late. The few customers that
// make most of the sales are class A, the next B, the long tail C; the limits can be changed and everything re-ranks at once.
type Cls = 'A' | 'B' | 'C';
type Col = 'rank' | 'cls' | 'name' | 'sales' | 'cum' | 'six' | 'margin' | 'owed';
const CLS_KEY: Record<Cls, keyof typeof SW> = { A: 'classA', B: 'classB', C: 'classC' };

export function CustomersG({ d, go }: AltProps) {
  const { t } = useW(SW);
  const tn = useTn();
  const f = useFmt();
  const [aCut, setACut] = useState(70);
  const [bCut, setBCut] = useState(90);
  const [only, setOnly] = useState<Cls | null>(null);
  const [onlyLate, setOnlyLate] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const { s: sort, by, press } = useSort<Col>('sales');
  const months = Array.from({ length: 6 }, (_, k) => { const x = new Date(); x.setDate(1); x.setMonth(x.getMonth() - (5 - k)); return x.toISOString().slice(0, 7); });
  const ranked = d.customers.map((c) => {
    const orders = d.orders.filter((o) => o.customerId === c.id && o.status !== 'cancelled');
    const sales = orders.reduce((s, o) => s + withVat(o), 0);
    const net = orders.reduce((s, o) => s + o.totalMinor, 0);
    const gp = orders.reduce((s, o) => s + orderProfit(o), 0);
    const spark = months.map((m) => orders.filter((o) => o.createdAt.startsWith(m)).reduce((s, o) => s + withVat(o), 0));
    return { c, sales, margin: net ? Math.round((gp / net) * 100) : 0, orders: orders.length, spark, six: spark.reduce((s, v) => s + v, 0) };
  }).sort((a, b) => b.sales - a.sales);
  const total = ranked.reduce((s, r) => s + r.sales, 0) || 1;
  let run = 0;
  const rows = ranked.map((r, i) => {
    const before = (run / total) * 100; run += r.sales;
    const cls: Cls = before < aCut ? 'A' : before < bCut ? 'B' : 'C';
    return { ...r, rank: i + 1, share: Math.round((r.sales / total) * 100), cum: Math.round((run / total) * 100), cls };
  });
  type Row = (typeof rows)[number];
  const key = (r: Row, k: Col): string | number => (k === 'rank' || k === 'sales' || k === 'cum' ? r.sales : k === 'cls' ? 'CBA'.indexOf(r.cls) : k === 'name' ? r.c.name
    : k === 'six' ? r.six : k === 'margin' ? r.margin : facts(r.c.id)?.balanceMinor ?? 0);
  const shown = by(rows.filter((r) => (!only || r.cls === only) && (!onlyLate || (facts(r.c.id)?.overdueMinor ?? 0) > 0)), key);
  const byCls = (k: Cls) => rows.filter((r) => r.cls === k);
  const setA = (v: number) => { const n = Math.min(95, Math.max(5, v)); setACut(n); if (bCut <= n) setBCut(Math.min(99, n + 5)); };
  const setB = (v: number) => setBCut(Math.min(99, Math.max(aCut + 1, v)));
  const th = (col: Col, label: string, o: { num?: boolean; text?: boolean } = {}) => <SortTh col={col} s={sort} press={press} label={label} num={o.num} text={o.text} />;

  // The Pareto chart: bars for each customer's sales, a line for the running share, dashed lines at the class limits.
  const W = 100; const H = 40; const bw = W / Math.max(1, rows.length);
  const maxSales = Math.max(1, ...rows.map((r) => r.sales));
  // The running share is drawn to 92% of the height, so 100% has headroom and the line is not clipped at the top.
  const yOf = (pct: number) => H - (pct / 100) * H * 0.92;
  const pts = rows.map((r, i) => `${i * bw + bw / 2},${yOf(r.cum)}`).join(' ');
  const top = rows[0];
  return (
    <div className="bx-page bx-wide xsl-page xsl-ci">
      <header data-part="bxcustomers.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('customers') }]} />
        <div className="xsl-title"><h1 className="bx-h1">{t('customers')}</h1><span className="bx-muted">· {t('abcTitle')}</span></div>
        <p className="bx-muted xsl-lead">{t('abcLead')}</p>
      </header>
      <div data-part="bxcustomers.band">
        <OwedTiles d={d} lateOn={onlyLate} onLate={() => setOnlyLate(!onlyLate)} />
      </div>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxcustomers.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/customers')}><Icon name="plus" size={16} />{t('newCustomer')}</button>
        <span className="bx-cmd-gap" />
        <div className="xsl-cuts" data-part="bxcustomers.filters">
          <label className="xsl-f-inline"><span>{t('aUpTo')}</span><input type="number" min={5} max={95} value={aCut} onChange={(e) => setA(Number(e.target.value) || 0)} className="xsl-pct" /></label>
          <label className="xsl-f-inline"><span>{t('bUpTo')}</span><input type="number" min={aCut + 1} max={99} value={bCut} onChange={(e) => setB(Number(e.target.value) || 0)} className="xsl-pct" /></label>
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => { setACut(70); setBCut(90); }}>{t('resetLimits')}</button>
        </div>
      </div>
      <div className="xsl-abc-band" data-part="bxcustomers.views">
        {(['A', 'B', 'C'] as const).map((k) => {
          const l = byCls(k); const s = l.reduce((n, r) => n + r.sales, 0);
          return (
            <button key={k} type="button" className={`xsl-abc-tile xsl-abc-${k}`} aria-pressed={only === k} onClick={() => setOnly(only === k ? null : k)}>
              <span className="xsl-abc-letter" aria-hidden="true">{k}</span>
              <span className="xsl-abc-txt"><b>{t(CLS_KEY[k])}</b><small>{tn('clsLine', l.length, { share: Math.round((s / total) * 100) })}</small><b className="xsl-abc-amt">{whole(s)}</b></span>
            </button>
          );
        })}
      </div>
      <section className="bx-panel xsl-pareto-box" data-part="bxcustomers.side" aria-label={t('pareto')}>
        <h2 className="bx-h3">{t('pareto')}</h2>
        <div className="xsl-pareto-wrap">
          <figure className="xsl-pareto-fig">
            <svg className="xsl-pareto" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={t('paretoAbout')}>
              {[aCut, bCut].map((p) => <line key={p} x1={0} x2={W} y1={yOf(p)} y2={yOf(p)} className="xsl-pareto-cut" />)}
              {rows.map((r, i) => <rect key={r.c.id} x={i * bw + bw * 0.15} width={bw * 0.7} y={H - (r.sales / maxSales) * H * 0.85} height={(r.sales / maxSales) * H * 0.85} className={`xsl-pareto-bar xsl-pb-${r.cls}${sel === r.c.id ? ' on' : ''}`}><title>{`${r.c.name}: ${whole(r.sales)} (${r.cls})`}</title></rect>)}
              <polyline points={pts} className="xsl-pareto-line" />
            </svg>
            <div className="xsl-pareto-x" style={{ gridTemplateColumns: `repeat(${Math.max(1, rows.length)}, minmax(0, 1fr))` }}>
              {rows.map((r) => <span key={r.c.id} title={r.c.name}><b>{r.cls}</b>{r.c.name.split(' ')[0]}</span>)}
            </div>
            <p className="bx-legend"><span><i className="xsl-k-A" />{t('classA')}</span><span><i className="xsl-k-B" />{t('classB')}</span><span><i className="xsl-k-C" />{t('classC')}</span><span><i className="xsl-k-line" />{t('runningShare')}</span></p>
          </figure>
          <div className="xsl-pareto-says">
            {top ? <p><b>{t('paretoTop', { name: top.c.name, share: top.share })}</b></p> : null}
            <ul>
              {(['A', 'B', 'C'] as const).map((k) => { const l = byCls(k); const s = l.reduce((n, r) => n + r.sales, 0); return l.length ? <li key={k}><span className={`xsl-cls xsl-cls-${k}`} aria-hidden="true">{k}</span>{tn('paretoSays', l.length, { cls: k, share: Math.round((s / total) * 100), amount: whole(s) })}</li> : null; })}
            </ul>
            <p className="bx-small bx-muted">{t('lineSays')}</p>
          </div>
        </div>
      </section>
      <section className="bx-panel" data-part="bxcustomers.table">
        <p className="bx-small bx-muted xsl-tablehint">{t('biggestFirst')}</p>
        <div className="bx-tablewrap">
          <table className="bx-table bx-table-rows xsl-gtable-abc">
            <thead><tr>{th('rank', '#', { num: true })}{th('cls', t('classWord'))}{th('name', t('customer'), { text: true })}{th('sales', t('sales'), { num: true })}{th('cum', t('runningShare'), { num: true })}{th('six', t('sixMonths'))}{th('margin', t('margin'), { num: true })}{th('owed', t('owedCol'))}</tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.c.id} className={sel === r.c.id ? 'sel' : undefined} onMouseEnter={() => setSel(r.c.id)} onMouseLeave={() => setSel(null)} onClick={() => go(`/bx/sales/customers/${r.c.id}`)}>
                  <td className="bx-num bx-muted">{r.rank}</td>
                  <td><span className={`xsl-cls xsl-cls-${r.cls}`}>{r.cls}<span className="bx-sr"> {t(CLS_KEY[r.cls])}</span></span></td>
                  <td><Lnk to={`/bx/sales/customers/${r.c.id}`} go={go}>{r.c.name}</Lnk><span className="xsl-sub">{tn('ordersN', r.orders)}</span></td>
                  <td className="bx-num"><b>{whole(r.sales)}</b><span className="xsl-sub">{r.share}%</span></td>
                  <td className="bx-num">{r.cum}%</td>
                  <td className="xsl-sparkcell" title={months.map((m, i) => `${f.month(m)}: ${whole(r.spark[i] ?? 0)}`).join(' · ')}><Spark values={r.spark} /><span className="xsl-sub">{whole(r.six)}</span></td>
                  <td className="bx-num">{r.margin}%</td>
                  <td><AgeWords id={r.c.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!shown.length ? <p className="bx-empty">{t('noResults')}</p> : null}
      </section>
      <AgeKey />
      <p className="bx-small bx-muted">{t('abcNote')}</p>
    </div>
  );
}
