import type { VatMonth } from '@erp/shared';
import { useState } from 'react';
import { useW } from '../kit';
import type { AltProps } from '../kit';
import { SortTh, useSort } from '../sales/shared';
import { useFmt, whole } from '../../Shell';
import { Badge, carry, daysTo, Head, monthLong, monthShort, type Tone, VSTEP, vatStep, type WKey } from './shared';
import { W as AW } from './words';
import { A2VW } from './wordsA2V';
import './a2v.css';

// VAT months, round 2 (the lead's versions G, H, I), from Ben's pick E (the next return first, then the year as month tiles).
// G: E fixed: the month tiles become one sortable table with clear words for each state (a credit month is "Credit carried", not
//    "Paid"; an empty month is "Nothing due"); what needs someone comes first.
// H: deadline first: what is due, by when, and what is still open, with each month's three steps.
// I: the year as a chart that says its point in words: VAT on sales against VAT on purchases, month by month.

const W = { ...AW, ...A2VW };
const useV = () => useW(W);
type K = keyof typeof W;
const trail = (t: (k: K) => string) => [{ label: t('accounting'), to: '/bx/acc/entries' }, { label: t('vatMonths') }];

/** One state per month, in words that do not mislead: a credit month or an empty month is not "Paid". */
function stateOf(v: VatMonth, toPay: number): [K, Tone] {
  const s = vatStep(v);
  if (s === 'paid' && v.ledgerDueMinor < 0) return ['stCredit', 'info'];
  if (s === 'paid' && toPay === 0) return ['stNothing', 'done'];
  return VSTEP[s] as [WKey & K, Tone];
}
const needs = (v: VatMonth) => { const s = vatStep(v); return s === 'file' || s === 'pay'; };
const open = (go: AltProps['go'], m: string) => (e: React.MouseEvent) => { e.preventDefault(); go(`/bx/acc/vat/${m}`); };

// ------------------------------------------------------------------ G: one sortable table
type Col = 'month' | 'out' | 'in' | 'net' | 'pay' | 'due';
export function VatG({ d, go }: AltProps) {
  const { t } = useV();
  const sum = (g: (v: VatMonth) => number) => d.vatMonths.reduce((n, v) => n + g(v), 0);
  return (
    <div className="bx-page bx-wide xa-page xa2v-page">
      <Head part="bxvat.title" go={go} trail={trail(t)} kicker={t('accounting')} title={t('vatTitle')} />
      <p className="xa2v-say" data-part="bxvat.band">{t('gSay', { out: whole(sum((v) => v.ledgerOutputMinor)), in: whole(sum((v) => v.ledgerInputMinor)), paid: whole(sum((v) => v.period?.paidMinor ?? 0)), left: whole(sum((v) => v.period?.leftMinor ?? 0)) })}</p>
      <VatTable d={d} go={go} />
    </div>
  );
}

/** The months in one sortable table (G, and under I's chart). */
function VatTable({ d, go }: Pick<AltProps, 'd' | 'go'>) {
  const { t, ar } = useV();
  const f = useFmt();
  const [only, setOnly] = useState(false);
  const { s, by, press } = useSort<Col>('month');
  const c = carry(d.vatMonths);
  const rows = by(d.vatMonths.filter((v) => !only || needs(v)), (v, k) => {
    switch (k) {
      case 'out': return v.ledgerOutputMinor;
      case 'in': return v.ledgerInputMinor;
      case 'net': return v.ledgerDueMinor;
      case 'pay': return c.get(v.month)?.toPay ?? 0;
      case 'due': return v.returnDueOn;
      default: return v.month;
    }
  });
  const sum = (g: (v: VatMonth) => number) => d.vatMonths.reduce((n, v) => n + g(v), 0);
  const nNeeds = d.vatMonths.filter(needs).length;
  return (
    <>
      <div className="xa2v-bar" data-part="bxvat.filters">
        <div className="bx-seg" role="group" aria-label={t('show')}>
          <button type="button" aria-pressed={!only} onClick={() => setOnly(false)}>{t('allMonths')}</button>
          <button type="button" aria-pressed={only} onClick={() => setOnly(true)}>{t('onlyNeeds')} ({nNeeds})</button>
        </div>
        {nNeeds ? <span className="bx-badge bx-badge-warn">{t('gNeeds', { n: nNeeds })}</span> : null}
      </div>
      <div className="bx-panel bx-tablewrap" data-part="bxvat.table">
        <table className="bx-table xa2v-table">
          <thead><tr>
            <SortTh col="month" s={s} press={press} label={t('month')} />
            <th scope="col">{t('state')}</th>
            <SortTh col="out" s={s} press={press} label={t('onSales')} num />
            <SortTh col="in" s={s} press={press} label={t('onBuys')} num />
            <SortTh col="net" s={s} press={press} label={t('net')} num />
            <SortTh col="pay" s={s} press={press} label={t('dueAfterCredit')} num />
            <SortTh col="due" s={s} press={press} label={t('dueBy')} />
          </tr></thead>
          <tbody>
            {rows.map((v) => {
              const cc = c.get(v.month);
              const [w, tone] = stateOf(v, cc?.toPay ?? 0);
              const running = vatStep(v) === 'open';
              const late = needs(v) && daysTo(v.returnDueOn) < 0;
              return (
                <tr key={v.month} className={needs(v) ? 'xa2v-needs' : undefined}>
                  <td><a className="xa-link" href={`/bx/acc/vat/${v.month}`} onClick={open(go, v.month)}>{monthLong(v.month, ar)}</a></td>
                  <td><Badge tone={tone}>{t(w)}</Badge></td>
                  <td className="bx-num">{whole(v.ledgerOutputMinor)}</td>
                  <td className="bx-num">{whole(v.ledgerInputMinor)}</td>
                  <td className="bx-num">{v.ledgerDueMinor < 0 ? <span>{whole(-v.ledgerDueMinor)} {t('creditWord')}</span> : whole(v.ledgerDueMinor)}{cc?.creditIn && v.ledgerDueMinor > 0 ? <small className="xa2v-sub">{t('creditIn')}: {whole(Math.min(cc.creditIn, v.ledgerDueMinor))}</small> : null}</td>
                  <td className="bx-num">{running ? <span className="bx-muted">{whole(cc?.toPay ?? 0)}<small className="xa2v-sub">{t('soFar')}</small></span> : cc?.toPay ? <b>{whole(cc.toPay)}</b> : <span className="bx-muted">—</span>}</td>
                  <td>{vatStep(v) === 'open' ? <span className="bx-muted">{t('afterMonthEnds')}</span> : <>{f.date(v.returnDueOn)}{late ? <span className="xa-bad bx-small"> · {t('late')}</span> : null}</>}</td>
                </tr>
              );
            })}
            {!rows.length ? <tr><td colSpan={7} className="bx-muted">{t('nothingFound')}</td></tr> : null}
          </tbody>
          <tfoot><tr><td colSpan={2}>{t('total')}</td><td className="bx-num">{whole(sum((v) => v.ledgerOutputMinor))}</td><td className="bx-num">{whole(sum((v) => v.ledgerInputMinor))}</td><td className="bx-num">{whole(sum((v) => v.ledgerDueMinor))}</td><td className="bx-num">{whole(sum((v) => (vatStep(v) === 'open' ? 0 : c.get(v.month)?.toPay ?? 0)))}</td><td /></tr></tfoot>
        </table>
      </div>
      <p className="bx-small bx-muted">{t('creditNote')}</p>
    </>
  );
}

// ------------------------------------------------------------------ H: deadline first
export function VatH({ d, go }: AltProps) {
  const { t, ar } = useV();
  const f = useFmt();
  const c = carry(d.vatMonths);
  const asc = [...d.vatMonths].sort((a, b) => a.month.localeCompare(b.month));
  const due = asc.filter(needs);
  const first = due[0] ?? null;
  const running = asc.find((v) => vatStep(v) === 'open') ?? null;
  const when = (iso: string) => { const n = daysTo(iso); return n > 1 ? t('inDays', { n }) : n === 1 ? t('tomorrow') : n === 0 ? t('todayWord') : t('daysLate', { n: -n }); };
  const what = (v: VatMonth) => (vatStep(v) === 'file' ? t('whatClose') : t('whatPay', { amt: whole(c.get(v.month)?.toPay ?? v.period?.leftMinor ?? 0) }));
  const coming = [
    ...due.map((v) => ({ at: v.returnDueOn, text: t('returnDue', { month: monthLong(v.month, ar) }), bad: daysTo(v.returnDueOn) < 0 })),
    ...(running ? [{ at: running.end, text: t('monthEnds', { month: monthLong(running.month, ar) }), bad: false }, { at: running.returnDueOn, text: t('returnDue', { month: monthLong(running.month, ar) }), bad: false }] : []),
  ].sort((a, b) => a.at.localeCompare(b.at));
  return (
    <div className="bx-page bx-wide xa-page xa2v-page">
      <Head part="bxvat.title" go={go} trail={trail(t)} kicker={t('accounting')} title={t('hTitle')} />
      <section className={`bx-panel xa2v-lead${first && daysTo(first.returnDueOn) < 0 ? ' xa2v-lead-bad' : first ? ' xa2v-lead-warn' : ''}`} data-part="bxvat.band">
        <p className="xa2v-lead-say">{first ? t('hLead', { month: monthLong(first.month, ar), what: what(first), date: f.date(first.returnDueOn), when: when(first.returnDueOn) }) : running ? t('hNone', { month: monthLong(running.month, ar), date: f.date(running.returnDueOn) }) : t('noVatMonths')}</p>
        {first ? (
          <p className="xa-acts" data-part="bxvat.actions">
            <button type="button" className="bx-btn bx-btn-primary" onClick={() => go(vatStep(first) === 'pay' ? '/bx/soon/recordPayment' : `/bx/acc/vat/${first.month}`)}>{vatStep(first) === 'pay' ? t('pay') : t('closeMonth')}</button>
            <button type="button" className="bx-btn" onClick={() => go(`/bx/acc/vat/${first.month}`)}>{t('seeMonth')}</button>
          </p>
        ) : null}
      </section>
      <div className="xa2v-two">
        <section className="bx-panel bx-pad" data-part="bxvat.table">
          <h2 className="bx-h3">{t('blocks')}</h2>
          {due.length ? (
            <ul className="xa2v-list">
              {due.map((v) => (
                <li key={v.month}>
                  <a className="xa-link" href={`/bx/acc/vat/${v.month}`} onClick={open(go, v.month)}><b>{monthLong(v.month, ar)}</b></a>
                  <ol className="xa2v-steps" aria-label={t('steps')}>
                    <li className="done"><span aria-hidden="true">✓</span>{t('sEnded')}</li>
                    <li className={vatStep(v) === 'pay' ? 'done' : 'now'}><span aria-hidden="true">{vatStep(v) === 'pay' ? '✓' : '→'}</span>{t('sClosed')}</li>
                    <li className={vatStep(v) === 'pay' ? 'now' : ''}><span aria-hidden="true">{vatStep(v) === 'pay' ? '→' : '○'}</span>{t('sPaid')}</li>
                  </ol>
                  <span className={daysTo(v.returnDueOn) < 0 ? 'xa-bad bx-small' : 'bx-small bx-muted'}>{f.date(v.returnDueOn)} · {when(v.returnDueOn)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="bx-small bx-muted">{t('nothingOpen')}</p>}
        </section>
        <aside className="bx-panel bx-pad" data-part="bxvat.side">
          <h2 className="bx-h3">{t('coming')}</h2>
          <ul className="xa2v-dates">{coming.map((x) => <li key={`${x.at}${x.text}`} className={x.bad ? 'xa2v-bad' : undefined}><b>{monthShort(x.at.slice(0, 7), ar)} {Number(x.at.slice(8, 10))}</b><span>{x.text}</span><span className="bx-small bx-muted">{when(x.at)}</span></li>)}</ul>
          <ul className="xa-bullets"><li>{t('how2')}</li><li>{t('how3')}</li></ul>
        </aside>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ I: the year as a chart with words
export function VatI({ d, go }: AltProps) {
  const { t, ar } = useV();
  const asc = [...d.vatMonths].sort((a, b) => a.month.localeCompare(b.month));
  const max = Math.max(1, ...asc.map((v) => Math.max(v.ledgerOutputMinor, v.ledgerInputMinor)));
  const more = asc.filter((v) => v.ledgerOutputMinor > v.ledgerInputMinor).length;
  const big = asc.filter((v) => vatStep(v) !== 'open').sort((a, b) => b.ledgerDueMinor - a.ledgerDueMinor)[0];
  const credits = asc.filter((v) => v.ledgerDueMinor < 0);
  const H = 160, BW = 14, GAP = 18, colW = BW * 2 + GAP;
  return (
    <div className="bx-page bx-wide xa-page xa2v-page">
      <Head part="bxvat.title" go={go} trail={trail(t)} kicker={t('accounting')} title={t('iTitle')} />
      <section className="bx-panel bx-pad" data-part="bxvat.band">
        <p className="xa2v-say">{big ? t('iSay', { n: more, all: asc.length, big: monthLong(big.month, ar), amt: whole(big.ledgerDueMinor) }) : t('noVatMonths')}</p>
        {credits.map((v) => <p key={v.month} className="bx-small">{t('iCredit', { month: monthLong(v.month, ar), amt: whole(-v.ledgerDueMinor) })}</p>)}
        <div className="xa2v-legend" aria-hidden="true"><span><i className="xa2v-k-out" />{t('legendOut')}</span><span><i className="xa2v-k-in" />{t('legendIn')}</span></div>
        <div className="xa2v-chartwrap">
          <svg role="img" aria-label={t('chartLabel')} width={asc.length * colW + 8} height={H + 40} className="xa2v-chart">
            {asc.map((v, i) => {
              const x = 4 + i * colW;
              const ho = Math.round((v.ledgerOutputMinor / max) * H), hi = Math.round((v.ledgerInputMinor / max) * H);
              return (
                <g key={v.month} className="xa2v-col" onClick={() => go(`/bx/acc/vat/${v.month}`)}>
                  <title>{`${monthLong(v.month, ar)}: ${t('legendOut')} ${whole(v.ledgerOutputMinor)}, ${t('legendIn')} ${whole(v.ledgerInputMinor)}`}</title>
                  <rect x={x} y={H - ho} width={BW} height={ho} className="xa2v-out" />
                  <rect x={x + BW} y={H - hi} width={BW} height={hi} className="xa2v-in" />
                  <text x={x + BW} y={H + 16} textAnchor="middle" className="xa2v-lab">{monthShort(v.month, ar)}</text>
                  <text x={x + BW} y={H + 32} textAnchor="middle" className={v.ledgerDueMinor < 0 ? 'xa2v-lab xa2v-lab-credit' : 'xa2v-lab'}>{v.ledgerDueMinor < 0 ? `−${Math.round(-v.ledgerDueMinor / 100_000)}k` : `${Math.round(v.ledgerDueMinor / 100_000)}k`}</text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>
      <VatTable d={d} go={go} />
    </div>
  );
}
