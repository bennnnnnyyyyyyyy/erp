import { useState } from 'react';
import { Icon } from '../../icons';
import { money, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { paidOn } from './facts';
import { allInvoices, chev, custName, DAY, invTotal, type Invoice, Lnk, partPaid, useSort } from './shared';
import { Chips, Day, daysAway, inLastDays, S3Th, type S3Key, useS3 } from './s3shared';

// Invoices, version K (Ben, 2 Dec 2026, 21:15: "d still my fav, i like the bar in J, and the calendar view in F"). D stays the base:
// its four figures (late, not paid yet, due this week, VAT) and its status, and the figures now filter the list (critique). J's bar
// sits over the list: one sentence with the money, the period switch and the search. F's calendar of due dates is a second view: a
// "List | Calendar" switch at the top, the list first. The filters work in both views. Every column sorts, newest first.
type View = 'list' | 'cal';
type St = 'all' | 'late' | 'week' | 'open' | 'part' | 'paid';
type Range = 30 | 90 | 365 | 0;
type Col = 'date' | 'number' | 'customer' | 'due' | 'state' | 'vat' | 'total' | 'left';
const RANGES: Range[] = [30, 90, 365, 0];
const ymd = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
type Tone = 'late' | 'part' | 'open' | 'paid';
const toneOf = (i: Invoice): Tone => (i.status === 'paid' ? 'paid' : i.status === 'overdue' ? 'late' : partPaid(i) ? 'part' : 'open');
const TONE_WORD: Record<Tone, S3Key> = { late: 'stLate', part: 'stPart', open: 'stUnpaid', paid: 'stPaid' };
const TONE_BADGE: Record<Tone, string> = { late: 'bad', part: 'warn', open: 'info', paid: 'ok' };
const RANK: Record<Tone, number> = { late: 0, part: 1, open: 2, paid: 3 };
const dueThisWeek = (i: Invoice) => { const n = daysAway(i.due); return i.status !== 'paid' && n >= 0 && n <= 7; };
/** One status per invoice, the same in the list and the calendar: late, part paid, not paid yet, paid. */
function Badge({ i }: { i: Invoice }) {
  const { t } = useS3();
  const k = toneOf(i);
  return <span className={`bx-badge bx-badge-${TONE_BADGE[k]}`}>{t(TONE_WORD[k])}</span>;
}
/** Where the money stands, in words: "12 days late", "Due in 5 days", "Due today", "Paid 3 Dec". */
function DueWords({ i }: { i: Invoice }) {
  const { t, f } = useS3();
  if (i.status === 'paid') return <span className="xs3-where xs3-where-paid"><Icon name="check" size={13} /><bdi>{t('paidOn', { date: f.short(paidOn(i)) })}</bdi></span>;
  const n = daysAway(i.due);
  if (n < 0) return <span className="xs3-where xs3-where-late"><Icon name="alert" size={13} />{t('lateDays', { n: -n })}</span>;
  return <span className={`xs3-where${n <= 7 ? ' xs3-where-soon' : ''}`}><Icon name="clock" size={13} />{n === 0 ? t('dueToday') : t('dueInDays', { n })}</span>;
}

export function InvoicesK({ d, go }: AltProps) {
  const { t, ar } = useS3();
  const ch = chev(ar);
  const [view, setView] = useState<View>('list');
  const [st, setSt] = useState<St>('all');
  const [range, setRange] = useState<Range>(90);
  const [q, setQ] = useState('');
  const [shift, setShift] = useState(0);
  const [day, setDay] = useState<string | null>(null);
  const { s, by, press } = useSort<Col>('date');
  const all = allInvoices(d);
  const sum = (l: Invoice[]) => l.reduce((n, i) => n + i.openMinor, 0);
  const test: Record<St, (i: Invoice) => boolean> = {
    all: () => true, late: (i) => i.status === 'overdue', week: dueThisWeek, open: (i) => i.status !== 'paid', part: (i) => partPaid(i), paid: (i) => i.status === 'paid',
  };
  const needle = q.trim().toLowerCase();
  const picked = all.filter((i) => test[st](i) && (!needle || i.number.toLowerCase().includes(needle) || custName(d, i.customerId).toLowerCase().includes(needle)));
  const inRange = picked.filter((i) => !range || inLastDays(i.date, range));
  const rows = by(inRange, (i, k) => (k === 'date' ? i.date : k === 'number' ? i.number : k === 'customer' ? custName(d, i.customerId) : k === 'due' ? i.due : k === 'state' ? -RANK[toneOf(i)]
    : k === 'vat' ? i.vatMinor : k === 'total' ? invTotal(i) : i.openMinor));
  const lateL = all.filter(test.late);
  const openL = all.filter(test.open);
  const weekL = all.filter(test.week);
  const vat30 = all.filter((i) => inLastDays(i.date, 30)).reduce((n, i) => n + i.vatMinor, 0);
  const paid30 = all.filter((i) => i.paidMinor > 0 && inLastDays(paidOn(i), 30)).reduce((n, i) => n + i.paidMinor, 0);
  const rangeWord = (r: Range) => t(r === 30 ? 'last30' : r === 90 ? 'last90' : r === 365 ? 'lastYear' : 'allTime');
  const th = (col: Col, label: S3Key, full: S3Key, o: { num?: boolean; text?: boolean } = {}) => <S3Th col={col} s={s} press={press} label={t(label)} full={t(full)} num={o.num} text={o.text} />;
  const tile = (k: St, label: S3Key, value: number, sub: string, bad = false) => (
    <button type="button" className="xs3-tile" aria-pressed={st === k} onClick={() => setSt(st === k ? 'all' : k)}>
      <span className="xs3-tile-l">{t(label)}</span><b className={`xs3-tile-v${bad && value > 0 ? ' bx-bad' : ''}`}>{whole(value)}</b><small>{sub}</small>
    </button>
  );

  // The calendar (F): the month of the due dates, Saturday first; press a day to see its invoices beside it.
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() + shift, 1);
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const lead = (first.getDay() + 1) % 7;
  const cells: (Date | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: lastDay.getDate() }, (_, k) => new Date(first.getFullYear(), first.getMonth(), k + 1))];
  while (cells.length % 7) cells.push(null);
  const loc = ar ? 'ar-EG-u-nu-latn' : 'en-GB';
  const weekdays = Array.from({ length: 7 }, (_, k) => new Date(2024, 0, 6 + k).toLocaleDateString(loc, { weekday: 'short' })); // 6 Jan 2024 was a Saturday
  const dueOn = (key: string) => picked.filter((i) => ymd(new Date(i.due)) === key);
  const monthKey = ymd(first).slice(0, 7);
  const inMonth = picked.filter((i) => ymd(new Date(i.due)).startsWith(monthKey));
  const today = ymd(now);
  const dayList = day ? dueOn(day) : [];
  const next7 = picked.filter((i) => i.status !== 'paid' && daysAway(i.due) >= 0 && new Date(i.due).getTime() - Date.now() <= 7 * DAY).sort((a, b) => a.due.localeCompare(b.due));

  return (
    <div className="bx-page bx-wide xs3-page">
      <header data-part="bxinvoices.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('invoices') }]} />
        <div className="xs3-titlerow">
          <h1 className="bx-h1">{t('invoices')}</h1>
          <div className="bx-seg xs3-viewseg" role="group" aria-label={t('viewAs')} data-part="bxinvoices.views">
            <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}><span className="xs3-ico"><Icon name="list" size={14} /></span>{t('viewList')}</button>
            <button type="button" aria-pressed={view === 'cal'} onClick={() => setView('cal')}><span className="xs3-ico"><Icon name="grid" size={14} /></span>{t('viewCal')}</button>
          </div>
          <span className="bx-cmd-gap" />
          <span data-part="bxinvoices.actions" className="xs3-acts">
            <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders?view=delivered')}><Icon name="plus" size={16} />{t('newInvoice')}</button>
            <button type="button" className="bx-btn" onClick={() => go('/bx/sales/collect')}><Icon name="phone" size={16} />{t('toCollect')}</button>
          </span>
        </div>
      </header>
      <div data-part="bxinvoices.band">
        <div className="xs3-tiles">
          {tile('late', 'tLate', sum(lateL), t('invN', { n: lateL.length }), true)}
          {tile('open', 'tOpen', sum(openL), t('invN', { n: openL.length }))}
          {tile('week', 'tWeek', sum(weekL), t('invN', { n: weekL.length }))}
          <div className="xs3-tile xs3-tile-static"><span className="xs3-tile-l">{t('tVat')}</span><b className="xs3-tile-v">{whole(vat30)}</b><small>{vat30 ? t('tVatSub') : t('tVatNone')}</small></div>
        </div>
        <div className="xs3-jbar">
          <p className="xs3-says">
            {t('jSay', { open: whole(sum(openL)), paid: whole(paid30) })}{' '}
            {lateL.length ? <b className="bx-bad">{t('jLate', { amount: whole(sum(lateL)), n: lateL.length })}</b> : t('jNoneLate')}
          </p>
          <div className="xs3-jtools" data-part="bxinvoices.filters">
            {view === 'list' ? (
              <div className="bx-seg" role="group" aria-label={t('period')}>
                {RANGES.map((r) => <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>{rangeWord(r)}</button>)}
              </div>
            ) : (
              <div className="xs3-monthnav">
                <button type="button" className="bx-icon-btn" onClick={() => { setShift(shift - 1); setDay(null); }} aria-label={t('prevMonth')}><Icon name={ch.start} size={16} /></button>
                <b aria-live="polite">{first.toLocaleDateString(loc, { month: 'long', year: 'numeric' })}</b>
                <button type="button" className="bx-icon-btn" onClick={() => { setShift(shift + 1); setDay(null); }} aria-label={t('nextMonth')}><Icon name={ch.end} size={16} /></button>
                {shift ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => { setShift(0); setDay(null); }}>{t('thisMonth')}</button> : null}
              </div>
            )}
            <label className="bx-search bx-search-in">
              <Icon name="search" size={16} />
              <input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={t('searchInv')} aria-label={t('searchInv')} />
            </label>
          </div>
        </div>
        <Chips<St> label={t('show')} value={st} set={setSt} items={[
          { k: 'all', label: t('chipAll'), n: all.length },
          { k: 'late', label: t('stLate'), n: lateL.length, tone: 'bad' },
          { k: 'week', label: t('tWeek'), n: weekL.length },
          { k: 'open', label: t('tOpen'), n: openL.length },
          { k: 'part', label: t('stPart'), n: all.filter(test.part).length },
          { k: 'paid', label: t('stPaid'), n: all.filter(test.paid).length },
        ]} />
      </div>

      {view === 'list' ? (
        <section className="bx-panel xs3-tablebox" data-part="bxinvoices.table">
          <div className="bx-tablewrap">
            <table className="bx-table xs3-table">
              <thead><tr>
                {th('date', 'hDate', 'hDateFull')}{th('number', 'hNumber', 'hNumber', { text: true })}{th('customer', 'hCustomer', 'hCustomer', { text: true })}
                {th('due', 'hDue', 'hDueFull')}{th('state', 'hStatus', 'hStatus')}{th('vat', 'hVat', 'hVatFull', { num: true })}
                {th('total', 'hTotal', 'hTotalFull', { num: true })}{th('left', 'hLeft', 'hLeftFull', { num: true })}
              </tr></thead>
              <tbody>
                {rows.map((i) => (
                  <tr key={i.id} className={`xs3-click${i.status === 'overdue' ? ' xs3-row-late' : ''}`} onClick={() => go(`/bx/sales/invoices/${i.id}`)}>
                    <td><Day iso={i.date} /></td>
                    <td><Lnk to={`/bx/sales/invoices/${i.id}`} go={go} className="xs3-name">{i.number}</Lnk></td>
                    <td>{custName(d, i.customerId)}</td>
                    <td><DueWords i={i} /></td>
                    <td><Badge i={i} /></td>
                    <td className="bx-num bx-muted">{money(i.vatMinor)}</td>
                    <td className="bx-num">{money(invTotal(i))}</td>
                    <td className="bx-num">{i.openMinor > 0 ? <b className={i.status === 'overdue' ? 'bx-bad' : undefined}>{money(i.openMinor)}</b> : <span className="bx-muted">—</span>}</td>
                  </tr>
                ))}
              </tbody>
              {rows.length ? (
                <tfoot><tr>
                  <td colSpan={5}>{t('invN', { n: rows.length })} · {rangeWord(range)}</td>
                  <td className="bx-num">{money(rows.reduce((n, i) => n + i.vatMinor, 0))}</td>
                  <td className="bx-num">{money(rows.reduce((n, i) => n + invTotal(i), 0))}</td>
                  <td className="bx-num">{money(sum(rows))}</td>
                </tr></tfoot>
              ) : null}
            </table>
          </div>
          {!rows.length ? <p className="bx-empty">{picked.length ? t('noneInRange', { n: picked.length }) : t('noResults')}</p> : null}
        </section>
      ) : (
        <div className="xs3-calgrid">
          <section className="bx-panel xs3-cal" data-part="bxinvoices.table" aria-label={t('viewCal')}>
            <p className="xs3-says xs3-calsays">{t('calSays', { late: whole(sum(inMonth.filter(test.late))), open: whole(sum(inMonth.filter((i) => i.status === 'unpaid'))) })}</p>
            <div className="xs3-cal-wd" aria-hidden="true">{weekdays.map((w) => <span key={w}>{w}</span>)}</div>
            <div className="xs3-cal-days">
              {cells.map((c, k) => {
                if (!c) return <span key={`e${k}`} className="xs3-cal-day xs3-cal-blank" aria-hidden="true" />;
                const key = ymd(c);
                const list = dueOn(key);
                return (
                  <button key={key} type="button" className={`xs3-cal-day${key === today ? ' xs3-cal-today' : ''}${list.length ? '' : ' xs3-cal-empty'}`} aria-pressed={day === key}
                    aria-label={`${c.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' })}: ${list.length ? t('invN', { n: list.length }) : t('nothingDue')}`} onClick={() => setDay(day === key ? null : key)}>
                    <span className="xs3-cal-n">{c.getDate()}<span className="xs3-cal-wdn">{c.toLocaleDateString(loc, { weekday: 'short' })}</span>{key === today ? <span className="xs3-cal-todayw">{t('todayWord')}</span> : null}</span>
                    {list.slice(0, 3).map((i) => <span key={i.id} className={`xs3-cal-inv xs3-ci-${toneOf(i)}`}>{i.status === 'overdue' ? <span className="xs3-ico"><Icon name="alert" size={12} /></span> : i.status === 'paid' ? <span className="xs3-ico"><Icon name="check" size={12} /></span> : null}<span>{i.number.replace('INV-', '')}</span><b>{whole(i.status === 'paid' ? invTotal(i) : i.openMinor).replace('EGP ', '')}</b></span>)}
                    {list.length > 3 ? <span className="xs3-cal-more">{t('moreN', { n: list.length - 3 })}</span> : null}
                  </button>
                );
              })}
            </div>
            <p className="bx-legend xs3-pad"><span><i className="xs3-k-late" />{t('stLate')}</span><span><i className="xs3-k-open" />{t('stUnpaid')}</span><span><i className="xs3-k-paid" />{t('stPaid')}</span><span className="bx-muted">{t('calAmounts')}</span></p>
          </section>
          <aside className="bx-panel xs3-calside" data-part="bxinvoices.side" aria-live="polite">
            {day ? (
              <>
                <h2 className="bx-h3">{new Date(`${day}T12:00:00`).toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
                <p className="bx-muted bx-small">{dayList.length ? t('dayTotal', { n: dayList.length, amount: whole(sum(dayList)) }) : t('nothingDue')}</p>
                <ul className="xs3-daylist">
                  {dayList.map((i) => (
                    <li key={i.id}>
                      <div><Lnk to={`/bx/sales/invoices/${i.id}`} go={go}>{i.number}</Lnk><span className="xs3-sub">{custName(d, i.customerId)}</span></div>
                      <div className="xs3-daylist-end"><b className="bx-num">{money(i.openMinor > 0 ? i.openMinor : invTotal(i))}</b><Badge i={i} /></div>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                <h2 className="bx-h3">{t('pickDay')}</h2>
                <p className="bx-muted bx-small">{t('pickDayAbout')}</p>
                <h3 className="xs3-mini-h">{t('next7')}</h3>
                <ul className="xs3-daylist">
                  {next7.map((i) => <li key={i.id}><div><Lnk to={`/bx/sales/invoices/${i.id}`} go={go}>{i.number}</Lnk><span className="xs3-sub">{custName(d, i.customerId)} · <Day iso={i.due} short /></span></div><b className="bx-num">{money(i.openMinor)}</b></li>)}
                  {!next7.length ? <li className="bx-muted">{t('nothingNext7')}</li> : null}
                </ul>
              </>
            )}
          </aside>
        </div>
      )}
      <p className="bx-small bx-muted">{t('newestFirst')} {t('sampleInv')}</p>
    </div>
  );
}
