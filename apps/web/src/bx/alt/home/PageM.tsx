import { type ReactNode, useState } from 'react';
import { figures } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { Key } from '../../words';
import { type AltProps, useW } from '../kit';
import { CHART_NAME, CHART_REPORT, type ChartKey, HomeChart, type Need, useDecide, useNeeds, useLiveHome } from './common';
import { countsOf, H3Act, H3Frame, h3Urgency, KIND_ICON, KIND_OF, To, useH3Title, useH3When } from './h3parts';
import { type Figure, useChartSays, useFigures, Verdict } from './ijk';
import { HW } from './words';
import { HW3 } from './wordsH3';

// M, tile options 2: each figure with its own small chart (six months, or the parts of the figure); needs you as "do these first"
// (the three most urgent, with why) and the rest folded; the counts as one sentence per area, each number a link; insights as three
// small charts side by side, each with its sentence.

const WHY: Record<Need['kind'], keyof typeof HW3> = { request: 'whyRequest', late: 'whyLate', bill: 'whyBill', vat: 'whyVat', low: 'whyLow' };
const SMALL: ChartKey[] = ['salesCost', 'profit', 'topCustomers'];

/** Puts links (or any nodes) into a sentence at its {x} marks. */
function fill(s: string, vals: Record<string, ReactNode>): ReactNode[] {
  return s.split(/(\{\w+\})/).map((p, i) => { const m = /^\{(\w+)\}$/.exec(p); return m ? <span key={i}>{vals[m[1]!]}</span> : <span key={i}>{p}</span>; });
}

export function PageM({ d, go, reload }: AltProps) {
  useLiveHome();
  const { t } = useW(HW3);
  const hw = useW(HW).t;
  const f = useFmt();
  const figs = useFigures(d);
  const fig = figures(d);
  const needs = useNeeds(d);
  const when = useH3When();
  const title = useH3Title();
  const says = useChartSays(d);
  const { msg, decide } = useDecide(reload);
  const [more, setMore] = useState(false);
  const c = countsOf(d);

  // The small chart of each figure: the last six months, or one bar of the figure's parts (bad part in red, with words beside).
  const six = d.months.slice(-6);
  const cols = (vals: number[], fmt: (v: number) => string) => {
    const mx = Math.max(1, ...vals.map((v) => Math.abs(v)));
    return (
      <span className="xh3-cols" role="img" aria-label={six.map((m, i) => `${f.month(m.month)}: ${fmt(vals[i] ?? 0)}`).join(', ')}>
        {vals.map((v, i) => <i key={six[i]?.month ?? i} className={i === vals.length - 1 ? 'xh3-col-now' : undefined} style={{ blockSize: `${Math.max(6, (Math.max(0, v) / mx) * 100)}%` }} />)}
      </span>
    );
  };
  const parts = (a: number, b: number, aLabel: string, bLabel: string, aBad = false) => (
    <span className="xh3-parts">
      <span className="xh3-parts-bar" aria-hidden="true"><i className={aBad ? 'xh3-parts-bad' : 'xh3-parts-a'} style={{ inlineSize: `${(a / Math.max(1, a + b)) * 100}%` }} /></span>
      <span className="xh3-parts-key"><span className={aBad && a > 0 ? 'bx-bad' : undefined}>{aLabel}: {whole(a)}</span><span>{bLabel}: {whole(b)}</span></span>
    </span>
  );
  const chartOf = (x: Figure): { chart: ReactNode; about: string } => {
    if (x.k === 'sales') return { chart: cols(six.map((m) => m.sales), whole), about: t('last6') };
    if (x.k === 'margin') return { chart: cols(six.map((m) => (m.sales ? Math.round(((m.sales - m.cogs) / m.sales) * 100) : 0)), (v) => `${v}%`), about: t('last6') };
    if (x.k === 'cash') return { chart: parts(fig.cash, fig.owedOut, t('pCash'), t('pOwe')), about: t('cashVsOwe') };
    if (x.k === 'owedIn') return { chart: parts(fig.overdueIn, Math.max(0, fig.owedIn - fig.overdueIn), t('pLate'), t('pNotLate'), true), about: t('lateVsNot') };
    return { chart: parts(fig.dueWeek, Math.max(0, fig.owedOut - fig.dueWeek), t('pWeek'), t('pLater')), about: t('dueVsLater') };
  };

  const kpis = (
    <section className="xh3-minis" aria-label={t('chartPerFig')} data-part="bxhome.kpis">
      {figs.map((x) => {
        const ch = chartOf(x);
        return (
          <To key={x.k} to={x.to} go={go} className={`xh3-mini xh3-tone-${x.tone}`}>
            <span className="xh3-strip-top"><span className="bx-kpi-label">{x.label}</span><Verdict tone={x.tone} quiet /></span>
            <span className="xh3-mini-v bx-num">{x.value}</span>
            {ch.chart}
            <span className="xh3-mini-about">{ch.about} · {x.say}</span>
          </To>
        );
      })}
    </section>
  );

  const sorted = [...needs].sort((a, b) => h3Urgency(a) - h3Urgency(b));
  const top = sorted.slice(0, 3);
  const rest = sorted.slice(3);
  const needsTile = (
    <section className="bx-panel xh3-first" aria-labelledby="xh3-m-needs-h" data-part="bxhome.needs">
      <header className="bx-panel-head"><h2 id="xh3-m-needs-h" className="bx-h2">{t('needsYou')} <span className="bx-count">{needs.length}</span></h2></header>
      {needs.length === 0 ? <p className="bx-muted xh3-pad">{t('nothingNeeds')}</p> : <h3 className="xh3-sub">{t('topNow')}</h3>}
      <ol className="xh3-top">
        {top.map((n, i) => (
          <li key={n.key} className={`xh3-topcard xh3-topcard-${KIND_OF[n.kind]}`}>
            <span className="xh3-topnum bx-num" aria-hidden="true">{i + 1}</span>
            <span className="xh3-toptext">
              <span className="xh3-toptitle"><Icon name={KIND_ICON[KIND_OF[n.kind]]} size={16} /><To to={n.to} go={go}>{n.title}</To></span>
              <span className="xh3-topwhy">{t(WHY[n.kind])}{n.amount ? <> · <b className="bx-num">{whole(n.amount)}</b></> : null}</span>
            </span>
            <H3Act n={n} go={go} decide={decide} />
          </li>
        ))}
      </ol>
      {rest.length ? (
        <div className="xh3-rest">
          <button type="button" className="xh3-fold" aria-expanded={more} onClick={() => setMore(!more)}>
            <span>{t('theRest')} <span className="bx-count">{rest.length}</span></span>
            <span className="xh3-fold-txt">{more ? t('showLess') : t('showMore', { n: rest.length })}</span>
            <Icon name="chevDown" size={14} />
          </button>
          {more ? (
            <ul className="xh3-kind-rows">
              {rest.map((n) => (
                <li key={n.key} className="xh3-kind-row">
                  <span className="xh3-kind-text"><To to={n.to} go={go}>{title(n)}</To>{n.kind === 'request' ? <small className="bx-muted">{n.meta}</small> : null}</span>
                  <span className={`xh3-when${n.days < 0 ? ' xh3-when-late' : ''}`}>{when(n)}</span>
                  <span className="bx-num xh3-amt">{n.amount ? whole(n.amount) : n.kind === 'low' ? n.meta : ''}</span>
                  <H3Act n={n} go={go} decide={decide} />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );

  // One sentence per area: each number a link to its list; a zero is quiet, a problem is red with a sign.
  const num = (k: Key, tone: 'plain' | 'watch' | 'bad' = 'plain') => {
    const x = c.get(k);
    if (x.n === 0) return <span className="xh3-say-n xh3-say-zero">0</span>;
    return <To to={x.to} go={go} className={`xh3-say-n xh3-say-${tone}`}>{tone === 'bad' ? <span aria-hidden="true">▼ </span> : null}{x.n}</To>;
  };
  const cues = (
    <aside className="bx-panel xh3-words" aria-labelledby="xh3-m-cues-h" data-part="bxhome.cues">
      <h2 id="xh3-m-cues-h" className="bx-h3">{t('inWords')}</h2>
      <p className="xh3-say"><Icon name="cart" size={16} /><span>{fill(t('sSales'), { open: num('cueOpen'), waiting: num('cueWaiting', 'watch'), ship: num('cueToShip', 'watch'), inv: num('cueToInvoice') })}</span></p>
      <p className="xh3-say"><Icon name="truck" size={16} /><span>{fill(t('sBuy'), { rec: num('cueToReceive'), bills: num('cueBills', 'watch') })}</span></p>
      <p className="xh3-say"><Icon name="box" size={16} /><span>{fill(t('sStock'), { req: num('cueRequests', 'watch'), ready: num('cueReady'), low: num('cueLow', 'bad') })}</span></p>
      <p className="bx-small bx-muted">{t('pressNumber')}</p>
    </aside>
  );

  const insights = (
    <section className="bx-panel xh3-multi" aria-labelledby="xh3-m-ins-h" data-part="bxhome.insights">
      <header className="bx-panel-head"><h2 id="xh3-m-ins-h" className="bx-h2">{t('insights')}</h2><span className="bx-muted bx-small">{t('smallCharts')}</span></header>
      <div className="xh3-multi-grid">
        {SMALL.map((k) => (
          <figure key={k} className="xh3-multi-card">
            <h3 className="bx-h3">{hw(CHART_NAME[k])}</h3>
            <p className="xh3-says">{says(k)}</p>
            <HomeChart d={d} which={k} go={go} height={110} />
            <button type="button" className="bx-btn bx-btn-ghost xh3-btn" onClick={() => go(CHART_REPORT[k])}>{t('seeReport')}</button>
          </figure>
        ))}
      </div>
    </section>
  );

  return <H3Frame v="m" go={go} needsN={needs.length} msg={msg} kpis={kpis} needs={needsTile} cues={cues} insights={insights} />;
}
