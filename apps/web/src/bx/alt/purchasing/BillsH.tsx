import { useState } from 'react';
import { Icon } from '../../icons';
import { money, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { type Bill, billGross, bills, DAY, supName, To, useSort } from './lib';
import { BStBadge, BWhere, openSum, useB } from './p2bshared';

// Supplier bills, version H: by due day. A strip of the next 14 days shows how much falls due each day (late money sits in its own
// box before today), so you see the heavy days at a glance; each day is a button that lists only that day's bills. The sentence under
// the strip says the point in words. The list below sorts on every column; paid bills are left out unless you ask for them.
type Col = 'number' | 'supplier' | 'due' | 'left';
const DAYS = 14;

export function BillsH({ d, go }: AltProps) {
  const { t, f } = useB();
  const all = bills(d);
  const open = all.filter((b) => b.status !== 'paid');
  const [day, setDay] = useState<number | 'late' | null>(null);
  const [withPaid, setWithPaid] = useState(false);
  const s = useSort<Col>('due', 'asc');
  const late = open.filter((b) => b.status === 'overdue');
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const dayOf = (b: Bill) => Math.floor((new Date(b.due).getTime() - start.getTime()) / DAY);
  const strip = Array.from({ length: DAYS }, (_, i) => ({ i, date: new Date(start.getTime() + i * DAY).toISOString(), list: open.filter((b) => b.status !== 'overdue' && dayOf(b) === i) }));
  const later = open.filter((b) => b.status !== 'overdue' && dayOf(b) >= DAYS);
  const max = Math.max(openSum(late), ...strip.map((x) => openSum(x.list)), 1);
  const heavy = [...strip].sort((a, b) => openSum(b.list) - openSum(a.list))[0];
  const base = day === 'late' ? late : typeof day === 'number' ? strip[day]!.list : withPaid ? all : open;
  const rows = s.sort(base, { number: (b) => b.number, supplier: (b) => supName(d, b.supplierId), due: (b) => b.due, left: (b) => b.openMinor });

  return (
    <div className="bx-page bx-wide xp2b-page">
      <header data-part="bxbills.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('purchasing') }, { label: t('bills') }]} />
        <div className="xp2b-head"><h1 className="bx-h1">{t('bills')}</h1>
          <button type="button" className="bx-btn bx-btn-primary" data-part="bxbills.actions" onClick={() => go('/bx/buy/orders')}><Icon name="file" size={16} />{t('billFromOrder')}</button></div>
      </header>
      <section className="bx-panel xp2b-cal" data-part="bxbills.band" aria-label={t('dueStrip')}>
        <div className="xp2b-cal-row">
          <button type="button" className={`xp2b-cal-day xp2b-cal-late${late.length ? '' : ' xp2b-cal-empty'}`} aria-pressed={day === 'late'} onClick={() => setDay(day === 'late' ? null : 'late')} disabled={!late.length}>
            <span className="xp2b-cal-bar"><i style={{ blockSize: `${(openSum(late) / max) * 100}%` }} /></span>
            <b>{late.length ? whole(openSum(late)) : '—'}</b><small>{t('lateBox')}</small>
          </button>
          {strip.map((x) => (
            <button key={x.i} type="button" className={`xp2b-cal-day${x.list.length ? '' : ' xp2b-cal-empty'}${x.i === 0 ? ' xp2b-cal-today' : ''}`} aria-pressed={day === x.i} disabled={!x.list.length} onClick={() => setDay(day === x.i ? null : x.i)}
              aria-label={x.list.length ? t('dayLabel', { date: f.date(x.date), amount: whole(openSum(x.list)), n: x.list.length }) : f.date(x.date)}>
              <span className="xp2b-cal-bar"><i style={{ blockSize: `${(openSum(x.list) / max) * 100}%` }} /></span>
              <b>{x.list.length ? whole(openSum(x.list)) : '·'}</b><small>{x.i === 0 ? t('today') : f.short(x.date)}</small>
            </button>
          ))}
        </div>
        <p className="xp2b-say">{openSum(open) === 0 ? t('nothingToPay')
          : t('stripSay', { open: whole(openSum(open)), heavy: heavy && openSum(heavy.list) > 0 ? f.date(heavy.date) : '—', amount: whole(heavy ? openSum(heavy.list) : 0), later: whole(openSum(later)) })}</p>
      </section>
      <div className="xp2b-toolrow" data-part="bxbills.filters">
        {day !== null ? <button type="button" className="bx-chip" onClick={() => setDay(null)}>{day === 'late' ? t('lateBox') : f.date(strip[day]!.date)} <Icon name="x" size={14} /><span className="bx-sr">{t('clearFilter')}</span></button> : null}
        <label className="xp2b-inline"><input type="checkbox" checked={withPaid} onChange={(e) => setWithPaid(e.target.checked)} disabled={day !== null} />{t('showPaid')}</label>
        <span className="bx-small bx-muted">{t('billsN', { n: rows.length })} · {money(openSum(rows))} {t('stillToPay')}</span>
      </div>
      <section className="bx-panel" data-part="bxbills.table">
        <div className="bx-tablewrap">
          <table className="bx-table bx-table-rows xp2b-table">
            <thead><tr>{s.th('number', t('number'))}{s.th('supplier', t('supplier'))}{s.th('due', t('dueOn'))}{s.th('left', t('leftToPay'), true)}<th scope="col">{t('status')}</th></tr></thead>
            <tbody>{rows.map((b) => (
              <tr key={b.id} className={`xp2b-row${b.status === 'overdue' ? ' xp2b-r-late' : ''}`} onClick={() => go(`/bx/buy/bills/${b.id}`)}>
                <td><To go={go} to={`/bx/buy/bills/${b.id}`}>{b.number}</To></td>
                <td>{supName(d, b.supplierId)}</td>
                <td className="xp2b-nowrap">{f.date(b.due)} <span className="bx-muted">·</span> <BWhere b={b} /></td>
                <td className="bx-num">{b.openMinor > 0 ? <b>{money(b.openMinor)}</b> : <span className="bx-muted">{money(billGross(b))} {t('paidWord')}</span>}</td>
                <td><BStBadge b={b} /></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        {!rows.length ? <p className="bx-empty">{t('nothingToPay')}</p> : null}
      </section>
      <p className="bx-small bx-muted">{t('sampleBills')}</p>
    </div>
  );
}
