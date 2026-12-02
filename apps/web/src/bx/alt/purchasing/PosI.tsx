import { useMemo, useState } from 'react';
import { act, type PO, ymd } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { bills, DAY, expected, gross, itemName, supName, Top, useRun, useSort, whName } from './lib';
import { STAGE_RANK, StandWords, standing, useP2O } from './p2oshared';

// bxpos I: Ben's pick D turned into an arrivals calendar. Three weeks by expected day (the week before, this week, the next one): what
// should come, what came, and what is late, each in words. Late orders sit in their own lane at the top. Press a day to see its
// orders in a sortable table, and receive from the row with the same real call the pick uses.

type K = 'number' | 'supplier' | 'wh' | 'stand' | 'total';
const dayKey = (iso: string) => ymd(new Date(iso));

export function PosI({ d, go, reload }: AltProps) {
  const { t, ar } = useP2O();
  const f = useFmt();
  const loc = ar ? 'ar-EG-u-nu-latn' : 'en-GB';
  const { busy, run, note } = useRun(reload);
  const [wh, setWh] = useState('');
  const [shift, setShift] = useState(0);
  const bl = useMemo(() => bills(d), [d]);
  const s = useSort<K>('stand');

  const today = new Date(); today.setHours(12, 0, 0, 0);
  const todayKey = ymd(today);
  // The week starts on Saturday; show the week before, this week and the next one (moved by whole weeks).
  const start = new Date(today.getTime() - (((today.getDay() + 1) % 7) + 7 - shift * 7) * DAY);
  const days = Array.from({ length: 21 }, (_, k) => new Date(start.getTime() + k * DAY));
  const pos = d.pos.filter((p) => p.status !== 'cancelled' && (!wh || (p.warehouseId ?? 'w1') === wh));
  /** The day an order belongs to: the day it came, or the day it is expected. */
  const when = (p: PO) => (p.status === 'received' && p.receivedAt ? dayKey(p.receivedAt) : dayKey(expected(p)));
  const onDay = (k: string) => pos.filter((p) => when(p) === k);
  const late = pos.filter((p) => p.status === 'ordered' && standing(p, bl).stage === 'late');
  const next7 = pos.filter((p) => p.status === 'ordered' && standing(p, bl).stage === 'arriving' && standing(p, bl).days <= 7);
  const came7 = pos.filter((p) => p.receivedAt && Date.now() - new Date(p.receivedAt).getTime() <= 7 * DAY);
  const firstOpen = [...pos].filter((p) => p.status === 'ordered' && when(p) >= todayKey).sort((a, b) => when(a).localeCompare(when(b)))[0];
  const [pick, setPick] = useState(() => (firstOpen ? when(firstOpen) : todayKey));
  const rows = s.sort(onDay(pick), { number: (p) => p.number, supplier: (p) => supName(d, p.supplierId), wh: (p) => whName(d, p), stand: (p) => -STAGE_RANK[standing(p, bl).stage], total: (p) => gross(p) });
  const pickDate = new Date(`${pick}T12:00:00`);
  const receive = (p: PO) => run(() => act.receive(p.id), t('receivedDone', { n: p.number }));
  const recvBtn = (p: PO) => (p.status !== 'ordered' ? null : p.past ? <span className="bx-small bx-muted">{t('sampleReadOnly')}</span>
    : <button type="button" className="bx-btn bx-btn-primary xp2o-btn-sm" disabled={busy} onClick={(e) => { e.stopPropagation(); receive(p); }}><Icon name="truck" size={16} />{t('receiveGoods')}</button>);

  return (
    <div className="bx-page bx-wide xp2o-page">
      <Top screen="bxpos" go={go} crumbs={[{ label: t('home'), to: '/bx' }, { label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('purchaseOrders') }]} title={t('arrivalsTitle')}
        sub={t('arrivalsSub', { late: late.length, next: next7.length, came: came7.length })}
        actions={<>
          <button type="button" className="bx-btn" onClick={() => go('/bx/buy/bills')}><Icon name="file" size={16} />{t('bills')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="plus" size={16} />{t('newPo')}</button>
        </>} />
      {note}
      <section className={`xp2o-latelane${late.length ? ' xp2o-has-late' : ''}`} aria-labelledby="xp2o-h-late">
        <h2 className="bx-h3" id="xp2o-h-late"><span className="xp2o-ico" aria-hidden="true"><Icon name={late.length ? 'alert' : 'check'} size={16} /></span>{t('lateLane', { n: late.length })}</h2>
        {late.length ? <ul className="xp2o-strip-list">{late.map((p) => (
          <li key={p.id} className="xp2o-strip-row xp2o-is-late">
            <StandWords s={standing(p, bl)} fmt={f.date} />
            <b>{p.number}</b><span>{supName(d, p.supplierId)}</span><span className="bx-muted">{whName(d, p)}</span><span className="xp2o-grow" />
            <button type="button" className="bx-btn xp2o-btn-sm" onClick={() => go(`/bx/buy/orders/${p.id}`)}>{t('open')}</button>{recvBtn(p)}
          </li>
        ))}</ul> : <p className="bx-muted bx-small">{t('nothingLate')}</p>}
      </section>
      <div className="xp2o-bar" data-part="bxpos.filters">
        <div className="xp2o-weeknav" role="group" aria-label={t('weeks')} data-part="bxpos.views">
          <button type="button" className="bx-icon-btn" onClick={() => setShift(shift - 1)} aria-label={t('earlier')} title={t('earlier')}><Icon name={ar ? 'chevEnd' : 'chevStart'} /></button>
          <button type="button" className="bx-btn bx-btn-ghost xp2o-btn-sm" aria-pressed={shift === 0} onClick={() => { setShift(0); setPick(todayKey); }}>{t('thisWeek')}</button>
          <button type="button" className="bx-icon-btn" onClick={() => setShift(shift + 1)} aria-label={t('later')} title={t('later')}><Icon name={ar ? 'chevStart' : 'chevEnd'} /></button>
          <span className="bx-small bx-muted">{f.short(days[0]!.toISOString())} – {f.date(days[20]!.toISOString())}</span>
        </div>
        <label className="xp2o-field"><span>{t('warehouse')}</span>
          <select value={wh} onChange={(e) => setWh(e.target.value)}>
            <option value="">{t('allWarehouses')}</option>
            {d.warehouses.map((w) => <option key={w.id} value={w.id}>{ar && w.nameAr ? w.nameAr : w.name}</option>)}
          </select>
        </label>
        <span className="xp2o-legend bx-small"><span className="xp2o-chip-key xp2o-cal-open">{t('keyExpected')}</span><span className="xp2o-chip-key xp2o-cal-came"><span aria-hidden="true">✓ </span>{t('keyCame')}</span></span>
      </div>
      <section className="bx-panel xp2o-cal" data-part="bxpos.band" aria-label={t('arrivalsTitle')}>
        <div className="xp2o-cal-head" aria-hidden="true">{days.slice(0, 7).map((x) => <span key={x.getDay()}>{x.toLocaleDateString(loc, { weekday: 'short' })}</span>)}</div>
        <div className="xp2o-cal-grid">
          {days.map((x) => {
            const k = ymd(x);
            const list = onDay(k);
            const isToday = k === todayKey;
            return (
              <button key={k} type="button" className={`xp2o-cal-day${k === pick ? ' xp2o-on' : ''}${isToday ? ' xp2o-today' : ''}${k < todayKey ? ' xp2o-past' : ''}`} aria-pressed={k === pick} onClick={() => setPick(k)}
                aria-label={`${x.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' })}: ${t('dayCount', { n: list.length })}`}>
                <span className="xp2o-cal-date"><span className="xp2o-cal-wd">{x.toLocaleDateString(loc, { weekday: 'short' })} </span>{x.getDate()}{isToday ? <em> · {t('today')}</em> : null}</span>
                {list.slice(0, 3).map((p) => {
                  const st = standing(p, bl).stage;
                  return <span key={p.id} className={`xp2o-cal-po ${p.status === 'ordered' ? (st === 'late' ? 'xp2o-cal-late' : 'xp2o-cal-open') : 'xp2o-cal-came'}`}>{p.status === 'received' ? '✓ ' : st === 'late' ? '! ' : ''}{p.number}</span>;
                })}
                {list.length > 3 ? <span className="bx-small bx-muted">{t('moreN', { n: list.length - 3 })}</span> : null}
              </button>
            );
          })}
        </div>
      </section>
      <section className="bx-panel xp2o-daybox" data-part="bxpos.table" aria-labelledby="xp2o-h-day">
        <h2 className="bx-h3" id="xp2o-h-day">{pickDate.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' })}{pick === todayKey ? ` · ${t('today')}` : ''}</h2>
        {rows.length ? (
          <div className="bx-tablewrap">
            <table className="bx-table xp2o-table">
              <thead><tr>{s.th('number', t('hNo'))}{s.th('supplier', t('supplier'))}{s.th('wh', t('hWh'))}<th scope="col">{t('items')}</th>{s.th('stand', t('hStand'))}{s.th('total', t('hTotal'), true)}<th scope="col"><span className="bx-sr">{t('receiveGoods')}</span></th></tr></thead>
              <tbody>{rows.map((p) => {
                const st = standing(p, bl);
                return (
                  <tr key={p.id} className={`xp2o-row${p.status === 'ordered' ? ' xp2o-live' : ' xp2o-quiet'}${st.stage === 'late' ? ' xp2o-row-bad' : ''}`} onClick={() => go(`/bx/buy/orders/${p.id}`)}>
                    <td><a href={`/bx/buy/orders/${p.id}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); go(`/bx/buy/orders/${p.id}`); }}>{p.number}</a></td>
                    <td>{supName(d, p.supplierId)}</td>
                    <td className="bx-muted">{whName(d, p)}</td>
                    <td className="bx-small">{p.lines.map((l) => `${l.qty} ${itemName(d, l.itemId, ar)}`).join(', ')}</td>
                    <td><StandWords s={st} fmt={f.short} wide /></td>
                    <td className="bx-num xp2o-nw">{whole(gross(p))}</td>
                    <td>{recvBtn(p)}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        ) : <p className="bx-muted">{t('nothingThatDay')}</p>}
      </section>
      <p className="bx-small bx-muted xp2o-foot">{t('sampleNoteArrivals')}</p>
    </div>
  );
}
