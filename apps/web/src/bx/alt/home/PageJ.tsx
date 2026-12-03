import { useState } from 'react';
import { PEOPLE } from '../../data';
import { useFmt, whole } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, useW } from '../kit';
import { type ChartKey, cuesOf, ME, type Need, useDecide, useNeeds, useStored, useLiveHome } from './common';
import { homeFacts, NeedAction, ReportsAndChart, urgency, useFigures, useWhen, Verdict } from './ijk';
import { HW2 } from './wordsIJK';

// J: Ben's pick A, calmer and distilled. One sentence says the day; the five figures sit in one slim strip without boxes (a mark only
// when something is wrong); "needs you" is one compact table that sorts by urgency or by amount; the counts are one line of links; the
// report tiles and the chart (with its sentence) close the page. Fewer boxes and borders, the same facts.

type Sort = 'when' | 'amount';

export function PageJ({ d, go, reload }: AltProps) {
  useLiveHome();
  const { t, ar } = useW(HW2);
  const tt = useT().t;
  const f = useFmt();
  const figs = useFigures(d);
  const needs = useNeeds(d);
  const when = useWhen();
  const { msg, decide } = useDecide(reload);
  const [lay, setLay] = useStored<{ chart: ChartKey }>('j', { chart: 'salesCost' });
  const [sort, setSort] = useState<Sort>('when');
  const me = PEOPLE[ME];
  const first = (ar ? me?.nameAr : me?.name)?.split(' ')[0] ?? '';
  const decisions = needs.filter((n) => n.kind === 'request' && !n.mine).length;
  const fig = (k: string) => figs.find((x) => x.k === k)!;
  const ch = homeFacts(d).salesChange;
  const h0 = ch === null ? t('salesNoLast') : ch > 0 ? t('sumUp', { n: ch }) : ch < 0 ? t('sumDown', { n: -ch }) : fig('sales').say;
  const summary = [h0, fig('owedIn').say, fig('owedOut').say, decisions ? (decisions === 1 ? t('jDecide1') : t('jDecideN', { n: decisions })) : ''].filter(Boolean).join('. ');
  const rows = [...needs].sort(sort === 'amount' ? (a, b) => (b.amount ?? 0) - (a.amount ?? 0) || urgency(a) - urgency(b) : (a, b) => urgency(a) - urgency(b));
  const what = (n: Need) => (n.kind === 'late' ? t('kLate') : n.kind === 'bill' ? t('kBill') : n.title);
  const who = (n: Need) => (n.kind === 'late' || n.kind === 'bill' ? n.who ?? '' : n.kind === 'vat' ? '' : n.meta);
  const head = (k: Sort, label: string, num?: boolean) => (
    <th scope="col" className={num ? 'bx-num' : undefined} aria-sort={sort === k ? (k === 'amount' ? 'descending' : 'ascending') : 'none'}>
      <button type="button" className="xh-j-sort" onClick={() => setSort(k)} aria-label={t('sortBy', { col: label })}>{label}{sort === k ? <span aria-hidden="true"> ▾</span> : null}</button>
    </th>
  );

  return (
    <div className="bx-page xh2 xh-j">
      <header className="xh-j-head" data-part="bxhome.head">
        <h1 className="bx-h1">{tt('hello', { name: first })}</h1>
        <span className="bx-muted bx-small">{f.date(new Date().toISOString())}</span>
      </header>
      <p className="xh-j-summary"><b>{t('jSummary')}:</b> {summary}.</p>
      {msg ? <p className={msg.ok ? 'bx-note bx-note-ok' : 'bx-note bx-note-bad'} role="status">{msg.text}</p> : null}

      <section className="xh-j-strip" aria-label={tt('insights')} data-part="bxhome.kpis">
        {figs.map((x) => (
          <a key={x.k} href={x.to} className={`xh-j-fig xh-j-fig-${x.tone}`} onClick={(e) => { e.preventDefault(); go(x.to); }}>
            <span className="bx-kpi-label">{x.label}</span>
            <span className="xh-j-figv bx-num">{x.value}</span>
            <span className="xh-j-figsay"><Verdict tone={x.tone} quiet />{x.say}</span>
          </a>
        ))}
      </section>

      <section className="xh-j-needs" aria-labelledby="xh-j-needs-h" data-part="bxhome.needs">
        <h2 id="xh-j-needs-h" className="bx-h2">{t('needsYou')} <span className="bx-count">{needs.length}</span></h2>
        {needs.length === 0 ? <p className="bx-muted">{t('nothingNeeds')}</p> : (
          <table className="bx-table xh-j-table">
            <thead><tr><th scope="col">{t('thWhat')}</th><th scope="col">{t('thWho')}</th>{head('when', t('thWhen'))}{head('amount', t('thAmount'), true)}<th scope="col"><span className="bx-sr">{tt('more')}</span></th></tr></thead>
            <tbody>
              {rows.map((n) => (
                <tr key={n.key} className={n.days < 0 || n.kind === 'low' ? 'xh-j-bad' : n.kind === 'request' ? 'xh-j-act' : undefined}>
                  <td><a href={n.to} onClick={(e) => { e.preventDefault(); go(n.to); }}>{what(n)}</a></td>
                  <td className="bx-muted">{who(n)}</td>
                  <td className={n.days < 0 ? 'bx-bad' : undefined}>{when(n)}</td>
                  <td className="bx-num">{n.amount ? whole(n.amount) : ''}</td>
                  <td className="xh-j-actcell"><NeedAction n={n} go={go} decide={decide} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="xh-j-cues" aria-label={t('workInProgress')} data-part="bxhome.cues">
        {cuesOf(d).map((g) => (
          <p key={g.h}>
            <b>{tt(g.h)}:</b>{' '}
            {g.items.map((c, i) => (
              <span key={c.k}>
                {i ? ' · ' : ''}
                <a href={c.to} className={c.n === 0 ? 'xh-j-zero' : c.bad ? 'bx-bad' : undefined} onClick={(e) => { e.preventDefault(); go(c.to); }}>{tt(c.k)}: {c.n}</a>
              </span>
            ))}
          </p>
        ))}
      </section>

      <section className="xh-j-ins" aria-label={tt('insights')} data-part="bxhome.insights">
        <ReportsAndChart d={d} go={go} chart={lay.chart} onChart={(c) => setLay({ chart: c })} tiles={3} height={140} />
      </section>
    </div>
  );
}
