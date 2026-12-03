import { type ReactNode, useState } from 'react';
import { CUSTOMER_FACTS, customerOf, type Data, figures, itemOf, PEOPLE, SUPPLIER_FACTS } from '../../data';
import { Icon } from '../../icons';
import { Spark } from '../../kit/viz';
import { useFmt, whole } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, useW } from '../kit';
import { CHART_NAME, CHART_REPORT, CHARTS, type ChartKey, cuesOf, HomeChart, ME, move, type Need, REPORT_LINKS, type StartKey, STARTS, topOf, useDecide, useNeeds, useStored, useLiveHome } from './common';
import { HW } from './words';

// G: after Dynamics 365 Business Central's role centre (behaviour only), reworked with Ben's notes on Home: a headline that steps
// through short insights; "Start something" as pills of one size in a card, the owner picks which; four activity tiles coloured by
// limits the owner sets (Business Central's cue set-up: good from, bad from), each with the word too; the counts as stacked cards of
// same-size pills; the "needs you" list; and insights split in half: report tiles on one side, a chart the owner picks on the other.
// "Customize" opens a side panel to show, hide and order every card. Saved in this browser under bx.alt.home.g.

type Card = 'start' | 'activities' | 'needs' | 'cues' | 'insights';
type TileKey = 'sales' | 'overdue' | 'margin' | 'cash';
type Limit = { good: number; bad: number };
type Layout = { order: Card[]; hidden: Card[]; starts: StartKey[]; chart: ChartKey; limits: Partial<Record<TileKey, Limit>> };
const START: Layout = { order: ['start', 'activities', 'needs', 'cues', 'insights'], hidden: [], starts: ['newSale', 'newPurchase', 'receive', 'askStock', 'payment'], chart: 'salesCost', limits: {} };
const CARD_NAME: Record<Card, keyof typeof HW> = { start: 'startSomething', activities: 'activities', needs: 'needsYou', cues: 'counts', insights: 'reportsInsights' };
const CARD_PART: Record<Card, string> = { start: 'bxhome.actions', activities: 'bxhome.kpis', needs: 'bxhome.needs', cues: 'bxhome.cues', insights: 'bxhome.insights' };
type Tone = 'good' | 'watch' | 'bad';

export function PageG({ d, go, reload }: AltProps) {
  useLiveHome();
  const { t, ar } = useW(HW);
  const tt = useT().t;
  const [lay, setLay, resetLay] = useStored<Layout>('g', START);
  const [panel, setPanel] = useState(false);
  const needs = useNeeds(d);
  const { msg, decide } = useDecide(reload);
  const set = (patch: Partial<Layout>) => setLay({ ...lay, ...patch });
  const order = [...lay.order, ...START.order.filter((c) => !lay.order.includes(c))];
  const shown = order.filter((c) => !lay.hidden.includes(c));

  const cards: Record<Card, () => ReactNode> = {
    start: () => <StartCard picked={lay.starts} onPick={(s) => set({ starts: s })} go={go} />,
    activities: () => <Activities d={d} limits={lay.limits} onLimit={(k, l) => set({ limits: { ...lay.limits, [k]: l } })} go={go} customising={panel} />,
    needs: () => <NeedsCard needs={needs} go={go} decide={decide} />,
    cues: () => <CueCards d={d} go={go} />,
    insights: () => (
      <div className="xh-g-half">
        <div className="xh-g-reports">
          <h3 className="bx-h3">{t('reports')}</h3>
          <div className="xh-g-tiles">
            {REPORT_LINKS.slice(0, 5).map((r) => (
              <a key={r.id} className="xh-g-tile" href={`/bx/reports/${r.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/reports/${r.id}`); }}>
                <Icon name="chart" size={16} /><b>{tt(r.title)}</b><small className="bx-muted">{tt(r.about)}</small>
              </a>
            ))}
            <a className="xh-g-tile xh-g-tile-all" href="/bx/reports" onClick={(e) => { e.preventDefault(); go('/bx/reports'); }}>
              <Icon name="list" size={16} /><b>{t('allReports')}</b><Icon name={ar ? 'chevStart' : 'chevEnd'} size={14} />
            </a>
          </div>
        </div>
        <div className="xh-g-chart">
          <div className="xh-g-charthead">
            <label className="xh-f-select">
              <span className="bx-small bx-muted">{t('showChart')}</span>
              <select value={lay.chart} onChange={(e) => set({ chart: e.target.value as ChartKey })}>{CHARTS.map((c) => <option key={c} value={c}>{t(CHART_NAME[c])}</option>)}</select>
            </label>
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(CHART_REPORT[lay.chart])}>{t('seeReport')}</button>
          </div>
          <HomeChart d={d} which={lay.chart} go={go} height={150} />
        </div>
      </div>
    ),
  };

  return (
    <div className={`bx-page xh-g${panel ? ' xh-g-withpanel' : ''}`}>
      <Headline d={d} needs={needs} onCustomize={() => setPanel(!panel)} panel={panel} />
      {msg ? <p className={msg.ok ? 'bx-note bx-note-ok' : 'bx-note bx-note-bad'} role="status">{msg.text}</p> : null}
      <div className="xh-g-layout">
        <div className="xh-g-cards">
          {shown.map((c) => (
            <section key={c} className={`xh-g-card xh-g-card-${c}`} aria-labelledby={`xh-g-${c}`} data-part={CARD_PART[c]}>
              <h2 id={`xh-g-${c}`} className="bx-h2">{t(CARD_NAME[c])}{c === 'needs' ? <span className="bx-count">{needs.length}</span> : null}</h2>
              {cards[c]()}
            </section>
          ))}
          {shown.length ? null : <p className="bx-muted">{t('allHidden')}</p>}
        </div>
        {panel ? (
          <aside className="xh-g-panel" aria-labelledby="xh-g-panel-h">
            <h2 id="xh-g-panel-h" className="bx-h2">{t('customizePage')}</h2>
            <p className="bx-small bx-muted">{t('customizeHelp')}</p>
            <ul className="xh-g-plist">
              {order.map((c, i) => {
                const on = !lay.hidden.includes(c);
                return (
                  <li key={c}>
                    <label className="xh-f-check"><input type="checkbox" checked={on} onChange={() => set({ hidden: on ? [...lay.hidden, c] : lay.hidden.filter((x) => x !== c) })} />{t(CARD_NAME[c])}</label>
                    <span className="xh-port-tools">
                      <button type="button" className="bx-btn bx-btn-ghost" disabled={i === 0} onClick={() => set({ order: move(order, c, -1) })} aria-label={`${t('moveUp')}: ${t(CARD_NAME[c])}`}>↑</button>
                      <button type="button" className="bx-btn bx-btn-ghost" disabled={i === order.length - 1} onClick={() => set({ order: move(order, c, 1) })} aria-label={`${t('moveDown')}: ${t(CARD_NAME[c])}`}>↓</button>
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="xh-g-panelacts">
              <button type="button" className="bx-btn bx-btn-primary" onClick={() => setPanel(false)}>{t('done')}</button>
              <button type="button" className="bx-btn bx-btn-ghost" onClick={resetLay}>{t('resetLayout')}</button>
            </div>
          </aside>
        ) : null}
      </div>
    </div>
  );
}

/** Business Central-style headline: a greeting, then one short insight at a time; the arrows step through them. */
function Headline({ d, needs, onCustomize, panel }: { d: Data; needs: Need[]; onCustomize: () => void; panel: boolean }) {
  const { t, ar } = useW(HW);
  const tt = useT().t;
  const f = useFmt();
  const [i, setI] = useState(0);
  const fig = figures(d);
  const top = topOf(d);
  const lines: { text: string; tone: Tone | null }[] = [];
  lines.push({ text: needs.length === 0 ? tt('needsNone') : needs.length === 1 ? tt('needsOne') : tt('needsCount', { n: needs.length }), tone: needs.length ? 'watch' : 'good' });
  if (fig.salesChange !== null) lines.push({ text: fig.salesChange >= 0 ? t('hlSalesUp', { n: fig.salesChange }) : t('hlSalesDown', { n: Math.abs(fig.salesChange) }), tone: fig.salesChange >= 0 ? 'good' : 'bad' });
  const it = top.items[0];
  if (it) lines.push({ text: t('hlBestItem', { item: (ar ? itemOf(d, it[0])?.nameAr : itemOf(d, it[0])?.name) ?? it[0], amount: whole(it[1]) }), tone: null });
  const cu = top.customers[0];
  if (cu) lines.push({ text: t('hlBestCustomer', { name: customerOf(d, cu[0])?.name ?? cu[0], amount: whole(cu[1]) }), tone: null });
  const late = Object.entries(CUSTOMER_FACTS).sort((a, b) => b[1].daysLate - a[1].daysLate)[0];
  if (late && late[1].overdueMinor > 0) lines.push({ text: t('hlLate', { name: customerOf(d, late[0])?.name ?? late[0], amount: whole(late[1].overdueMinor), days: late[1].daysLate }), tone: 'bad' });
  const k = Math.min(i, lines.length - 1);
  const line = lines[k]!;
  const toneWord = line.tone === 'good' ? `✓ ${t('good')}` : line.tone === 'bad' ? `▼ ${t('needsLook')}` : line.tone === 'watch' ? `! ${t('toneWatch')}` : '';
  return (
    <header className="xh-g-head" data-part="bxhome.head">
      <div className="xh-g-hello">
        <p className="bx-kicker">{f.date(new Date().toISOString())} · {t('headline')}</p>
        <h1 className="bx-h1">{tt('hello', { name: ar ? PEOPLE[ME]!.nameAr : PEOPLE[ME]!.name })}</h1>
        <p className={`xh-g-line${line.tone ? ` xh-${line.tone}-t` : ''}`} aria-live="polite">{line.text}{toneWord ? <small className="xh-g-tone">{toneWord}</small> : null}</p>
      </div>
      <div className="xh-g-headacts">
        <span className="xh-g-step">
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setI((k - 1 + lines.length) % lines.length)} aria-label={t('prevHeadline')}><Icon name={ar ? 'chevEnd' : 'chevStart'} size={16} /></button>
          <span className="bx-small bx-muted">{t('nOfM', { n: k + 1, m: lines.length })}</span>
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setI((k + 1) % lines.length)} aria-label={t('nextHeadline')}><Icon name={ar ? 'chevStart' : 'chevEnd'} size={16} /></button>
        </span>
        <button type="button" className="bx-btn" aria-pressed={panel} onClick={onCustomize}><Icon name="sidebar" size={16} />{t('customize')}</button>
      </div>
    </header>
  );
}

/** "Start something": pills of one size; the owner picks which; the last pill always opens the reports. */
function StartCard({ picked, onPick, go }: { picked: StartKey[]; onPick: (s: StartKey[]) => void; go: AltProps['go'] }) {
  const { t } = useW(HW);
  const [editing, setEditing] = useState(false);
  return (
    <>
      {editing ? (
        <fieldset className="xh-f-pick">
          <legend className="bx-small">{t('pickStarts')}</legend>
          {STARTS.map((s) => (
            <label key={s.k} className="xh-f-check">
              <input type="checkbox" checked={picked.includes(s.k)} onChange={(e) => onPick(e.target.checked ? [...picked, s.k] : picked.filter((x) => x !== s.k))} />{t(s.k)}
            </label>
          ))}
        </fieldset>
      ) : (
        <div className="xh-pills">
          {STARTS.filter((s) => picked.includes(s.k)).map((s, i) => (
            <button key={s.k} type="button" className={`xh-pill${i === 0 ? ' xh-pill-main' : ''}`} onClick={() => go(s.to)}><Icon name="plus" size={16} />{t(s.k)}</button>
          ))}
          <button type="button" className="xh-pill xh-pill-report" onClick={() => go('/bx/reports')}><Icon name="chart" size={16} />{t('reportsInsights')}</button>
        </div>
      )}
      <button type="button" className="bx-btn bx-btn-ghost xh-small-btn" aria-expanded={editing} onClick={() => setEditing(!editing)}>{editing ? t('done') : t('choosePills')}</button>
    </>
  );
}

/** Four activity tiles, each coloured by the owner's own limits, with the word and a mark too. */
function Activities({ d, limits, onLimit, go, customising }: Pick<AltProps, 'd' | 'go'> & { limits: Partial<Record<TileKey, Limit>>; onLimit: (k: TileKey, l: Limit) => void; customising: boolean }) {
  const { t } = useW(HW);
  const f = useFmt();
  const [editing, setEditing] = useState<TileKey | null>(null);
  const fig = figures(d);
  const last = d.months[d.months.length - 2]?.sales ?? 0;
  const bal = Object.values(CUSTOMER_FACTS).reduce((s, c) => s + c.balanceMinor, 0);
  const owe = Object.values(SUPPLIER_FACTS).reduce((s, c) => s + c.owedMinor, 0);
  // Limits are kept in whole pounds (or %), as the owner types them.
  const tiles: { k: TileKey; label: keyof typeof HW; v: number | null; pct: boolean; up: boolean; dflt: Limit; to: string; spark?: number[] }[] = [
    { k: 'sales', label: 'salesThisMonth', v: Math.round(fig.salesNow / 100), pct: false, up: true, dflt: { good: Math.round(last / 100), bad: Math.round((last * 0.8) / 100) }, to: '/bx/sales/orders', spark: d.months.map((m) => m.sales) },
    { k: 'overdue', label: 'overdueSales', v: Math.round(fig.overdueIn / 100), pct: false, up: false, dflt: { good: Math.round((bal * 0.1) / 100), bad: Math.round((bal * 0.25) / 100) }, to: '/bx/sales/invoices' },
    { k: 'margin', label: 'grossMargin', v: fig.margin, pct: true, up: true, dflt: { good: 30, bad: 20 }, to: '/bx/reports/income', spark: d.months.map((m) => (m.sales ? ((m.sales - m.cogs) / m.sales) * 100 : 0)) },
    { k: 'cash', label: 'cashBank', v: Math.round(fig.cash / 100), pct: false, up: true, dflt: { good: Math.round(owe / 100), bad: Math.round(owe / 200) }, to: '/bx/money/bank' },
  ];
  const toneOf = (v: number | null, l: Limit, up: boolean): Tone | null => {
    if (v === null) return null;
    if (up) return v >= l.good ? 'good' : v < l.bad ? 'bad' : 'watch';
    return v <= l.good ? 'good' : v > l.bad ? 'bad' : 'watch';
  };
  const show = (v: number, pct: boolean) => (pct ? `${v}%` : `EGP ${f.num(v)}`);
  return (
    <div className="xh-acts">
      {tiles.map((x) => {
        const l = limits[x.k] ?? x.dflt;
        const tone = toneOf(x.v, l, x.up);
        const word = tone === 'good' ? `✓ ${t('good')}` : tone === 'bad' ? `▼ ${t('bad')}` : tone === 'watch' ? `! ${t('toneWatch')}` : t('noData');
        return (
          <div key={x.k} className={`xh-act${tone ? ` xh-act-${tone}` : ''}`}>
            <a className="xh-act-main" href={x.to} onClick={(e) => { e.preventDefault(); go(x.to); }}>
              <span className="xh-act-label">{t(x.label)}</span>
              <b className="xh-act-v">{x.v === null ? '—' : show(x.v, x.pct)}</b>
              <span className="xh-act-tone">{word}</span>
              {x.spark ? <Spark values={x.spark} /> : null}
            </a>
            {customising && editing === x.k ? (
              <fieldset className="xh-act-edit">
                <legend className="bx-small">{x.up ? t('limitsUp') : t('limitsDown')}</legend>
                <label><span className="bx-small">{t('goodFrom')}</span><input type="number" min={0} value={l.good} onChange={(e) => onLimit(x.k, { ...l, good: Math.max(0, Number(e.target.value) || 0) })} /></label>
                <label><span className="bx-small">{t('badFrom')}</span><input type="number" min={0} value={l.bad} onChange={(e) => onLimit(x.k, { ...l, bad: Math.max(0, Number(e.target.value) || 0) })} /></label>
                <button type="button" className="bx-btn" onClick={() => setEditing(null)}>{t('done')}</button>
              </fieldset>
            ) : customising ? (
              // Only while the page is being customised: a small link to change when this tile turns green, amber or red.
              <button type="button" className="xh-link-btn" aria-expanded={false} onClick={() => setEditing(x.k)}>{t('setColours')}</button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/** The things that need the owner, with the decision buttons in place. */
function NeedsCard({ needs, go, decide }: { needs: Need[]; go: AltProps['go']; decide: (id: string, n: string, a: 'approve' | 'reject') => Promise<void> }) {
  const { t, ar } = useW(HW);
  const tt = useT().t;
  if (!needs.length) return <p className="bx-muted">{tt('needsNone')}</p>;
  return (
    <ul className="xh-g-needs">
      {needs.map((n) => {
        const bad = n.kind === 'late' || n.kind === 'low';
        return (
          <li key={n.key} className={bad ? 'xh-bad-row' : undefined}>
            <span className="xh-g-needtext">
              <a href={n.to} onClick={(e) => { e.preventDefault(); go(n.to); }}>{n.title}</a>
              <small className="bx-muted">{bad ? <span className="xh-bad-t">▼ {t('needsLook')} · </span> : null}{n.meta}</small>
            </span>
            {n.kind === 'request' ? (n.mine ? <span className="bx-small bx-muted">{tt('ownRequest')}</span> : (
              <span className="xh-rem-acts">
                <button type="button" className="bx-btn bx-btn-yes" onClick={() => void decide(n.reqId!, n.reqNo!, 'approve')}><Icon name="check" size={14} />{tt('approve')}</button>
                <button type="button" className="bx-btn bx-btn-no" onClick={() => void decide(n.reqId!, n.reqNo!, 'reject')}><Icon name="x" size={14} />{tt('reject')}</button>
              </span>
            )) : <button type="button" className="bx-btn" onClick={() => go(n.to)}>{t('open')}<Icon name={ar ? 'chevStart' : 'chevEnd'} size={14} /></button>}
          </li>
        );
      })}
    </ul>
  );
}

/** The counts as stacked cards; every pill has one size; a count that is a problem says so. */
function CueCards({ d, go }: Pick<AltProps, 'd' | 'go'>) {
  const { t } = useW(HW);
  const tt = useT().t;
  return (
    <div className="xh-g-cues">
      {cuesOf(d).map((g) => (
        <div key={g.h} className="xh-g-cuecard">
          <h3 className="bx-h3">{tt(g.h)}</h3>
          <div className="xh-cuepills">
            {g.items.map((c) => {
              const tone = c.n === 0 ? 'clear' : c.bad ? 'bad' : c.watch ? 'watch' : 'plain';
              return (
                <a key={c.k} href={c.to} className={`xh-cuepill xh-cuepill-${tone}`} onClick={(e) => { e.preventDefault(); go(c.to); }}>
                  <b>{c.n}</b><span>{tt(c.k)}</span>
                  <small>{tone === 'bad' ? `▼ ${t('toneBad')}` : tone === 'watch' ? `! ${t('toneWatch')}` : tone === 'clear' ? `✓ ${t('toneClear')}` : t('toneInfo')}</small>
                </a>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
