import { useState } from 'react';
import { Icon } from '../../icons';
import { whole } from '../../Shell';
import { type AltProps, useW } from '../kit';
import { type Need, ordersByMonth, purchasesByMonth, useDecide, useNeeds, useLiveHome } from './common';
import { H4Frame, H4Th, H4To, type H4Tone, H4Word, useH4Sort, WeeksChart } from './h4parts';
import { H3Act, h3Urgency, KIND_ICON, KIND_OF } from './h3parts';
import { HW4 } from './wordsH4';

// P, part options 5: the figures as one compact table (this month, last month, the change, a word), sortable; needs you as a queue
// you work through one at a time ("next"), with the whole list a press away; the chart is sales against last year, week by week.

const KIND_WORD: Record<Need['kind'], keyof typeof HW4> = { request: 'kRequest', late: 'kLate', bill: 'kBill', vat: 'kVat', low: 'kLow' };

export function PageP({ d, go, reload }: AltProps) {
  useLiveHome();
  const { t, ar } = useW(HW4);
  const needs = useNeeds(d);
  const { msg, decide } = useDecide(reload);
  const sort = useH4Sort<'row' | 'now' | 'last' | 'ch'>('row', true);
  const [at, setAt] = useState(0);
  const [all, setAll] = useState(false);

  // ---- kpis: this month against last month, in one table
  const now = d.months[d.months.length - 1] ?? { month: '', sales: 0, cogs: 0 };
  const last = d.months[d.months.length - 2] ?? { month: '', sales: 0, cogs: 0 };
  const ords = ordersByMonth(d), buys = purchasesByMonth(d);
  // Orders and purchases are counted as they happen, so while this month runs they are compared with the same days of last month
  // (an estimate: last month's total spread evenly by days), never with all of last month.
  const today = new Date(), dayNo = today.getDate(), lastLen = new Date(today.getFullYear(), today.getMonth(), 0).getDate();
  const sameDays = (v: number) => Math.round((v * Math.min(dayNo, lastLen)) / lastLen);
  const oNow = ords[ords.length - 1]?.n ?? 0, oLast = sameDays(ords[ords.length - 2]?.n ?? 0);
  const bNow = buys[buys.length - 1] ?? 0, bLast = sameDays(buys[buys.length - 2] ?? 0);
  const mNow = now.sales ? Math.round(((now.sales - now.cogs) / now.sales) * 100) : null;
  const mLast = last.sales ? Math.round(((last.sales - last.cogs) / last.sales) * 100) : null;
  const pct = (x: number, y: number) => (y ? Math.round(((x - y) / y) * 100) : null);
  const toneOf = (p: number | null, watchTo: number): H4Tone | null => (p === null ? null : p >= 0 ? 'good' : p >= watchTo ? 'watch' : 'bad');
  type Row = { i: number; k: string; label: string; now: string; last: string; nowV: number; lastV: number; ch: number | null; chText: string; tone: H4Tone | null; to: string };
  const chWord = (p: number | null, pts = false) => (p === null ? t('noBefore') : p === 0 ? t('same') : `${p > 0 ? '▲' : '▼'} ${Math.abs(p)}${pts ? ` ${t('pts')}` : '%'}`);
  const sP = pct(now.sales, last.sales), gP = pct(now.sales - now.cogs, last.sales - last.cogs), oP = pct(oNow, oLast), bP = pct(bNow, bLast);
  const mP = mNow === null || mLast === null ? null : mNow - mLast;
  const rows: Row[] = [
    { i: 0, k: 'sales', label: t('fSales'), now: whole(now.sales), last: whole(last.sales), nowV: now.sales, lastV: last.sales, ch: sP, chText: chWord(sP), tone: toneOf(sP, -10), to: '/bx/sales/orders' },
    { i: 1, k: 'profit', label: t('fProfit'), now: whole(now.sales - now.cogs), last: whole(last.sales - last.cogs), nowV: now.sales - now.cogs, lastV: last.sales - last.cogs, ch: gP, chText: chWord(gP), tone: toneOf(gP, -10), to: '/bx/reports/income' },
    { i: 2, k: 'margin', label: t('fMargin'), now: mNow === null ? '—' : `${mNow}%`, last: mLast === null ? '—' : `${mLast}%`, nowV: mNow ?? 0, lastV: mLast ?? 0, ch: mP, chText: chWord(mP, true), tone: toneOf(mP, -3), to: '/bx/reports/income' },
    { i: 3, k: 'orders', label: t('fOrders'), now: String(oNow), last: t('sameDaysEst', { v: String(oLast), n: dayNo }), nowV: oNow, lastV: oLast, ch: oP, chText: chWord(oP), tone: toneOf(oP, -10), to: '/bx/sales/orders' },
    { i: 4, k: 'buy', label: t('fBuy'), now: whole(bNow), last: t('sameDaysEst', { v: whole(bLast), n: dayNo }), nowV: bNow, lastV: bLast, ch: bP, chText: chWord(bP), tone: null, to: '/bx/buy/orders' },
  ];
  const day = new Date().getDate(), monthDays = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
  const shownRows = sort.by(rows, (r, k) => (k === 'row' ? r.i : k === 'now' ? r.nowV : k === 'last' ? r.lastV : r.ch ?? -1e9));
  const kpis = (
    <section className="bx-panel xh4-ftable" aria-labelledby="xh4-p-kpis-h" data-part="bxhome.kpis">
      <header className="bx-panel-head xh4-ftable-head">
        <h2 id="xh4-p-kpis-h" className="bx-h2">{t('pThisLast')}</h2>
        <span className="bx-small bx-muted">{t('pNotOver', { n: day, m: monthDays })}</span>
      </header>
      <div className="xh4-tablewrap">
        <table className="bx-table xh4-table xh4-ftable-t">
          <caption className="bx-sr">{t('pThisLast')}</caption>
          <thead><tr>
            <H4Th k="row" label={t('thFigure')} sort={sort} />
            <H4Th k="now" label={t('thThis')} sort={sort} num />
            <H4Th k="last" label={t('thLast')} sort={sort} num />
            <H4Th k="ch" label={t('thChange')} sort={sort} num />
            <th scope="col">{t('thVerdict')}</th>
          </tr></thead>
          <tbody>
            {shownRows.map((r) => (
              <tr key={r.k}>
                <td><H4To to={r.to} go={go} className="xh4-ftable-name">{r.label}</H4To></td>
                <td className="bx-num xh4-ftable-now">{r.now}</td>
                <td className="bx-num bx-muted">{r.last}</td>
                <td className={`bx-num${r.tone === 'bad' ? ' xh4-bad' : ''}`}>{r.chText}</td>
                <td>{r.tone ? <H4Word tone={r.tone} /> : <span className="bx-small bx-muted">{t('forInfo')}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );

  // ---- needs: one at a time
  const queue = [...needs].sort((x, y) => h3Urgency(x) - h3Urgency(y));
  const i = Math.min(at, Math.max(0, queue.length - 1));
  const n = queue[i];
  const when = (x: Need) => (x.kind === 'request' ? t('wAsked') : x.kind === 'low' ? t('wNow') : x.days < 0 ? t('wLate', { n: -x.days }) : x.days === 0 ? t('wToday') : t('wIn', { n: x.days }));
  const chevNext = ar ? 'chevStart' : 'chevEnd', chevBack = ar ? 'chevEnd' : 'chevStart';
  const needsTile = (
    <section className="bx-panel xh4-queue" aria-labelledby="xh4-p-needs-h" data-part="bxhome.needs">
      <header className="bx-panel-head xh4-queue-head">
        <h2 id="xh4-p-needs-h" className="bx-h2">{t('needsYou')} <span className="bx-count">{queue.length}</span></h2>
        {queue.length ? <button type="button" className="bx-btn bx-btn-ghost xh4-btn" aria-expanded={all} onClick={() => setAll(!all)}>{all ? t('oneAtATime') : t('seeAll')}</button> : null}
      </header>
      {!n ? <p className="xh4-pad bx-muted">{t('nothingHere')}</p> : all ? (
        <ol className="xh4-queue-all">
          {queue.map((x, j) => (
            <li key={x.key}><button type="button" className="xh4-queue-pick" aria-current={j === i ? 'true' : undefined} onClick={() => { setAt(j); setAll(false); }}>
              <span className="xh4-queue-no bx-num">{j + 1}</span><span className="xh4-queue-pt">{x.title}</span>{x.amount ? <b className="bx-num">{whole(x.amount)}</b> : null}
            </button></li>
          ))}
        </ol>
      ) : (
        <div className="xh4-pad">
          <div className="xh4-queue-steps" role="group" aria-label={t('qWhere')}>
            {queue.map((x, j) => <button key={x.key} type="button" className={`xh4-queue-step xh4-step-${x.kind}`} aria-current={j === i ? 'step' : undefined} aria-label={`${j + 1}: ${x.title}`} title={x.title} onClick={() => setAt(j)} />)}
          </div>
          <article className={`xh4-card xh4-card-${n.kind}`} aria-live="polite">
            <p className="xh4-card-kind"><Icon name={KIND_ICON[KIND_OF[n.kind]]} size={14} /><span>{t(KIND_WORD[n.kind])}</span><span className="bx-muted">· {t('qOf', { n: i + 1, m: queue.length })}</span></p>
            <h3 className="xh4-card-t"><H4To to={n.to} go={go}>{n.title}</H4To></h3>
            <p className="xh4-card-m">
              <span className={n.days < 0 ? 'xh4-bad' : 'bx-muted'}>{when(n)}</span>
              {n.amount ? <b className="bx-num">{t('amountIs', { a: whole(n.amount) })}</b> : <span className="bx-muted">{n.meta}</span>}
            </p>
            <div className="xh4-card-acts">
              <H3Act n={n} go={go} decide={decide} />
              <span className="xh4-card-nav">
                <button type="button" className="bx-btn bx-btn-ghost xh4-btn" disabled={i === 0} onClick={() => setAt(i - 1)}><Icon name={chevBack} size={14} />{t('back')}</button>
                <button type="button" className="bx-btn bx-btn-primary xh4-btn" onClick={() => setAt(i + 1 >= queue.length ? 0 : i + 1)}>{i + 1 >= queue.length ? t('toFirst') : t('next')}<Icon name={chevNext} size={14} /></button>
              </span>
            </div>
          </article>
        </div>
      )}
    </section>
  );

  // ---- insights: sales against last year, week by week
  const insights = (
    <section className="bx-panel xh4-ins" aria-labelledby="xh4-p-ins-h" data-part="bxhome.insights">
      <header className="bx-panel-head"><h2 id="xh4-p-ins-h" className="bx-h2">{t('wkTitle')}</h2></header>
      <div className="xh4-pad"><WeeksChart d={d} go={go} /></div>
    </section>
  );

  return <H4Frame v="p" d={d} go={go} needsN={needs.length} msg={msg} kpis={kpis} needs={needsTile} insights={insights} />;
}
