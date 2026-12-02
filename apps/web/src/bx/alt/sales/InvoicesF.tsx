import { useState } from 'react';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { type AltProps, useW } from '../kit';
import { allInvoices, chev, custName, invTotal, type Invoice, Lnk, partPaid, useTn } from './shared';
import { SW } from './words';

// Invoices, version F: a calendar of due dates (after Xero's and Zoho Books' "when will the money come in" views: behaviour only).
// Each invoice sits on the day it is due; late ones are marked in words; the week starts on Saturday. Move month by month; press a
// day to see its invoices on the side, with the day's total. On a phone the month becomes a list of the days that have something.
const ymd = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;

export function InvoicesF({ d, go }: AltProps) {
  const { t, ar } = useW(SW);
  const tn = useTn();
  const f = useFmt();
  const [shift, setShift] = useState(0);
  const [day, setDay] = useState<string | null>(null);
  const [hidePaid, setHidePaid] = useState(false);
  const all = allInvoices(d).filter((i) => !hidePaid || i.status !== 'paid');
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() + shift, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const lead = (first.getDay() + 1) % 7; // Saturday first
  const cells: (Date | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: last.getDate() }, (_, k) => new Date(first.getFullYear(), first.getMonth(), k + 1))];
  while (cells.length % 7) cells.push(null);
  const today = ymd(now);
  const dueOn = (key: string) => all.filter((i) => ymd(new Date(i.due)) === key);
  const monthKey = ymd(first).slice(0, 7);
  const inMonth = all.filter((i) => ymd(new Date(i.due)).startsWith(monthKey));
  // Still owed (open) and paid so far: a part-paid invoice counts in both, each for its own part.
  const sum = (l: Invoice[]) => l.reduce((s, i) => s + i.openMinor, 0);
  const sumPaid = (l: Invoice[]) => l.reduce((s, i) => s + i.paidMinor, 0);
  const loc = ar ? 'ar-EG-u-nu-latn' : 'en-GB';
  const weekdays = Array.from({ length: 7 }, (_, k) => new Date(2024, 0, 6 + k).toLocaleDateString(loc, { weekday: 'short' })); // 6 Jan 2024 was a Saturday
  const picked = day ? dueOn(day) : [];
  const ch = chev(ar);
  const tone = (i: Invoice) => (i.status === 'paid' ? 'paid' : i.status === 'overdue' ? 'late' : 'open');
  const word = (i: Invoice) => t(i.status === 'paid' ? 'pPaid' : i.status === 'overdue' ? 'pOverdue' : partPaid(i) ? 'partPaid' : 'pUnpaid');

  return (
    <div className="bx-page bx-wide xsl-page xsl-ci">
      <header data-part="bxinvoices.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('invoices') }]} />
        <div className="xsl-title"><h1 className="bx-h1">{t('invoices')}</h1><span className="bx-muted">· {t('dueCalendar')}</span></div>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxinvoices.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders?view=delivered')}><Icon name="plus" size={16} />{t('newInvoice')}</button>
        <span className="bx-cmd-gap" />
        <div className="xsl-monthnav" data-part="bxinvoices.views">
          <button type="button" className="bx-icon-btn" onClick={() => { setShift(shift - 1); setDay(null); }} aria-label={t('prevMonth')}><Icon name={ch.start} size={16} /></button>
          <b className="xsl-monthname" aria-live="polite">{first.toLocaleDateString(loc, { month: 'long', year: 'numeric' })}</b>
          <button type="button" className="bx-icon-btn" onClick={() => { setShift(shift + 1); setDay(null); }} aria-label={t('nextMonth')}><Icon name={ch.end} size={16} /></button>
          {shift ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => { setShift(0); setDay(null); }}>{t('thisMonth')}</button> : null}
        </div>
        <label className="xsl-check" data-part="bxinvoices.filters"><input type="checkbox" checked={hidePaid} onChange={(e) => setHidePaid(e.target.checked)} />{t('hidePaid')}</label>
      </div>
      <section className="xsl-calband" data-part="bxinvoices.band">
        <div><span className="bx-kpi-label">{t('dueThisMonthL')}</span><b className="bx-num">{whole(sum(inMonth.filter((i) => i.status !== 'paid')))}</b><small>{tn('countN', inMonth.filter((i) => i.status !== 'paid').length)}</small></div>
        <div><span className="bx-kpi-label">{t('lateInMonth')}</span><b className="bx-num bx-bad">{whole(sum(inMonth.filter((i) => i.status === 'overdue')))}</b><small>{tn('countN', inMonth.filter((i) => i.status === 'overdue').length)}</small></div>
        <div><span className="bx-kpi-label">{t('paidInMonth')}</span><b className="bx-num bx-good">{whole(sumPaid(inMonth))}</b><small>{tn('countN', inMonth.filter((i) => i.paidMinor > 0).length)}</small></div>
      </section>
      <p className="xsl-says">{t('calSays', { late: whole(sum(inMonth.filter((i) => i.status === 'overdue'))), open: whole(sum(inMonth.filter((i) => i.status === 'unpaid'))) })}</p>
      <div className="xsl-cal-grid">
        <section className="bx-panel xsl-cal" data-part="bxinvoices.table" aria-label={t('dueCalendar')}>
          <div className="xsl-cal-wd" aria-hidden="true">{weekdays.map((w) => <span key={w}>{w}</span>)}</div>
          <div className="xsl-cal-days">
            {cells.map((c, k) => {
              if (!c) return <span key={`e${k}`} className="xsl-cal-day xsl-cal-blank" aria-hidden="true" />;
              const key = ymd(c);
              const list = dueOn(key);
              return (
                <button key={key} type="button" className={`xsl-cal-day${key === today ? ' xsl-cal-today' : ''}${list.length ? '' : ' xsl-cal-empty'}${day === key ? ' on' : ''}`} aria-pressed={day === key}
                  aria-label={`${c.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' })}: ${list.length ? tn('countN', list.length) : t('nothingDue')}`} onClick={() => setDay(day === key ? null : key)}>
                  <span className="xsl-cal-n">{c.getDate()}<span className="xsl-cal-wdn">{c.toLocaleDateString(loc, { weekday: 'short' })}</span>{key === today ? <span className="xsl-cal-todayw">{t('todayWord')}</span> : null}</span>
                  {list.slice(0, 3).map((i) => <span key={i.id} className={`xsl-cal-inv xsl-ci-${tone(i)}`}>{i.status === 'overdue' ? <Icon name="alert" size={12} /> : i.status === 'paid' ? <Icon name="check" size={12} /> : null}<span>{i.number.replace('INV-', '')}</span><b>{whole(invTotal(i)).replace('EGP ', '')}</b></span>)}
                  {list.length > 3 ? <span className="xsl-cal-more">{t('moreN', { n: list.length - 3 })}</span> : null}
                </button>
              );
            })}
          </div>
          <p className="bx-legend xsl-pad-h"><span><i className="xsl-k-late" />{t('pOverdue')}</span><span><i className="xsl-k-open" />{t('pUnpaid')}</span><span><i className="xsl-k-paid" />{t('pPaid')}</span></p>
        </section>
        <aside className="bx-panel xsl-pad xsl-cal-side" data-part="bxinvoices.side" aria-live="polite">
          {day ? (
            <>
              <h2 className="bx-h2">{new Date(`${day}T12:00:00`).toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
              <p className="bx-muted">{picked.length ? tn('dayTotal', picked.length, { amount: whole(picked.reduce((s, i) => s + invTotal(i), 0)) }) : t('nothingDue')}</p>
              <ul className="xsl-daylist">
                {picked.map((i) => (
                  <li key={i.id}>
                    <div><Lnk to={`/bx/sales/invoices/${i.id}`} go={go}>{i.number}</Lnk><span className="xsl-sub">{custName(d, i.customerId)}</span></div>
                    <div className="xsl-daylist-end"><b className="bx-num">{money(invTotal(i))}</b><span className={`bx-badge bx-badge-${i.status === 'paid' ? 'ok' : i.status === 'overdue' ? 'bad' : partPaid(i) ? 'warn' : 'info'}`}>{word(i)}</span></div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <h2 className="bx-h2">{t('pickADay')}</h2>
              <p className="bx-muted">{t('pickADayAbout')}</p>
              <h3 className="bx-h3 xsl-mt">{t('nextSeven')}</h3>
              <ul className="xsl-daylist">
                {allInvoices(d).filter((i) => i.status !== 'paid' && new Date(i.due).getTime() >= Date.now() && new Date(i.due).getTime() - Date.now() <= 7 * 86_400_000).sort((a, b) => a.due.localeCompare(b.due)).map((i) => (
                  <li key={i.id}><div><Lnk to={`/bx/sales/invoices/${i.id}`} go={go}>{i.number}</Lnk><span className="xsl-sub">{custName(d, i.customerId)} · {f.short(i.due)}</span></div><b className="bx-num">{money(i.openMinor)}</b></li>
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
