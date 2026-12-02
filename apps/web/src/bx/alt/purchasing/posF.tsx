import { useMemo, useState } from 'react';
import { act, type PO } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { type Bill, billAmt, bills, daysFrom, expected, gross, itemName, supName, Top, useRun } from './lib';
import { useOW } from './wordsOrders';

// bxpos F: Dynamics 365-style procurement workspace. Each order is a card in the lane of the step it is at: waiting for goods, bill to
// pay, bill overdue, paid. Each lane shows its count and amount; each card offers the one action that moves it on.

type Lane = 'toReceive' | 'toPay' | 'overdue' | 'paid';
const LANES: Lane[] = ['toReceive', 'toPay', 'overdue', 'paid'];

export function PosF({ d, go, reload }: AltProps) {
  const { t, ar, n: pl } = useOW();
  const f = useFmt();
  const { busy, run, note } = useRun(reload);
  const [sup, setSup] = useState('');
  const [showOff, setShowOff] = useState(false);
  const [phoneLane, setPhoneLane] = useState<Lane>('toReceive');
  const bl = useMemo(() => bills(d), [d]);
  const billOf = (id: string): Bill | undefined => bl.find((b) => b.po.id === id);
  const laneOf = (p: PO): Lane | null => {
    if (p.status === 'ordered') return 'toReceive';
    if (p.status !== 'received') return null;
    const b = billOf(p.id);
    return !b ? 'toPay' : b.status === 'paid' ? 'paid' : b.status === 'overdue' ? 'overdue' : 'toPay';
  };
  const pos = d.pos.filter((p) => !sup || p.supplierId === sup);
  const inLane = (l: Lane) => pos.filter((p) => laneOf(p) === l);
  const amount = (p: PO) => { const b = billOf(p.id); return b ? billAmt(b) : gross(p); };
  const off = pos.filter((p) => p.status === 'cancelled');
  const laneLabel: Record<Lane, string> = { toReceive: t('laneReceive'), toPay: t('laneToPay'), overdue: t('laneOverdue'), paid: t('lanePaid') };

  const action = (p: PO, l: Lane) => {
    const b = billOf(p.id);
    if (l === 'toReceive') return p.past ? <span className="bx-small bx-muted">{t('pastShort')}</span>
      : <button type="button" className="bx-btn bx-btn-primary" disabled={busy} onClick={() => run(() => act.receive(p.id), t('receivedDone', { n: p.number }))}><Icon name="truck" size={16} />{t('receive')}</button>;
    if (l === 'overdue') return <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/money/payments?view=out')}><Icon name="wallet" size={16} />{t('payNow')}</button>;
    if (l === 'toPay' && b) return <button type="button" className="bx-btn" onClick={() => go(`/bx/buy/bills/${b.id}`)}><Icon name="file" size={16} />{t('openBill')}</button>;
    return null;
  };
  const when = (p: PO, l: Lane) => {
    const b = billOf(p.id);
    if (l === 'toReceive') { const n = daysFrom(expected(p)); return n < 0 ? <span className="xp-o-flag bad"><Icon name="alert" size={14} />{t('lateBy', { days: pl('day', -n) })}</span> : <span>{n === 0 ? t('expectedToday') : t('expectedIn', { days: pl('day', n), date: f.short(expected(p)) })}</span>; }
    if (!b) return null;
    if (l === 'overdue') return <span className="xp-o-flag bad"><Icon name="alert" size={14} />{t('daysLate', { days: pl('day', -daysFrom(b.due)) })}</span>;
    if (l === 'toPay') return <span>{t('dueOnDate', { date: f.short(b.due) })}</span>;
    return <span className="xp-o-flag ok"><Icon name="check" size={14} />{t('paidOn', { date: f.short(b.paidAt ?? b.due) })}</span>;
  };

  return (
    <div className="bx-page xp-o-page bx-wide">
      <Top screen="bxpos" go={go} crumbs={[{ label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('purchaseOrders') }]} title={t('purchaseOrders')} sub={t('lanesLead')}
        actions={<>
          <button type="button" className="bx-btn" onClick={() => go('/bx/buy/bills')}><Icon name="file" size={16} />{t('bills')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="plus" size={16} />{t('newPo')}</button>
        </>} />
      {note}
      <div className="xp-o-bar" data-part="bxpos.filters">
        <label className="xp-o-field-inline">{t('supplier')}
          <select value={sup} onChange={(e) => setSup(e.target.value)}><option value="">{t('allSuppliers')}</option>{d.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        </label>
        <div className="bx-seg xp-o-only-phone" role="group" aria-label={t('step')} data-part="bxpos.views">
          {LANES.map((l) => <button key={l} type="button" aria-pressed={phoneLane === l} onClick={() => setPhoneLane(l)}>{laneLabel[l]} {inLane(l).length}</button>)}
        </div>
      </div>
      <div className="xp-o-lanes" data-part="bxpos.table">
        {LANES.map((l, i) => {
          const ps = inLane(l);
          return (
            <section key={l} className={`xp-o-lane${phoneLane === l ? ' on' : ''}`} aria-labelledby={`xpid-lane-${l}`}>
              <header className="xp-o-lane-head">
                <h2 className="bx-h3" id={`xpid-lane-${l}`}><span className="xp-o-step-no">{i + 1}</span>{laneLabel[l]}</h2>
                <span className="bx-small bx-muted">{t('nAmount', { n: pl('order', ps.length), amount: whole(ps.reduce((s, p) => s + amount(p), 0)) })}</span>
              </header>
              {ps.length ? ps.map((p) => (
                <article key={p.id} className={`xp-o-card${l === 'overdue' ? ' bad' : ''}`}>
                  <div className="xp-o-card-top">
                    <a href={`/bx/buy/orders/${p.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/orders/${p.id}`); }}><b>{p.number}</b></a>
                    <b className="bx-num">{whole(amount(p))}</b>
                  </div>
                  <div>{supName(d, p.supplierId)}</div>
                  <div className="bx-small bx-muted xp-o-card-lines">{p.lines.map((x) => `${x.qty} × ${itemName(d, x.itemId, ar)}`).join(' · ')}</div>
                  <div className="xp-o-card-foot bx-small">{when(p, l)}{action(p, l)}</div>
                </article>
              )) : <p className="bx-small bx-muted xp-o-empty">{t('laneEmpty')}</p>}
            </section>
          );
        })}
      </div>
      {off.length ? (
        <section className="bx-panel xp-o-fold">
          <button type="button" className="bx-fasttab-head" aria-expanded={showOff} onClick={() => setShowOff(!showOff)}><Icon name="chevDown" size={14} className={showOff ? 'bx-rot' : undefined} />{t('cancelledN', { n: off.length })}</button>
          {showOff ? <ul className="xp-o-plain">{off.map((p) => <li key={p.id}><a href={`/bx/buy/orders/${p.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/orders/${p.id}`); }}>{p.number}</a> · {supName(d, p.supplierId)} · <s>{whole(gross(p))}</s></li>)}</ul> : null}
        </section>
      ) : null}
    </div>
  );
}
