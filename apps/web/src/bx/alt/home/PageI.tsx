import { PEOPLE } from '../../data';
import { Icon, type IconName } from '../../icons';
import { useFmt, whole } from '../../Shell';
import { type Key, useT } from '../../words';
import { type AltProps, useW } from '../kit';
import { cuesOf, ME, useDecide, useNeeds, useStored, useLiveHome } from './common';
import { GROUP_ICON, GROUP_NAME, GROUP_OF, GROUP_ORDER, NeedAction, ReportsAndChart, useFigures, useNeedTitle, useWhen, Verdict } from './ijk';
import type { ChartKey } from './common';
import { HW2 } from './wordsIJK';

// I: Ben's pick A pushed towards "am I doing well?" (critique of A, top fixes). Every figure gets a verdict in words and a colour (red
// only for a problem), and the owed figures agree with the Sales and Purchasing pages. "Needs you" is grouped by urgency, each group
// with its count and money at stake, in compact rows. The counts become one slim band of same-size pills (a zero is quiet), so the
// report tiles and a chart the owner picks (with a sentence that says what it shows) are on the first screen.

const ACTIONS: { k: Key; icon: IconName; to: string; primary?: boolean }[] = [
  { k: 'newSalesOrder', icon: 'plus', primary: true, to: '/bx/sales/orders/new' }, { k: 'newPurchaseOrder', icon: 'plus', to: '/bx/soon/newPurchaseOrder' },
  { k: 'receiveGoods', icon: 'truck', to: '/bx/buy/orders' }, { k: 'askStock', icon: 'box', to: '/bx/stock/requests' }, { k: 'recordPayment', icon: 'wallet', to: '/bx/soon/recordPayment' },
];

export function PageI({ d, go, reload }: AltProps) {
  useLiveHome();
  const { t, ar } = useW(HW2);
  const tt = useT().t;
  const f = useFmt();
  const figs = useFigures(d);
  const needs = useNeeds(d);
  const when = useWhen();
  const title = useNeedTitle();
  const { msg, decide } = useDecide(reload);
  const [lay, setLay] = useStored<{ chart: ChartKey }>('i', { chart: 'salesCost' });
  const me = PEOPLE[ME];
  const first = (ar ? me?.nameAr : me?.name)?.split(' ')[0] ?? '';
  const lead = needs.length === 0 ? tt('needsNone') : needs.length === 1 ? tt('needsOne') : tt('needsCount', { n: needs.length });

  return (
    <div className="bx-page xh2 xh-i">
      <header className="bx-rc-head" data-part="bxhome.head">
        <div><h1 className="bx-h1">{tt('hello', { name: first })}</h1><p className="bx-lead">{lead}</p></div>
        <span className="bx-muted bx-small">{f.date(new Date().toISOString())}</span>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={tt('more')} data-part="bxhome.actions">
        {ACTIONS.map((a) => <button key={a.k} type="button" className={a.primary ? 'bx-btn bx-btn-primary' : 'bx-btn bx-btn-ghost'} onClick={() => go(a.to)}><Icon name={a.icon} size={16} />{tt(a.k)}</button>)}
      </div>
      {msg ? <p className={msg.ok ? 'bx-note bx-note-ok' : 'bx-note bx-note-bad'} role="status">{msg.text}</p> : null}

      <section className="xh-i-figs" aria-label={tt('insights')} data-part="bxhome.kpis">
        {figs.map((x) => (
          <a key={x.k} href={x.to} className={`xh-i-fig xh-i-fig-${x.tone}`} onClick={(e) => { e.preventDefault(); go(x.to); }}>
            <span className="xh-i-fighead"><span className="bx-kpi-label">{x.label}</span><Verdict tone={x.tone} /></span>
            <span className="xh-i-figv bx-num">{x.value}</span>
            <span className="xh-i-figsay">{x.say}</span>
          </a>
        ))}
      </section>

      <section className="xh-i-band" aria-label={t('workInProgress')} data-part="bxhome.cues">
        <h2 className="bx-h3">{t('workInProgress')}</h2>
        {cuesOf(d).map((g) => (
          <div key={g.h} className="xh-i-bandgroup">
            <span className="xh-i-bandh">{tt(g.h)}</span>
            {g.items.map((c) => {
              const tone = c.n === 0 ? 'zero' : c.bad ? 'bad' : c.watch ? 'watch' : 'plain';
              return (
                <a key={c.k} href={c.to} className={`xh2-pill xh2-pill-${tone}`} onClick={(e) => { e.preventDefault(); go(c.to); }}>
                  <b className="bx-num">{c.n}</b>{tt(c.k)}
                </a>
              );
            })}
          </div>
        ))}
      </section>

      <div className="xh-i-grid">
        <section className="xh-i-needs" aria-labelledby="xh-i-needs-h" data-part="bxhome.needs">
          <h2 id="xh-i-needs-h" className="bx-h2">{t('needsYou')} <span className="bx-count">{needs.length}</span></h2>
          {needs.length === 0 ? <p className="bx-muted">{t('nothingNeeds')}</p> : null}
          {GROUP_ORDER.map((g) => {
            const rows = needs.filter((n) => GROUP_OF[n.kind] === g).sort((a, b) => a.days - b.days);
            if (!rows.length) return null;
            const money = rows.reduce((s, n) => s + (n.amount ?? 0), 0);
            return (
              <div key={g} className={`xh-i-group xh-i-group-${g}`}>
                <h3 className="xh-i-grouph"><Icon name={GROUP_ICON[g]} size={16} /><span>{t(GROUP_NAME[g])}</span><span className="bx-count">{rows.length}</span>{money ? <b className="bx-num xh-i-groupsum">{whole(money)}</b> : null}</h3>
                <ul>
                  {rows.map((n) => (
                    <li key={n.key} className="xh-i-row">
                      <span className="xh-i-rowtext">
                        <a href={n.to} onClick={(e) => { e.preventDefault(); go(n.to); }}>{title(n)}</a>
                        {n.kind === 'request' ? <small className="bx-muted">{n.meta}</small> : null}
                      </span>
                      {n.kind === 'request' ? null : <>
                        <span className={`xh-i-when${n.days < 0 ? ' xh-i-when-late' : ''}`}>{when(n)}</span>
                        <span className="bx-num xh-i-amt">{n.amount ? whole(n.amount) : n.kind === 'low' ? n.meta : ''}</span>
                      </>}
                      <NeedAction n={n} go={go} decide={decide} />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
        <section className="xh-i-side" aria-label={tt('insights')} data-part="bxhome.insights">
          <ReportsAndChart d={d} go={go} chart={lay.chart} onChart={(c) => setLay({ chart: c })} tiles={4} height={130} />
        </section>
      </div>
    </div>
  );
}
