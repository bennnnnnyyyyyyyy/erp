import { useMemo, useState } from 'react';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { type Bill, BillBadge, billAmt, bills, chev, DAY, daysFrom, supName, Top } from './lib';
import { useOW } from './wordsOrders';

// bxbills E: Xero-style "bills to pay". Tabs with counts (all, to pay, overdue, paid); a due calendar of the weeks around today where
// each day shows what falls due (pick a day to see only its bills); then the bills grouped by when they are due.

type Tab = 'all' | 'toPay' | 'overdue' | 'paid';
type Order = 'newest' | 'due' | 'amount';
const local = (dt: Date) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
const day = (iso: string) => local(new Date(iso));

export function BillsE({ d, go }: AltProps) {
  const { t, ar, n: pl } = useOW();
  const [order, setOrder] = useState<Order>('newest');
  const f = useFmt();
  const all = useMemo(() => bills(d), [d]);
  const [tab, setTab] = useState<Tab>('toPay');
  const [pick, setPick] = useState<string | null>(null);
  const [week, setWeek] = useState(0);
  const inTab = (b: Bill) => (tab === 'all' ? true : tab === 'paid' ? b.status === 'paid' : tab === 'overdue' ? b.status === 'overdue' : b.status !== 'paid');
  const count = (x: Tab) => all.filter((b) => (x === 'all' ? true : x === 'paid' ? b.status === 'paid' : x === 'overdue' ? b.status === 'overdue' : b.status !== 'paid')).length;
  const shown = all.filter(inTab).filter((b) => !pick || day(b.due) === pick).sort((a, b) => (order === 'due' ? a.due.localeCompare(b.due) : order === 'amount' ? billAmt(b) - billAmt(a) : b.date.localeCompare(a.date)) || b.date.localeCompare(a.date));

  // Calendar: three weeks from Saturday of the chosen week (weeks start on Saturday here).
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 1) % 7) + week * 7);
  const days = Array.from({ length: 21 }, (_, i) => new Date(start.getTime() + i * DAY));
  const open = all.filter((b) => b.status !== 'paid');
  const onDay = (dt: Date) => open.filter((b) => day(b.due) === local(dt));
  const groups: { k: string; label: string; rows: Bill[] }[] = [
    { k: 'late', label: t('groupLate'), rows: shown.filter((b) => b.status !== 'paid' && daysFrom(b.due) < 0) },
    { k: 'week', label: t('groupWeek'), rows: shown.filter((b) => b.status !== 'paid' && daysFrom(b.due) >= 0 && daysFrom(b.due) <= 7) },
    { k: 'next', label: t('groupNext'), rows: shown.filter((b) => b.status !== 'paid' && daysFrom(b.due) > 7 && daysFrom(b.due) <= 30) },
    { k: 'later', label: t('groupLater'), rows: shown.filter((b) => b.status !== 'paid' && daysFrom(b.due) > 30) },
    { k: 'paid', label: t('stPaid'), rows: shown.filter((b) => b.status === 'paid') },
  ].filter((g) => g.rows.length);
  const tabBtn = (x: Tab, label: string) => <button key={x} type="button" role="tab" aria-selected={tab === x} onClick={() => { setTab(x); setPick(null); }}>{label} <span className="xp-o-count">{count(x)}</span></button>;
  const wd = (dt: Date) => dt.toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'short' });

  return (
    <div className="bx-page xp-o-page bx-wide">
      <Top screen="bxbills" go={go} crumbs={[{ label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('bills') }]} title={t('billsTitle')}
        actions={<button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/money/payments?view=out')}><Icon name="wallet" size={16} />{t('payBills')}</button>} />
      <div className="xp-o-tabs xp-o-tabs-line" role="tablist" aria-label={t('show')} data-part="bxbills.views">
        {tabBtn('all', t('all'))}{tabBtn('toPay', t('awaitingPayment'))}{tabBtn('overdue', t('stOverdue'))}{tabBtn('paid', t('stPaid'))}
      </div>
      <section className="bx-panel xp-o-pad" data-part="bxbills.band" aria-labelledby="xpid-cal-h">
        <div className="xp-o-fast-head">
          <h2 className="bx-h3" id="xpid-cal-h">{t('dueCalendar')}</h2>
          <span className="xp-o-grow" />
          <button type="button" className="bx-icon-btn" onClick={() => setWeek(week - 1)} aria-label={t('earlier')} title={t('earlier')}><Icon name={chev(ar, 'back')} /></button>
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setWeek(0)}>{t('thisWeek')}</button>
          <button type="button" className="bx-icon-btn" onClick={() => setWeek(week + 1)} aria-label={t('later')} title={t('later')}><Icon name={chev(ar, 'fwd')} /></button>
        </div>
        <div className="xp-o-cal">
          {days.slice(0, 7).map((dt) => <span key={`h${dt.getDay()}`} className="xp-o-cal-wd" aria-hidden="true">{wd(dt)}</span>)}
          {days.map((dt) => {
            const bs = onDay(dt);
            const key = local(dt);
            const isToday = key === local(today);
            const amt = bs.reduce((s, b) => s + billAmt(b), 0);
            const late = bs.some((b) => b.status === 'overdue');
            return (
              <button key={key} type="button" className={`xp-o-cal-day${isToday ? ' today' : ''}${bs.length ? ' has' : ''}${late ? ' late' : ''}`} aria-pressed={pick === key} disabled={!bs.length}
                onClick={() => setPick(pick === key ? null : key)} aria-label={`${f.date(dt.toISOString())}${bs.length ? ` · ${pl('bill', bs.length)} · ${whole(amt)}${late ? ` · ${t('stOverdue')}` : ''}` : ''}`}>
                <span className="xp-o-cal-n">{dt.getDate()}{isToday ? <small> {t('today')}</small> : null}</span>
                {bs.length ? <b className="bx-num">{whole(amt)}</b> : null}
                {bs.length ? <small>{pl('bill', bs.length)}{late ? ` · ${t('stOverdue')}` : ''}</small> : null}
              </button>
            );
          })}
        </div>
        {pick ? <p className="bx-small">{t('showingDay', { date: f.date(pick) })} <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setPick(null)}>{t('clear')}</button></p> : null}
      </section>
      <div className="xp-o-bar" data-part="bxbills.filters">
        <span className="bx-small bx-muted">{t('sortBy')}</span>
        <div className="bx-seg" role="group" aria-label={t('sortBy')}>
          {(['newest', 'due', 'amount'] as const).map((x) => <button key={x} type="button" aria-pressed={order === x} onClick={() => setOrder(x)}>{t(x === 'newest' ? 'sNewest' : x === 'due' ? 'sDue' : 'sBiggest')}</button>)}
        </div>
      </div>
      <div className="xp-o-groups" data-part="bxbills.table">
        {groups.length ? groups.map((g) => (
          <section key={g.k} className="bx-panel" aria-labelledby={`xpid-bg-${g.k}`}>
            <header className="xp-o-group-head"><h2 className="bx-h3" id={`xpid-bg-${g.k}`}>{g.label}</h2><span className="bx-small bx-muted">{t('nAmount', { n: pl('bill', g.rows.length), amount: whole(g.rows.reduce((s, b) => s + billAmt(b), 0)) })}</span></header>
            <ul className="xp-o-billrows">{g.rows.map((b) => {
              const n = daysFrom(b.due);
              return (
                <li key={b.id}>
                  <a href={`/bx/buy/bills/${b.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/bills/${b.id}`); }} className="xp-o-billrow-main">
                    <b>{supName(d, b.supplierId)}</b><span className="bx-small bx-muted">{b.number} · {t('fromPo', { n: b.po.number })}</span>
                  </a>
                  <span className="bx-small">{b.status === 'paid' ? t('paidOn', { date: f.short(b.paidAt ?? b.due) }) : n < 0 ? <span className="bx-bad">{t('daysLate', { days: pl('day', -n) })}</span> : n === 0 ? t('dueToday') : t('dueInDays', { days: pl('day', n) })}</span>
                  <BillBadge s={b.status} part={b.part} />
                  <b className="bx-num">{whole(billAmt(b))}</b>
                  {b.status !== 'paid' ? <button type="button" className="bx-btn" onClick={() => go('/bx/soon/recordPayment')}>{t('pay')}</button> : <span />}
                </li>
              );
            })}</ul>
          </section>
        )) : <p className="bx-muted">{t('noneMatch')}</p>}
      </div>
    </div>
  );
}
