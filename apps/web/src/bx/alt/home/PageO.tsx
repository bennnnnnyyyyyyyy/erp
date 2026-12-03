import { useState } from 'react';
import { PEOPLE } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import { type AltProps, useW } from '../kit';
import { type Need, useDecide, useNeeds, useLiveHome } from './common';
import { CashChart, H4Frame, H4Th, H4To, type H4Tone, H4Word, useH4Sort } from './h4parts';
import { H3Act, KIND_ICON, KIND_OF } from './h3parts';
import { useFigures } from './ijk';
import { HW4 } from './wordsH4';

// O, part options 4: the figures as one "how am I doing" sentence with the three figures that matter most now; needs you as a table
// you sort and filter (what, who, amount, date, action; newest first); the chart is cash over the next 30 days (in, out, balance).

const DAY = 86_400_000;
const RANK: Record<H4Tone, number> = { bad: 0, watch: 1, good: 2 };
type Filter = 'all' | 'decide' | 'money' | 'stock';
const FILTER_OF: Record<Need['kind'], Filter> = { request: 'decide', late: 'money', bill: 'money', vat: 'money', low: 'stock' };
const KIND_WORD: Record<Need['kind'], keyof typeof HW4> = { request: 'kRequest', late: 'kLate', bill: 'kBill', vat: 'kVat', low: 'kLow' };

export function PageO({ d, go, reload }: AltProps) {
  useLiveHome();
  const { t, ar } = useW(HW4);
  const f = useFmt();
  const needs = useNeeds(d);
  const figs = useFigures(d);
  const { msg, decide } = useDecide(reload);
  const [filter, setFilter] = useState<Filter>('all');
  const sort = useH4Sort<'what' | 'who' | 'amount' | 'date'>('date');

  // ---- kpis: one sentence, then the three figures that matter most now
  const bad = figs.filter((x) => x.tone === 'bad').length, watch = figs.filter((x) => x.tone === 'watch').length;
  const overall: H4Tone = bad ? 'bad' : watch ? 'watch' : 'good';
  const head = overall === 'good' ? t('oAllGood') : overall === 'watch' ? t('oWatch', { n: watch }) : t('oBad', { n: bad, m: watch });
  const order = [...figs].sort((a, b) => RANK[a.tone] - RANK[b.tone]);
  const first = order[0];
  const three = order.slice(0, 3);
  const kpis = (
    <section className={`xh4-say xh4-say-${overall}`} aria-labelledby="xh4-o-kpis-h" data-part="bxhome.kpis">
      <div className="xh4-say-main">
        <H4Word tone={overall} />
        <h2 id="xh4-o-kpis-h" className="xh4-say-h">{head}</h2>
        {first && first.tone !== 'good' ? <p className="xh4-say-sub">{t('oFirst', { label: first.label, say: first.say })}</p> : <p className="xh4-say-sub">{t('oNothing')}</p>}
      </div>
      <div className="xh4-say-three" aria-label={t('oThree')}>
        {three.map((x) => (
          <H4To key={x.k} to={x.to} go={go} className={`xh4-say-fig xh4-tone-${x.tone}`}>
            <span className="xh4-say-l">{x.label}: <b className="bx-num">{x.value}</b></span>
            <span className="xh4-say-s">{x.say}</span>
            <H4Word tone={x.tone} />
          </H4To>
        ))}
      </div>
    </section>
  );

  // ---- needs: a table you sort and filter
  const reqAt = (id?: string) => d.reqs.find((r) => r.id === id)?.createdAt;
  const rows = needs.map((n) => {
    const at = n.kind === 'request' ? new Date(reqAt(n.reqId) ?? Date.now()).getTime() : n.kind === 'low' ? Date.now() : Date.now() + n.days * DAY;
    const req = n.kind === 'request' ? d.reqs.find((r) => r.id === n.reqId) : undefined;
    const p = req ? PEOPLE[req.requesterId] : undefined;
    const who = req ? (p ? (ar ? p.nameAr : p.name) : req.requesterName) : n.kind === 'vat' ? t('taxOffice') : n.who ?? '';
    const what = n.kind === 'late' || n.kind === 'bill' ? t(KIND_WORD[n.kind]) : n.title;
    const when = n.kind === 'request' ? t('wAsked') : n.kind === 'low' ? t('wNow') : n.days < 0 ? t('wLate', { n: -n.days }) : n.days === 0 ? t('wToday') : t('wIn', { n: n.days });
    return { n, at, who, what, when };
  });
  const counts: Record<Filter, number> = { all: rows.length, decide: 0, money: 0, stock: 0 };
  for (const r of rows) counts[FILTER_OF[r.n.kind]] += 1;
  const shown = sort.by(rows.filter((r) => filter === 'all' || FILTER_OF[r.n.kind] === filter), (r, k) => (k === 'what' ? r.what : k === 'who' ? r.who : k === 'amount' ? r.n.amount ?? 0 : r.at));
  const FILTERS: { k: Filter; w: keyof typeof HW4 }[] = [{ k: 'all', w: 'fAll' }, { k: 'decide', w: 'fDecide' }, { k: 'money', w: 'fMoney' }, { k: 'stock', w: 'fStock' }];
  const needsTile = (
    <section className="bx-panel xh4-ntable" aria-labelledby="xh4-o-needs-h" data-part="bxhome.needs">
      <header className="bx-panel-head xh4-ntable-head">
        <h2 id="xh4-o-needs-h" className="bx-h2">{t('needsYou')} <span className="bx-count">{needs.length}</span></h2>
        <span className="bx-seg" role="group" aria-label={t('show')}>
          {FILTERS.map((x) => <button key={x.k} type="button" aria-pressed={filter === x.k} onClick={() => setFilter(x.k)}>{t(x.w)}: {counts[x.k]}</button>)}
        </span>
      </header>
      {shown.length === 0 ? <p className="xh4-pad bx-muted">{t('nothingHere')}</p> : (
        <div className="xh4-tablewrap">
          <table className="bx-table xh4-table">
            <caption className="bx-sr">{t('needsYou')}</caption>
            <thead><tr>
              <H4Th k="what" label={t('thWhat')} sort={sort} />
              <H4Th k="who" label={t('thWho')} sort={sort} />
              <H4Th k="amount" label={t('thAmount')} sort={sort} num />
              <H4Th k="date" label={t('thDate')} sort={sort} />
              <th scope="col"><span className="bx-sr">{t('thAction')}</span></th>
            </tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.n.key}>
                  <td>
                    <span className="xh4-what"><span className={`xh4-what-ic xh4-ic-${r.n.kind}`} aria-hidden="true"><Icon name={KIND_ICON[KIND_OF[r.n.kind]]} size={14} /></span>
                      <span className="xh4-what-t"><H4To to={r.n.to} go={go}>{r.what}</H4To>{r.n.kind === 'request' ? <small className="bx-muted">{t('kRequest')}</small> : r.n.kind === 'low' ? <small className="bx-muted">{r.n.meta}</small> : null}</span>
                    </span>
                  </td>
                  <td>{r.who || <span className="bx-muted">—</span>}</td>
                  <td className="bx-num">{r.n.amount ? whole(r.n.amount) : <span className="bx-muted">—</span>}</td>
                  <td className="xh4-date"><bdi>{r.n.kind === 'low' ? '—' : f.short(new Date(r.at).toISOString())}</bdi><small className={r.n.days < 0 ? 'xh4-bad' : 'bx-muted'}>{r.when}</small></td>
                  <td className="xh4-act"><H3Act n={r.n} go={go} decide={decide} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );

  // ---- insights: cash over the next 30 days
  const insights = (
    <section className="bx-panel xh4-ins" aria-labelledby="xh4-o-ins-h" data-part="bxhome.insights">
      <header className="bx-panel-head"><h2 id="xh4-o-ins-h" className="bx-h2">{t('cashTitle')}</h2></header>
      <div className="xh4-pad"><CashChart d={d} go={go} /></div>
    </section>
  );

  return <H4Frame v="o" d={d} go={go} needsN={needs.length} msg={msg} kpis={kpis} needs={needsTile} insights={insights} />;
}
