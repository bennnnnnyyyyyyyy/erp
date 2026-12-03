import { useState } from 'react';
import { Icon } from '../../icons';
import { whole } from '../../Shell';
import { type Key, useT } from '../../words';
import { type AltProps, useW } from '../kit';
import { CHART_NAME, CHART_REPORT, CHARTS, type ChartKey, HomeChart, REPORT_LINKS, useDecide, useNeeds, useStored, useLiveHome } from './common';
import { H3Act, H3Frame, type H3Kind, KIND_ICON, KIND_NAME, KIND_OF, KIND_ORDER, To, countsOf, useH3Title, useH3When } from './h3parts';
import { useChartSays, useFigures, Verdict } from './ijk';
import { HW } from './words';
import { HW3 } from './wordsH3';

// L, tile options 1: the figures as one strip, each with a verdict word and a sentence; needs you grouped by kind in folds with the
// money at stake; the counts as flows (order -> ship -> invoice -> paid), so you see where work waits; insights as a chart you pick
// from chips, with its sentence and the report links under it.

type Step = { k: Key | 'late'; label: keyof typeof HW3; n: number; to: string; tone: 'plain' | 'watch' | 'bad' };

export function PageL({ d, go, reload }: AltProps) {
  useLiveHome();
  const { t, ar } = useW(HW3);
  const tt = useT().t;
  const hw = useW(HW).t;
  const figs = useFigures(d);
  const needs = useNeeds(d);
  const when = useH3When();
  const title = useH3Title();
  const says = useChartSays(d);
  const { msg, decide } = useDecide(reload);
  const [shut, setShut] = useState<Partial<Record<H3Kind, boolean>>>({});
  const [lay, setLay] = useStored<{ chart: ChartKey }>('l', { chart: 'salesCost' });
  const c = countsOf(d);
  const step = (k: Key, label: keyof typeof HW3, tone: Step['tone'] = 'plain'): Step => { const x = c.get(k); return { k, label, n: x.n, to: x.to, tone }; };

  const flows: { h: keyof typeof HW3; icon: 'cart' | 'truck' | 'box'; steps: Step[]; after?: Step }[] = [
    { h: 'flowSales', icon: 'cart', steps: [step('cueOpen', 'stOrder'), step('cueWaiting', 'stApprove', 'watch'), step('cueToShip', 'stShip', 'watch'), step('cueToInvoice', 'stInvoice'), { k: 'late', label: 'stLate', n: c.late, to: '/bx/sales/invoices', tone: 'bad' }] },
    { h: 'flowBuy', icon: 'truck', steps: [step('cueToReceive', 'stReceive'), step('cueBills', 'stBills', 'watch')] },
    { h: 'flowStock', icon: 'box', steps: [step('cueRequests', 'stReq', 'watch'), step('cueReady', 'stReady')], after: step('cueLow', 'stLow', 'bad') },
  ];

  const kpis = (
    <section className="xh3-strip" aria-label={t('figStrip')} data-part="bxhome.kpis">
      {figs.map((x) => (
        <To key={x.k} to={x.to} go={go} className={`xh3-strip-cell xh3-tone-${x.tone}`}>
          <span className="xh3-strip-top"><span className="bx-kpi-label">{x.label}</span><Verdict tone={x.tone} /></span>
          <span className="xh3-strip-v bx-num">{x.value}</span>
          <span className="xh3-strip-say">{x.say}</span>
        </To>
      ))}
    </section>
  );

  const needsTile = (
    <section className="bx-panel xh3-kinds" aria-labelledby="xh3-l-needs-h" data-part="bxhome.needs">
      <header className="bx-panel-head"><h2 id="xh3-l-needs-h" className="bx-h2">{t('needsYou')} <span className="bx-count">{needs.length}</span></h2></header>
      {needs.length === 0 ? <p className="bx-muted xh3-pad">{t('nothingNeeds')}</p> : null}
      {KIND_ORDER.map((k) => {
        const rows = needs.filter((n) => KIND_OF[n.kind] === k).sort((a, b) => a.days - b.days);
        if (!rows.length) return null;
        const money = rows.reduce((s, n) => s + (n.amount ?? 0), 0);
        const open = !shut[k];
        return (
          <div key={k} className={`xh3-kind xh3-kind-${k}`}>
            <h3 className="xh3-kind-h">
              <button type="button" aria-expanded={open} onClick={() => setShut({ ...shut, [k]: open })}>
                <span className="xh3-kind-ic"><Icon name={KIND_ICON[k]} size={16} /></span>
                <span className="xh3-kind-name">{t(KIND_NAME[k])}</span>
                <span className="bx-count">{rows.length}</span>
                {money ? <span className="xh3-kind-money bx-num">{t('atStake', { amount: whole(money) })}</span> : null}
                <span className="xh3-kind-chev"><Icon name="chevDown" size={14} /></span>
              </button>
            </h3>
            {open ? (
              <ul className="xh3-kind-rows">
                {rows.map((n) => (
                  <li key={n.key} className="xh3-kind-row">
                    <span className="xh3-kind-text">
                      <To to={n.to} go={go}>{title(n)}</To>
                      {n.kind === 'request' ? <small className="bx-muted">{n.meta}</small> : null}
                    </span>
                    <span className={`xh3-when${n.days < 0 ? ' xh3-when-late' : ''}`}>{when(n)}</span>
                    <span className="bx-num xh3-amt">{n.amount ? whole(n.amount) : n.kind === 'low' ? n.meta : ''}</span>
                    <H3Act n={n} go={go} decide={decide} />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        );
      })}
    </section>
  );

  const stepView = (s: Step) => {
    const zero = s.n === 0;
    return (
      <li key={s.label} className={`xh3-step xh3-step-${zero ? 'zero' : s.tone}`}>
        <span className="xh3-step-dot" aria-hidden="true" />
        <To to={s.to} go={go} className="xh3-step-link">
          <span className="xh3-step-label">{t(s.label)}</span>
          <b className="xh3-step-n bx-num">{s.n}</b>
        </To>
      </li>
    );
  };
  const cues = (
    <aside className="xh3-flows" data-part="bxhome.cues">
      {flows.map((g) => {
        const top = g.steps.filter((s) => s.n > 0 && s.tone !== 'plain').sort((a, b) => b.n - a.n)[0];
        return (
          <section key={g.h} className="bx-panel xh3-flow">
            <h2 className="bx-h3 xh3-flow-h"><Icon name={g.icon} size={16} />{t(g.h)}</h2>
            <ol className="xh3-steps">{g.steps.map(stepView)}</ol>
            {top ? <p className="xh3-flow-note bx-small"><span aria-hidden="true">●</span> {t('stuckHere')}: {t(top.label)}</p> : null}
            {g.after ? <ul className="xh3-steps xh3-steps-after">{stepView(g.after)}</ul> : null}
          </section>
        );
      })}
    </aside>
  );

  const insights = (
    <section className="bx-panel xh3-pick" aria-labelledby="xh3-l-ins-h" data-part="bxhome.insights">
      <header className="bx-panel-head"><h2 id="xh3-l-ins-h" className="bx-h2">{t('insights')}</h2></header>
      <div className="xh3-pad">
        <div className="xh3-chips" role="group" aria-label={t('pickChart')}>
          {CHARTS.map((k) => <button key={k} type="button" className="xh3-chip" aria-pressed={lay.chart === k} onClick={() => setLay({ chart: k })}>{hw(CHART_NAME[k])}</button>)}
        </div>
        <p className="xh3-says"><b>{t('chartSays')}:</b> {says(lay.chart)}</p>
        <HomeChart d={d} which={lay.chart} go={go} height={170} />
        <div className="xh3-replinks">
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(CHART_REPORT[lay.chart])}>{t('seeReport')}<Icon name={ar ? 'chevStart' : 'chevEnd'} size={14} /></button>
          <span className="xh3-replinks-sep" aria-hidden="true" />
          {REPORT_LINKS.slice(0, 5).map((r) => <To key={r.id} to={`/bx/reports/${r.id}`} go={go} className="xh3-replink"><Icon name="chart" size={14} />{tt(r.title)}</To>)}
          <To to="/bx/reports" go={go} className="xh3-replink">{t('allReports')}</To>
        </div>
      </div>
    </section>
  );

  return <H3Frame v="l" go={go} needsN={needs.length} msg={msg} kpis={kpis} needs={needsTile} cues={cues} insights={insights} />;
}
