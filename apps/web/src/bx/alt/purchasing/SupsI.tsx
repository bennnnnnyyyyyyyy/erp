import { useState } from 'react';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import { Fold, type AltProps } from '../kit';
import { type Bill, Top, useSort } from './lib';
import { daysTo, dueIn, Hd, Lk, supFacts, supNameOf, tel, useP2S } from './p2sshared';

// bxsuppliers I: who to pay this week, as a pay list. The open bills are grouped by the day they fall due (late first), each with
// a tick box; the bills due in the window start ticked. A bar keeps the running total and what we will still owe after paying. Paying
// is not built yet: the button opens the "coming soon" page and nothing is saved. Suppliers with nothing to pay fold away below.

type Win = 7 | 30 | 0;
type K = 'sup' | 'bill' | 'date' | 'amt';

export function SupsI({ d, go }: AltProps) {
  const { t } = useP2S();
  const f = useFmt();
  const [win, setWin] = useState<Win>(7);
  const so = useSort<K>('amt');
  const facts = d.suppliers.map((s) => supFacts(d, s));
  const open = facts.flatMap((x) => x.open);
  const inWin = (b: Bill) => !win || daysTo(b.due) <= win;
  const shown = open.filter(inWin);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(open.filter((b) => daysTo(b.due) <= 7).map((b) => b.id)));
  const pickedBills = open.filter((b) => picked.has(b.id));
  const pickedSum = pickedBills.reduce((n, b) => n + b.openMinor, 0);
  const owedAll = facts.reduce((n, x) => n + x.owed, 0);
  const windowSum = shown.reduce((n, b) => n + b.openMinor, 0);
  const lastDue = shown.map((b) => b.due).sort().pop();
  // Groups: one per due day, late bills in one group first.
  const days = [...new Set(shown.map((b) => (daysTo(b.due) < 0 ? 'late' : b.due.slice(0, 10))))].sort((a, b) => (a === 'late' ? -1 : b === 'late' ? 1 : a.localeCompare(b)));
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const setMany = (ids: string[], on: boolean) => setPicked((p) => { const n = new Set(p); for (const id of ids) { if (on) n.add(id); else n.delete(id); } return n; });
  const nothing = facts.filter((x) => !x.open.some(inWin));
  const order = (bs: Bill[]) => so.sort(bs, { sup: (b) => supNameOf(d, b.supplierId), bill: (b) => b.number, date: (b) => b.date, amt: (b) => b.openMinor });

  return (
    <div className="bx-page bx-wide xp2s-page">
      <Top screen="bxsuppliers" go={go} crumbs={[{ label: t('home'), to: '/bx' }, { label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('suppliers') }]} kicker={t('suppliers')} title={t('payListTitle')}
        sub={t('payListLead')}
        actions={<button type="button" className="bx-btn" onClick={() => go('/bx/soon/newSupplier')}><Icon name="plus" size={16} />{t('newSupplier')}</button>} />

      <p className={`xp2s-verdict${windowSum > 0 ? ' xp2s-verdict-due' : ''}`} data-part="bxsuppliers.band" role="status">
        <span className="xp2s-ic"><Icon name={windowSum > 0 ? 'clock' : 'check'} size={18} /></span>
        <span>{windowSum > 0 && lastDue
          ? t('payVerdict', { amount: whole(windowSum), date: f.short(lastDue), n: new Set(shown.map((b) => b.supplierId)).size, bills: shown.length })
          : t('payNothing')}
          {' '}{windowSum > 0 ? (windowSum >= owedAll ? t('thatIsAll') : t('restLater', { amount: whole(owedAll - windowSum) })) : ''}</span>
      </p>

      <div className="xp2s-bar" data-part="bxsuppliers.filters">
        <div className="bx-seg" role="group" aria-label={t('dueWithin')} data-part="bxsuppliers.views">
          {([7, 30, 0] as const).map((w) => <button key={w} type="button" aria-pressed={win === w} onClick={() => setWin(w)}>{w ? t('nextNDays', { n: w }) : t('everythingOpen')}</button>)}
        </div>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setMany(shown.map((b) => b.id), true)}>{t('tickAll')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setPicked(new Set())} disabled={!picked.size}>{t('clearTicks')}</button>
      </div>

      <section className="bx-panel xp2s-tablebox" data-part="bxsuppliers.table" aria-label={t('payListTitle')}>
        <div className="bx-tablewrap">
          <table className="bx-table xp2s-table xp2s-paytable">
            <thead><tr>
              <th scope="col"><span className="bx-sr">{t('pick')}</span></th>
              {so.th('sup', <Hd short={t('hSupplier')} full={t('hSupplierFull')} />)}
              {so.th('bill', <Hd short={t('hBill')} full={t('hBillFull')} />)}
              {so.th('date', <Hd short={t('hBillDate')} full={t('hBillDateFull')} />)}
              {so.th('amt', <Hd short={t('hLeft')} full={t('hLeftFull')} />, true)}
            </tr></thead>
            {days.map((day) => {
              const bs = order(shown.filter((b) => (day === 'late' ? daysTo(b.due) < 0 : daysTo(b.due) >= 0 && b.due.startsWith(day))));
              const sum = bs.reduce((n, b) => n + b.openMinor, 0);
              const all = bs.every((b) => picked.has(b.id));
              const n = day === 'late' ? -1 : daysTo(bs[0]?.due ?? day);
              return (
                <tbody key={day} className={day === 'late' ? 'xp2s-grp-late' : n <= 7 ? 'xp2s-grp-week' : 'xp2s-grp-later'}>
                  <tr className="xp2s-grp">
                    <td><input type="checkbox" checked={all} onChange={() => setMany(bs.map((b) => b.id), !all)} aria-label={t('tickDay')} /></td>
                    <th scope="rowgroup" colSpan={3}>
                      <span className="xp2s-grp-h">{day === 'late' ? <><span className="xp2s-ic"><Icon name="alert" size={14} /></span>{t('lateGroup')}</> : <>{f.date(bs[0]?.due ?? day)} · {dueIn(t, n)}</>}</span>
                    </th>
                    <td className="bx-num xp2s-nowrap"><b>{whole(sum)}</b></td>
                  </tr>
                  {bs.map((b) => {
                    const s = d.suppliers.find((x) => x.id === b.supplierId);
                    return (
                      <tr key={b.id} className={picked.has(b.id) ? 'xp2s-picked' : undefined}>
                        <td><input type="checkbox" checked={picked.has(b.id)} onChange={() => toggle(b.id)} aria-label={t('tickBill', { n: b.number })} /></td>
                        <td>
                          <Lk go={go} to={`/bx/buy/suppliers/${b.supplierId}`} className="xp2s-name">{supNameOf(d, b.supplierId)}</Lk>
                          {s ? <span className="xp2s-sub">{s.contact} · <a className="xp2s-tel" href={tel(s.phone)}><span className="xp2s-ic"><Icon name="phone" size={12} /></span><bdi>{s.phone}</bdi></a></span> : null}
                        </td>
                        <td><Lk go={go} to={`/bx/buy/bills/${b.id}`}>{b.number}</Lk><span className="xp2s-sub">{t('fromOrder', { n: b.po.number })}{b.part ? ` · ${t('partPaid')}` : ''}</span></td>
                        <td className="xp2s-nowrap">{f.date(b.date)}</td>
                        <td className="bx-num xp2s-nowrap"><b>{whole(b.openMinor)}</b>{b.paidMinor > 0 ? <span className="xp2s-sub">{t('ofTotal', { amount: whole(b.subMinor + b.vatMinor) })}</span> : null}</td>
                      </tr>
                    );
                  })}
                </tbody>
              );
            })}
            {days.length ? null : <tbody><tr><td colSpan={5} className="bx-muted">{t('payNothing')}</td></tr></tbody>}
          </table>
        </div>
      </section>

      <div className="xp2s-paybar" data-part="bxsuppliers.side" role="region" aria-label={t('picked')}>
        <div>
          <b>{t('pickedN', { n: pickedBills.length, amount: whole(pickedSum) })}</b>
          <span className="bx-small bx-muted">{t('afterPay', { amount: whole(Math.max(0, owedAll - pickedSum)) })}</span>
        </div>
        <button type="button" className="bx-btn bx-btn-primary" disabled={!pickedBills.length} onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('payPicked')}</button>
      </div>
      <p className="bx-small bx-muted xp2s-foot">{t('payNotBuilt')} {t('sampleTerms')}</p>

      {nothing.length ? (
        <Fold className="bx-panel xp2s-fold" open={false} title={t('nothingToPayN', { n: nothing.length })}>
          <ul className="xp2s-quietlist">
            {nothing.map((x) => (
              <li key={x.s.id}>
                <Lk go={go} to={`/bx/buy/suppliers/${x.s.id}`}>{x.s.name}</Lk>
                <span className="bx-muted">{x.owed > 0 && x.dueAt ? t('dueLaterOn', { amount: whole(x.owed), date: f.short(x.dueAt) }) : x.lastPaid ? t('lastPaidOn', { date: f.short(x.lastPaid) }) : t('nothingDue')}</span>
              </li>
            ))}
          </ul>
        </Fold>
      ) : null}
    </div>
  );
}
